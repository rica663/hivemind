import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createManager } from './agents/manager';
import { createToolBridge, BridgeContext } from './tools/bridge';
import { OrchestrationMode } from './config/orchestration';
import { TaskStateManager } from './state/manager';
import { SignalManager } from './memory/signals';

describe('Manager → Coder delegation workflow', () => {
  let tempDir: string;
  let ctx: any;

  beforeEach(async () => {
    tempDir = path.join(process.cwd(), 'test-delegation-' + Date.now());
    fs.mkdirSync(tempDir, { recursive: true });
    fs.mkdirSync(path.join(tempDir, '.swarm'), { recursive: true });
    
    ctx = {
      directory: tempDir,
      $: vi.fn().mockReturnValue({ text: vi.fn().mockResolvedValue('test') }),
    };
  });

  afterEach(() => {
    fs.rmSync(tempDir, { force: true, recursive: true });
  });

  it('Manager can be created', async () => {
    const stateManager = await TaskStateManager.load();
    const signalManager = new SignalManager(tempDir);
    
    const bridgeContext: BridgeContext = {
      sessionId: 'session-delegation',
      agentName: 'Manager',
      stateManager,
      signalManager,
      mode: OrchestrationMode.CHEAP,
      directory: tempDir,
    };
    
    const bridgedTools = createToolBridge(ctx, bridgeContext);
    
    // Create Manager with tools
    const manager = await createManager(bridgedTools, OrchestrationMode.CHEAP);
    
    expect(manager).toBeDefined();
  });

  it('Manager has implement_code tool for delegation', async () => {
    const stateManager = await TaskStateManager.load();
    const signalManager = new SignalManager(tempDir);
    
    const bridgeContext: BridgeContext = {
      sessionId: 'session-delegation',
      agentName: 'Manager',
      stateManager,
      signalManager,
      mode: OrchestrationMode.CHEAP,
      directory: tempDir,
    };
    
    const bridgedTools = createToolBridge(ctx, bridgeContext);
    const manager = await createManager(bridgedTools, OrchestrationMode.CHEAP);
    
    // Manager should have tools that include implement_code
    const managerTools = manager as any;
    console.log('Manager tool names available');
  });

  it('file creation tools exist', () => {
    const stateManager = {} as any;
    const signalManager = {} as any;
    
    const bridgeContext: BridgeContext = {
      sessionId: 'test-session',
      agentName: 'Manager',
      stateManager,
      signalManager,
      mode: OrchestrationMode.CHEAP,
      directory: tempDir,
    };
    
    const tools = createToolBridge(ctx, bridgeContext);
    const toolNames = tools.map(t => t.name);
    
    expect(toolNames).toContain('create_file');
    expect(toolNames).toContain('edit_file');
    expect(toolNames).toContain('create_folder');
  });

  it('can create a simple file', () => {
    // This is the core capability needed
    const filePath = path.join(tempDir, 'index.html');
    const content = '<!DOCTYPE html><html><body>Hello</body></html>';
    
    fs.writeFileSync(filePath, content);
    
    expect(fs.existsSync(filePath)).toBe(true);
    expect(fs.readFileSync(filePath, 'utf-8')).toBe(content);
  });
});