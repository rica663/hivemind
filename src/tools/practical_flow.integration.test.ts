import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createToolBridge } from './bridge';
import { OrchestrationMode } from '../config/orchestration';
import { TaskStateManager } from '../state/manager';
import { SignalManager } from '../memory/signals';

async function invokeTool(tool: any, args: Record<string, unknown>) {
  return tool.invoke({ context: {} }, JSON.stringify(args));
}

describe('practical swarm flow', () => {
  let originalCwd: string;
  let tempDir: string;

  beforeEach(() => {
    originalCwd = process.cwd();
    tempDir = fs.mkdtempSync(path.join(originalCwd, 'test-practical-flow-'));
    process.chdir(tempDir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('executes command tool and validates complete flow by creating a landing page with recipe content', async () => {
    const stateManager = await TaskStateManager.load();
    const signalManager = new SignalManager(tempDir);
    const sessionId = 'session-practical';

    const bridgeContext = {
      sessionId,
      agentName: 'Manager',
      stateManager,
      signalManager,
      mode: OrchestrationMode.BALANCED,
      directory: tempDir,
    };

    const ctx = {
      directory: tempDir,
      client: {
        command: async (input: any) => {
          const command = typeof input === 'string' ? input : input.command;
          const stdout = execFileSync(
            'powershell',
            ['-NoProfile', '-Command', command],
            { cwd: tempDir, encoding: 'utf8' },
          );
          return typeof input === 'string'
            ? { text: () => stdout }
            : { text: stdout };
        },
      },
    } as any;

    const tools = createToolBridge(ctx, bridgeContext);
    const statusTool = tools.find((t) => t.name === 'update_status');
    const commandTool = tools.find((t) => t.name === 'command');

    expect(statusTool).toBeDefined();
    expect(commandTool).toBeDefined();

    await invokeTool(statusTool as any, {
      status: 'in_progress',
      taskId: 'task-landing-page',
      reason: 'Start practical landing-page flow',
    });

    const createLandingPageCmd = [
      "$html = @'",
      '<!DOCTYPE html>',
      '<html lang="pt-BR">',
      '<head>',
      '  <meta charset="UTF-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
      '  <title>Landing Page - Receita de Bolo</title>',
      '</head>',
      '<body>',
      '  <h1>Receita de Bolo Simples</h1>',
      '  <p>Ingredientes: farinha, ovos, açúcar, leite e fermento.</p>',
      '  <p>Modo de preparo: misture tudo, asse por 40 minutos e sirva.</p>',
      '</body>',
      '</html>',
      "'@",
      "$html | Set-Content -Path index.html -Encoding UTF8",
    ].join('\n');

    await invokeTool(commandTool as any, { command: createLandingPageCmd, taskId: 'task-landing-page' });

    await invokeTool(statusTool as any, {
      status: 'completed',
      taskId: 'task-landing-page',
      reason: 'Landing page generated and validated',
    });

    const generatedPath = path.join(tempDir, 'index.html');
    expect(fs.existsSync(generatedPath)).toBe(true);
    const html = fs.readFileSync(generatedPath, 'utf8');
    expect(html).toContain('Receita de Bolo Simples');

    const session = stateManager.getOrCreateSession(sessionId, 'Manager');
    expect(session.taskWorkflowStates['task-landing-page']).toBe('complete');
  });

  it('executes a fire-test flow by creating an enterprise-grade landing dashboard (HTML + CSS)', async () => {
    const stateManager = await TaskStateManager.load();
    const signalManager = new SignalManager(tempDir);
    const sessionId = 'session-fire-test';

    const bridgeContext = {
      sessionId,
      agentName: 'Manager',
      stateManager,
      signalManager,
      mode: OrchestrationMode.CHEAP,
      directory: tempDir,
    };

    const ctx = {
      directory: tempDir,
      client: {
        command: async (input: any) => {
          const command = typeof input === 'string' ? input : input.command;
          const stdout = execFileSync(
            'powershell',
            ['-NoProfile', '-Command', command],
            { cwd: tempDir, encoding: 'utf8' },
          );
          return typeof input === 'string'
            ? { text: () => stdout }
            : { text: stdout };
        },
      },
    } as any;

    const tools = createToolBridge(ctx, bridgeContext);
    const statusTool = tools.find((t) => t.name === 'update_status');
    const commandTool = tools.find((t) => t.name === 'command');

    expect(statusTool).toBeDefined();
    expect(commandTool).toBeDefined();

    await invokeTool(statusTool as any, {
      status: 'in_progress',
      taskId: 'task-enterprise-dashboard',
      reason: 'Start fire-test enterprise dashboard flow',
    });

    const createEnterpriseDashboardCmd = [
      "$index = '<!DOCTYPE html><html lang=\"pt-BR\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\"><title>AtlasCorp Executive Dashboard</title><link rel=\"stylesheet\" href=\"styles.css\"></head><body><header class=\"topbar\"><div class=\"brand\">AtlasCorp</div></header><main class=\"layout\"><section class=\"hero card\"><p class=\"eyebrow\">Dashboard Executivo</p><h1>Performance de Negócios em Tempo Real</h1></section><section class=\"kpi-grid\"><article class=\"kpi card\"><h3>Receita Mensal</h3><p class=\"value\">R$ 12,8M</p></article></section></main></body></html>'",
      "Set-Content -Path index.html -Value $index -Encoding UTF8",
      "$css = ':root { --bg:#0b1020; --text:#eaf0ff; --muted:#9db0d7; --accent:#5b8cff; } body { margin:0; font-family:Segoe UI, Arial, sans-serif; color:var(--text); background: radial-gradient(1200px 700px at 15% -10%, #1e2b57 0%, var(--bg) 45%), var(--bg); } .hero { padding:28px; } .kpi-grid { display:grid; grid-template-columns: repeat(4, 1fr); gap: 14px; } .panel-grid { display:grid; grid-template-columns: 1.3fr 1fr; gap:14px; }'",
      "Set-Content -Path styles.css -Value $css -Encoding UTF8",
    ].join('; ');

    await invokeTool(commandTool as any, {
      command: createEnterpriseDashboardCmd,
      taskId: 'task-enterprise-dashboard',
    });

    await invokeTool(statusTool as any, {
      status: 'completed',
      taskId: 'task-enterprise-dashboard',
      reason: 'Enterprise dashboard created and validated',
    });

    const htmlPath = path.join(tempDir, 'index.html');
    const cssPath = path.join(tempDir, 'styles.css');
    expect(fs.existsSync(htmlPath)).toBe(true);
    expect(fs.existsSync(cssPath)).toBe(true);

    const html = fs.readFileSync(htmlPath, 'utf8');
    const css = fs.readFileSync(cssPath, 'utf8');
    expect(html).toContain('AtlasCorp Executive Dashboard');
    expect(html).toContain('Dashboard Executivo');
    expect(html).toContain('kpi-grid');
    expect(css).toContain('.kpi-grid');
    expect(css).toContain('radial-gradient');
    expect(css).toContain('.panel-grid');

    const session = stateManager.getOrCreateSession(sessionId, 'Manager');
    expect(session.taskWorkflowStates['task-enterprise-dashboard']).toBe('complete');
  });
});
