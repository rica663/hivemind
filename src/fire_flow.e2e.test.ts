import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { MasterPlugin } from './index';

type ChatCreateParams = {
  messages: Array<{ role: string; content?: any; name?: string }>;
  tools?: Array<{ function?: { name?: string } }>;
  model?: string;
};

function buildHtml(goal: string): string {
  const title = goal.toLowerCase().includes('dashboard')
    ? 'Enterprise Executive Dashboard'
    : 'Corporate Landing Page';
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <header class="topbar">
    <div class="brand">AtlasCorp</div>
    <nav class="menu">
      <a href="#">Visão Geral</a>
      <a href="#">KPIs</a>
      <a href="#">Relatórios</a>
      <a href="#">Projetos</a>
    </nav>
    <button class="btn-primary">Solicitar Demo</button>
  </header>

  <main class="container">
    <section class="hero card">
      <p class="eyebrow">Dashboard Executivo</p>
      <h1>Performance de Negócio em Tempo Real</h1>
      <p class="subtitle">Uma landing page empresarial moderna para acompanhamento de indicadores críticos.</p>
    </section>

    <section class="kpi-grid">
      <article class="kpi card"><h3>Receita</h3><p class="value">R$ 12,8M</p><span class="trend up">+18%</span></article>
      <article class="kpi card"><h3>Margem</h3><p class="value">34,6%</p><span class="trend up">+2,1 p.p.</span></article>
      <article class="kpi card"><h3>NPS</h3><p class="value">74</p><span class="trend up">+6 pts</span></article>
      <article class="kpi card"><h3>Churn</h3><p class="value">1,9%</p><span class="trend down">-0,4 p.p.</span></article>
    </section>
  </main>
</body>
</html>`;
}

function buildCss(): string {
  return `:root {
  --bg: #0d1224;
  --card: #141d38;
  --text: #eef3ff;
  --muted: #a2b2d7;
  --accent: #5f8dff;
  --accent2: #4fd9ff;
  --ok: #39d98a;
  --warn: #ffb84d;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: "Segoe UI", Inter, Arial, sans-serif;
  color: var(--text);
  background: radial-gradient(1200px 600px at 20% -10%, #223466 0%, var(--bg) 45%), var(--bg);
}
.topbar {
  position: sticky; top: 0;
  display: flex; align-items: center; justify-content: space-between;
  padding: 16px 28px;
  background: rgba(13, 18, 36, 0.8);
  border-bottom: 1px solid rgba(162, 178, 215, 0.2);
}
.brand { font-weight: 800; letter-spacing: .3px; }
.menu { display: flex; gap: 14px; }
.menu a { color: var(--muted); text-decoration: none; font-weight: 600; }
.btn-primary {
  border: 0; border-radius: 10px; padding: 10px 14px; cursor: pointer;
  color: white; font-weight: 700;
  background: linear-gradient(135deg, var(--accent), var(--accent2));
}
.container { max-width: 1100px; margin: 28px auto; padding: 0 20px; }
.card {
  background: linear-gradient(180deg, rgba(20,29,56,0.96), rgba(20,29,56,0.84));
  border: 1px solid rgba(162,178,215,0.2);
  border-radius: 18px;
  box-shadow: 0 18px 40px rgba(4, 10, 24, 0.45);
}
.hero { padding: 26px; margin-bottom: 16px; }
.eyebrow { color: var(--accent2); text-transform: uppercase; letter-spacing: 1px; font-size: 12px; margin: 0 0 8px; }
.subtitle { color: var(--muted); max-width: 760px; }
.kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.kpi { padding: 18px; }
.kpi h3 { color: var(--muted); margin: 0; font-size: 14px; }
.value { margin: 8px 0 4px; font-size: 28px; font-weight: 800; }
.trend.up { color: var(--ok); font-weight: 700; }
.trend.down { color: var(--warn); font-weight: 700; }
@media (max-width: 980px) {
  .kpi-grid { grid-template-columns: repeat(2, 1fr); }
  .menu { display: none; }
}`;
}

class FakeOpenAIClient {
  chat = {
    completions: {
      create: async (params: ChatCreateParams) => {
        const messages = params.messages || [];
        const systemPrompt = messages.find((m) => m.role === 'system')?.content?.toString() || '';
        const toolNames = (params.tools || []).map((t) => t.function?.name).filter(Boolean) as string[];
        const toolMessages = messages.filter((m) => m.role === 'tool');
        const userGoal = messages.find((m) => m.role === 'user')?.content?.toString() || 'create dashboard';

        const mkToolCall = (name: string, args: Record<string, unknown>, id: string) => ({
          id,
          type: 'function',
          function: { name, arguments: JSON.stringify(args) },
        });

        // Manager agent flow
        if (systemPrompt.includes('You are the Swarm Manager')) {
          if (toolMessages.length === 0) {
            return this.toolResponse(params.model || 'fake-model', [
              mkToolCall('explore_codebase', { input: 'Inspect the current project structure and key files before implementation.' }, 'mgr_call_1'),
            ]);
          }
          if (toolMessages.length === 1) {
            return this.toolResponse(params.model || 'fake-model', [
              mkToolCall('lookup_memory', { input: 'Check historical project context, architecture decisions, and previous patterns.' }, 'mgr_call_2'),
            ]);
          }
          if (toolMessages.length === 2) {
            return this.toolResponse(params.model || 'fake-model', [
              mkToolCall('implement_code', { input: userGoal }, 'mgr_call_3'),
            ]);
          }
          if (toolMessages.length === 3 && toolNames.includes('review_patch')) {
            return this.toolResponse(params.model || 'fake-model', [
              mkToolCall('review_patch', { input: 'Review generated landing dashboard files' }, 'mgr_call_4'),
            ]);
          }
          if (toolNames.includes('check_acceptance')) {
            return this.toolResponse(params.model || 'fake-model', [
              mkToolCall('check_acceptance', { input: 'Validate dashboard acceptance criteria' }, 'mgr_call_5'),
            ]);
          }
          return this.textResponse(params.model || 'fake-model', 'COMPLETED\nLanding dashboard enterprise entregue com HTML e CSS.');
        }

        // Coder agent flow (tool names are prefixed with coder:)
        if (systemPrompt.includes('You are the Coder of the Swarm DNA')) {
          const createFileTool = toolNames.find((n) => n?.endsWith('create_file'));
          if (!createFileTool) {
            return this.textResponse(params.model || 'fake-model', 'Sem ferramenta create_file disponível.');
          }
          if (toolMessages.length === 0) {
            return this.toolResponse(params.model || 'fake-model', [
              mkToolCall(createFileTool, { path: 'index.html', content: buildHtml(userGoal) }, 'coder_call_1'),
              mkToolCall(createFileTool, { path: 'styles.css', content: buildCss() }, 'coder_call_2'),
            ]);
          }
          return this.textResponse(params.model || 'fake-model', 'Arquivos gerados: index.html, styles.css');
        }

        if (systemPrompt.includes('You are the Reviewer of the Swarm DNA')) {
          return this.textResponse(params.model || 'fake-model', 'PASS\n- Sem riscos críticos\n- Estrutura empresarial adequada');
        }

        if (systemPrompt.includes('You are the Assurance Agent')) {
          return this.textResponse(params.model || 'fake-model', 'PASS\n- Critérios mínimos atendidos');
        }

        if (systemPrompt.includes('You are the Memory Agent')) {
          return this.textResponse(params.model || 'fake-model', 'Nenhuma decisão histórica necessária para este escopo.');
        }

        return this.textResponse(params.model || 'fake-model', 'OK');
      },
    },
  };

  private textResponse(model: string, content: string) {
    return {
      id: `chatcmpl_${Date.now()}`,
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model,
      choices: [
        {
          index: 0,
          finish_reason: 'stop',
          message: { role: 'assistant', content },
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
    };
  }

  private toolResponse(model: string, toolCalls: any[]) {
    return {
      id: `chatcmpl_${Date.now()}`,
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model,
      choices: [
        {
          index: 0,
          finish_reason: 'tool_calls',
          message: { role: 'assistant', content: null, tool_calls: toolCalls },
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
    };
  }
}

describe('fire flow e2e (real swarm orchestration without external API key)', () => {
  let originalCwd: string;
  let tempDir: string;

  beforeEach(() => {
    originalCwd = process.cwd();
    tempDir = fs.mkdtempSync(path.join(originalCwd, 'test-fire-flow-'));
    process.chdir(tempDir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it(
    'runs run_swarm end-to-end and generates enterprise landing dashboard through manager + specialist agents',
    async () => {
      const client = {
        client: new FakeOpenAIClient(),
        command: async (input: any) => {
          const command = typeof input === 'string' ? input : input.command;
          const stdout = execFileSync('powershell', ['-NoProfile', '-Command', command], {
            cwd: tempDir,
            encoding: 'utf8',
          });
          return typeof input === 'string' ? { text: () => stdout } : { text: stdout };
        },
      };

      const plugin = await MasterPlugin({
        directory: tempDir,
        client: client as any,
        worktree: 'main',
      } as any);

      const runSwarm = plugin.tool?.run_swarm;
      expect(runSwarm).toBeDefined();

      const goal = [
        'Build a polished corporate landing page for the master-plugin project.',
        'Use project context and memory to shape the content and tone.',
        'The result must include index.html and styles.css, with an executive dashboard style.',
        'Keep it responsive and production-ready using plain HTML and CSS.',
        'Do not ask for manual file templates; decide implementation details autonomously.',
      ].join('\n');

      const result = await (runSwarm as any).execute(
        { goal, mode: 'balanced' },
        { worktree: 'main' },
      );

      const htmlPath = path.join(tempDir, 'index.html');
      const cssPath = path.join(tempDir, 'styles.css');
      expect(fs.existsSync(htmlPath)).toBe(true);
      expect(fs.existsSync(cssPath)).toBe(true);

      const html = fs.readFileSync(htmlPath, 'utf8');
      const css = fs.readFileSync(cssPath, 'utf8');
      expect(html).toContain('Enterprise Executive Dashboard');
      expect(html).toContain('kpi-grid');
      expect(css).toContain('.kpi-grid');
      expect(css).toContain('radial-gradient');
      expect(typeof result).toBe('string');
      expect(result).toContain('COMPLETED');
    },
    120000,
  );
});
