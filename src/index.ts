// @ts-nocheck - Temporary to bypass pre-existing type errors
import { run, setTracingDisabled } from '@openai/agents';
import { FileSession } from './sessions/file';
import { createManager } from './agents/manager';
import { getAllAgentMetadata, type OpenCodeAgentConfig } from './agents/metadata';
import { setWorkspaceDir, setOpenCodeClient } from './agents/factory';
import { createToolBridge } from './tools/bridge';
import { SESSIONS_DIR, MEMORY_PALACE_DIR, SWARM_DIR } from './config/constants';
import { SignalManager } from './memory/signals';
import { TaskStateManager } from './state/manager';
import { OrchestrationMode, ORCHESTRATION_MODE_VALUES, normalizeOrchestrationMode } from './config/orchestration';
import { tool, type Plugin } from '@opencode-ai/plugin';
import path from 'node:path';
import fs from 'node:fs';

const SWARM_LOG_FILE = '.swarm/swarm.log';

/**
 * Master Plugin for OpenCode
 * Powered by OpenAI Agents SDK
 */
export const MasterPlugin: Plugin = async (ctx) => {
  const { directory, client } = ctx;

  console.log(`[master-plugin] Initializing in ${directory}`);
  
  // Set workspace for .env lookup
  setWorkspaceDir(directory);
  setOpenCodeClient(client);
  
  // Disable internal tracing to prevent "Missing credentials" error
  setTracingDisabled(true);

  // Ensure directories exist
  const memPalacePath = path.join(directory, MEMORY_PALACE_DIR);
  const sessionsPath = path.join(directory, SESSIONS_DIR);

  if (!fs.existsSync(memPalacePath)) {
    fs.mkdirSync(memPalacePath, { recursive: true });
    console.log(`[master-plugin] Created ${MEMORY_PALACE_DIR} directory`);
  }

  if (!fs.existsSync(sessionsPath)) {
    fs.mkdirSync(sessionsPath, { recursive: true });
  }

  // Ensure .swarm directory exists for logs
  const swarmDir = path.join(directory, SWARM_DIR);
  if (!fs.existsSync(swarmDir)) {
    fs.mkdirSync(swarmDir, { recursive: true });
  }

  // Initialize Signal Management
  const signalManager = new SignalManager(directory);

  function writeSwarmLog(msg: string) {
    const timestamp = new Date().toISOString();
    const logLine = `[${timestamp}] ${msg}\n`;
    const logPath = path.join(directory, SWARM_LOG_FILE);
    fs.appendFileSync(logPath, logLine);
  }

  // Only expose SWARM as visible agent in OpenCode
  const agentMetadata = getAllAgentMetadata();

  return {
    name: 'master-plugin',

    // Register only the swarm agent in OpenCode
    agent: agentMetadata as Record<string, OpenCodeAgentConfig>,

    tool: {
      run_swarm: tool({
        description: 'Run the internal multi-agent swarm for implementation, review, QA and memory-aware planning',
args: {
          goal: tool.schema.string().describe('The task or goal to accomplish'),
          mode: tool.schema.enum([...ORCHESTRATION_MODE_VALUES, 'plan', 'review']).optional().default('balanced').describe('Orchestration mode')
        },
        execute: async (args, toolCtx) => {
          const requestedMode = args.mode || 'balanced';
          const normalized = normalizeOrchestrationMode(requestedMode);
          const mode: OrchestrationMode = normalized.mode;

          if (normalized.normalizedFrom) {
            const logMsg = normalized.mode === OrchestrationMode.BALANCED && requestedMode !== 'balanced'
              ? `[master-plugin] Unsupported mode "${requestedMode}". Defaulting to ${mode}`
              : `[master-plugin] Normalized mode "${requestedMode}" -> "${mode}"`;
            console.log(logMsg);
            writeSwarmLog(logMsg);
          }
          const startMsg = `[master-plugin] Running swarm: "${args.goal}" [Mode: ${mode}]`;
          console.log(startMsg);
          writeSwarmLog(startMsg);

          const session = new FileSession({ dir: sessionsPath });
          const stateManager = await TaskStateManager.load();

          const bridgeContext = {
            sessionId: await session.getSessionId(),
            agentName: 'Manager',
            stateManager,
            signalManager,
            mode,
            directory,
            worktree: toolCtx.worktree
          };

          console.log(`[master-plugin] Creating bridged tools...`);
          writeSwarmLog('Creating bridged tools...');
          const bridgedTools = createToolBridge(ctx, bridgeContext);
          console.log(`[master-plugin] Created ${bridgedTools.length} tools`);
          writeSwarmLog(`Created ${bridgedTools.length} tools: ${bridgedTools.map(t => t.name).join(', ')}`);
          
          console.log(`[master-plugin] Creating manager...`);
          writeSwarmLog('Creating manager agent...');
          const managerAgent = await createManager(bridgedTools, mode);
          console.log(`[master-plugin] Manager created`);
          writeSwarmLog('Manager agent created');

          console.log(`[master-plugin] Starting run...`);
          writeSwarmLog('Starting swarm run...');
          try {
            const result = await (run as any)(managerAgent, args.goal, {
              session,
              maxTurns: 20,
            });
            console.log(`[master-plugin] Run completed`);
            writeSwarmLog('Swarm run completed successfully');
            return result.finalOutput;
          } catch (err: any) {
            const errMsg = `[master-plugin] Run ERROR: ${err.message}`;
            console.log(errMsg);
            writeSwarmLog(`ERROR: ${err.message}`);
            throw err;
          }
        }
      }),
      swarm_status: tool({
        description: 'Show status of the Master Plugin swarm',
        args: {},
        execute: async () => {
          return `Master Plugin Swarm is active. 
Memory Palace: ${MEMORY_PALACE_DIR}
Sessions: ${SESSIONS_DIR}
Orchestration: Uses internal Manager with specialist agents (coder, reviewer, sme, explorer, memory_agent, assurance_agent)`;
        }
      }),
      swarm_plan: tool({
        description: 'Display the current project plan from MemPalace',
        args: {},
        execute: async () => {
          const planPath = path.join(directory, MEMORY_PALACE_DIR, 'plan.json');
          try {
            const content = await fs.promises.readFile(planPath, 'utf-8');
            return `### Current Plan\n\`\`\`json\n${content}\n\`\`\``;
          } catch {
            return 'No active plan found in .mempalace/plan.json';
          }
        }
      }),
      swarm_init: tool({
        description: 'Initialize project discovery and bootstrap MemPalace signals via tools',
        args: {},
        execute: async (_args: any, toolCtx: any) => {
          const facts: string[] = [];
          
          try {
            const toolRegistry = toolCtx?.tool;
            
            if (toolRegistry?.repo_map) {
              try {
                await toolRegistry.repo_map({ action: 'key_files' }, toolCtx);
                facts.push(`Project structure mapped`);
              } catch (e) { /* skip */ }
            }
            
            if (!facts.length) {
              const lsResult = await ctx.$`ls`.text();
              const rootFiles = lsResult.trim().split('\n').slice(0, 10);
              facts.push(`Project has ${rootFiles.length} root files`);
            }
            
            // Emit signals
            for (const fact of facts) {
              await signalManager.emit({
                type: 'ARCHITECTURE_FACT',
                confidence: 1.0,
                novelty: 1.0,
                source: 'init',
                taskId: 'BOOTSTRAP',
                summary: fact,
                context: { raw: fact }
              });
              console.log('[swarm_init] Emitted signal:', fact);
            }
            
            return `Bootstrap complete. Emitted ${facts.length} ARCHITECTURE_FACT signals via tool mediation.`;
          } catch (err: any) {
            console.log('[swarm_init] Error:', err.message, err.stack);
            return `Init error: ${err.message}`;
          }
        }
      })
    },

    config: async (opencodeConfig: Record<string, any>) => {
      // Register commands
      opencodeConfig.command = {
        ...(opencodeConfig.command || {}),
        swarm: {
          template: '/swarm $ARGUMENTS',
          description: 'Master Swarm Management: /swarm [status|plan|init|run]'
        },
        'swarm-status': {
          template: '/swarm status',
          description: 'Show swarm status'
        },
        'swarm-plan': {
          template: '/swarm plan',
          description: 'Display project plan from MemPalace'
        },
        'swarm-init': {
          template: '/swarm init',
          description: 'Initialize project discovery'
        },
        'swarm-run': {
          template: '/swarm run $ARGUMENTS',
          description: 'Run the swarm with a specific goal'
        }
      };

      // Register only SWARM agent in config callback as backup
      if (!opencodeConfig.agent) {
        opencodeConfig.agent = {};
      }
      Object.assign(opencodeConfig.agent, agentMetadata);
    }
  };
};

export default MasterPlugin;
