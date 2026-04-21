import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createToolBridge } from './bridge';
import { OrchestrationMode } from '../config/orchestration';
import { TaskStateManager } from '../state/manager';
import { SignalManager } from '../memory/signals';

async function invokeTool(tool: any, args: Record<string, unknown>) {
  return tool.invoke({ context: {} }, JSON.stringify(args));
}

describe('bridge tool creation', () => {
  let tempDir: string;
  let bridgeContext: any;
  let ctx: any;

  beforeEach(async () => {
    tempDir = path.join(process.cwd(), 'test-bridge-' + Date.now());
    fs.mkdirSync(tempDir, { recursive: true });
    
    const stateManager = await TaskStateManager.load();
    const signalManager = new SignalManager(tempDir);
    
    bridgeContext = {
      sessionId: 'test-session',
      agentName: 'Manager',
      stateManager,
      signalManager,
      mode: OrchestrationMode.CHEAP,
    };
    
    ctx = {
      directory: tempDir,
      client: {
        command: vi.fn().mockResolvedValue({ text: 'test output' }),
      },
      $: vi.fn().mockReturnValue({ text: vi.fn().mockResolvedValue('test') }),
    };
  });

  it('creates all required tools', () => {
    const tools = createToolBridge(ctx, bridgeContext);
    const toolNames = tools.map(t => t.name);
    
    const required = [
      'read_file', 'edit_file', 'command', 'search', 'repo_map',
      'lint', 'test_runner', 'create_folder', 'create_file', 'move_file',
      'list_directory', 'find_files', 'install_dependency',
      'init', 'mempalace', 'knowledge_query', 'update_status'
    ];
    
    const missing = required.filter(name => !toolNames.includes(name));
    if (missing.length) {
      console.log('MISSING TOOLS:', missing);
    }
    expect(missing.length).toBe(0);
  });

  it('create_folder has execute function', () => {
    const tools = createToolBridge(ctx, bridgeContext);
    const tool = tools.find(t => t.name === 'create_folder');
    expect(tool).toBeDefined();
    if (tool) {
      console.log('create_folder keys:', Object.keys(tool));
      console.log('create_folder has invoke:', typeof (tool as any).invoke);
    }
    expect(typeof (tool as any).invoke).toBe('function');
  });

  it('create_file has execute function', () => {
    const tools = createToolBridge(ctx, bridgeContext);
    const tool = tools.find(t => t.name === 'create_file');
    expect(tool).toBeDefined();
    if (tool) {
      console.log('create_file keys:', Object.keys(tool));
    }
    expect(typeof (tool as any).invoke).toBe('function');
  });

  it('list_directory has execute function', () => {
    const tools = createToolBridge(ctx, bridgeContext);
    const tool = tools.find(t => t.name === 'list_directory');
    expect(tool).toBeDefined();
    if (tool) {
      console.log('list_directory keys:', Object.keys(tool));
    }
    expect(typeof (tool as any).invoke).toBe('function');
  });

  it('blocks destructive command via operational guardrail', async () => {
    const tools = createToolBridge(ctx, bridgeContext);
    const commandTool = tools.find(t => t.name === 'command');
    expect(commandTool).toBeDefined();

    await expect(
      invokeTool(commandTool as any, { command: 'git reset --hard', taskId: 'task-guardrail-op' }),
    ).resolves.toContain('OPERATIONAL_GUARD');
  });

  it('enforces workflow gate on repeated coder mutation within same task', async () => {
    const tools = createToolBridge(ctx, bridgeContext);
    const createFileTool = tools.find(t => t.name === 'create_file');
    expect(createFileTool).toBeDefined();

    await invokeTool(createFileTool as any, {
      path: 'index.html',
      content: '<h1>primeiro</h1>',
      taskId: 'task-guardrail-workflow',
    });

    await expect(
      invokeTool(createFileTool as any, {
        path: 'index.html',
        content: '<h1>segundo</h1>',
        taskId: 'task-guardrail-workflow',
      }),
    ).resolves.toContain('REVIEWER_GATE_VIOLATION');
  });

  it('passes run context into repo_map and avoids ctx undefined crash', async () => {
    const tools = createToolBridge(ctx, bridgeContext);
    const repoMapTool = tools.find(t => t.name === 'repo_map');
    expect(repoMapTool).toBeDefined();

    await expect(
      invokeTool(repoMapTool as any, { action: 'key_files' }),
    ).resolves.not.toContain('Cannot destructure property');
  });
});
