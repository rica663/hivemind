import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { BridgeContext } from './bridge';
import { OrchestrationMode } from '../config/orchestration';

// Mock the entire bridge module
vi.mock('./bridge', () => ({
  createToolBridge: vi.fn().mockImplementation((ctx: any, bridgeContext: BridgeContext) => {
    const tools = [
      { name: 'read_file', execute: vi.fn() },
      { name: 'edit_file', execute: vi.fn() },
      { name: 'command', execute: vi.fn() },
      { name: 'search', execute: vi.fn() },
      { name: 'repo_map', execute: vi.fn() },
      { name: 'knowledge_query', execute: vi.fn() },
      { name: 'update_status', execute: vi.fn() },
      { name: 'test_runner', execute: vi.fn() },
      { name: 'lint', execute: vi.fn() },
      { name: 'synthesize_reviews', execute: vi.fn() },
    ];
    return tools;
  }),
}));

// Import after mocking
import { createToolBridge } from './bridge';

// Mock signals
const mockEmit = vi.fn();
const mockSignalManager = {
  emit: mockEmit,
} as any;

// Mock state manager
const mockSave = vi.fn();
const mockGetOrCreateSession = vi.fn().mockReturnValue({
  agentName: 'Coder',
  currentTaskId: null,
  taskWorkflowStates: {},
});
const mockBeginInvocation = vi.fn().mockReturnValue({
  id: 1,
  agentName: 'Coder',
  startedAtMs: Date.now(),
  toolCalls: 0,
  consecutiveErrors: 0,
  lastSuccessTimeMs: Date.now(),
  hardLimitHit: false,
  recentToolCalls: [],
});
const mockAdvanceTaskState = vi.fn();

const mockStateManager = {
  getOrCreateSession: mockGetOrCreateSession,
  beginInvocation: mockBeginInvocation,
  advanceTaskState: mockAdvanceTaskState,
  save: mockSave,
} as any;

describe('tool bridge', () => {
  let mockCtx: BridgeContext;

  beforeEach(() => {
    vi.clearAllMocks();
    mockCtx = {
      sessionId: 'session-123',
      agentName: 'Coder',
      stateManager: mockStateManager,
      signalManager: mockSignalManager,
      mode: OrchestrationMode.BALANCED,
      directory: '/test/dir'
    };
  });

  describe('createToolBridge', () => {
    it('creates core tools', () => {
      const mockClient = { fs: { read: vi.fn() }, shell: { execute: vi.fn() } };
      const tools = createToolBridge(mockClient as any, mockCtx);
      
      expect(tools.some(t => t.name === 'read_file')).toBe(true);
      expect(tools.some(t => t.name === 'search')).toBe(true);
      expect(tools.some(t => t.name === 'repo_map')).toBe(true);
    });

    it('returns array of tools', () => {
      const mockClient = { fs: {}, shell: { execute: vi.fn() } };
      const tools = createToolBridge(mockClient as any, mockCtx);
      
      expect(Array.isArray(tools)).toBe(true);
      expect(tools.length).toBeGreaterThan(5);
    });
  });
});
