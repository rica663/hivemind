import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TaskStateManager } from './manager';

// Mock the fs module
vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
  writeFile: vi.fn(),
  mkdir: vi.fn(),
}));

vi.mock('node:path', () => ({
  dirname: vi.fn().mockReturnValue('/mock/dir'),
  join: vi.fn((...args: string[]) => args.join('/')),
}));

import * as fs from 'node:fs/promises';

describe('TaskStateManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('load', () => {
    it('loads existing state from file', async () => {
      const mockState = { sessions: { 'session-1': { agentName: 'Architect' } } };
      (fs.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(JSON.stringify(mockState));

      const manager = await TaskStateManager.load();

      expect(fs.readFile).toHaveBeenCalled();
      expect(manager).toBeInstanceOf(TaskStateManager);
    });

    it('initializes empty state when file does not exist', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();

      expect(manager).toBeInstanceOf(TaskStateManager);
    });

    it('handles corrupted JSON gracefully', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockResolvedValue('not valid json');

      const manager = await TaskStateManager.load();

      expect(manager).toBeInstanceOf(TaskStateManager);
    });
  });

  describe('save', () => {
    it('saves state to file', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));
      (fs.mkdir as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
      (fs.writeFile as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);

      const manager = await TaskStateManager.load();
      await manager.save();

      expect(fs.mkdir).toHaveBeenCalled();
      expect(fs.writeFile).toHaveBeenCalled();
    });
  });

  describe('getOrCreateSession', () => {
    it('creates new session if not exists', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();
      const session = manager.getOrCreateSession('session-123', 'Coder');

      expect(session.agentName).toBe('Coder');
      expect(session.lastToolCallTime).toBeGreaterThan(0);
      expect(session.currentTaskId).toBeNull();
      expect(session.taskWorkflowStates).toEqual({});
      expect(session.declaredCoderScope).toBeNull();
      expect(session.activeInvocationId).toBe(0);
      expect(session.windows).toEqual({});
      expect(session.coderRevisions).toBe(0);
      expect(session.lastGateFailure).toBeNull();
    });

    it('returns existing session and updates agentName and lastToolCallTime', async () => {
      const mockState = {
        sessions: {
          'session-123': {
            agentName: 'Architect',
            lastToolCallTime: 1000,
            currentTaskId: 'task-1',
            taskWorkflowStates: { 'task-1': 'coder_run' },
            declaredCoderScope: ['file.ts'],
            activeInvocationId: 5,
            windows: {},
            coderRevisions: 2,
            lastGateFailure: null,
          },
        },
      };
      (fs.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(JSON.stringify(mockState));

      const manager = await TaskStateManager.load();
      const session = manager.getOrCreateSession('session-123', 'Coder');

      expect(session.agentName).toBe('Coder');
      expect(session.lastToolCallTime).toBeGreaterThan(1000);
    });
  });

  describe('beginInvocation', () => {
    it('returns null for architect agent (no limits)', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();
      manager.getOrCreateSession('session-1', 'Architect');
      const window = manager.beginInvocation('session-1', 'Architect');

      expect(window).toBeNull();
    });

    it('returns null for architect (case insensitive)', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();
      manager.getOrCreateSession('session-1', 'ARCHITECT');
      const window = manager.beginInvocation('session-1', 'ARCHITECT');

      expect(window).toBeNull();
    });

    it('creates new invocation window for non-architect agents', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();
      manager.getOrCreateSession('session-1', 'Coder');
      const window = manager.beginInvocation('session-1', 'Coder');

      expect(window).not.toBeNull();
      expect(window!.id).toBe(1);
      expect(window!.agentName).toBe('Coder');
      expect(window!.startedAtMs).toBeGreaterThan(0);
      expect(window!.toolCalls).toBe(0);
      expect(window!.consecutiveErrors).toBe(0);
      expect(window!.lastSuccessTimeMs).toBeGreaterThan(0);
      expect(window!.hardLimitHit).toBe(false);
      expect(window!.recentToolCalls).toEqual([]);
    });

    it('increments invocation ID for multiple calls', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();
      manager.getOrCreateSession('session-1', 'Coder');
      const window1 = manager.beginInvocation('session-1', 'Coder');
      const window2 = manager.beginInvocation('session-1', 'Coder');

      expect(window1!.id).toBe(1);
      expect(window2!.id).toBe(2);
    });

    it('creates window with unique key', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();
      manager.getOrCreateSession('session-1', 'Coder');
      manager.beginInvocation('session-1', 'Coder');
      const window2 = manager.beginInvocation('session-1', 'Coder');

      expect(window2).not.toBeNull();
    });
  });

  describe('getActiveWindow', () => {
    it('returns null when session does not exist', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();
      const window = manager.getActiveWindow('non-existent', 'Coder');

      expect(window).toBeNull();
    });

    it('returns null when window does not exist', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();
      manager.getOrCreateSession('session-1', 'Coder');
      const window = manager.getActiveWindow('session-1', 'Coder');

      expect(window).toBeNull();
    });

    it('returns active window after beginInvocation', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();
      manager.getOrCreateSession('session-1', 'Coder');
      manager.beginInvocation('session-1', 'Coder');
      const window = manager.getActiveWindow('session-1', 'Coder');

      expect(window).not.toBeNull();
      expect(window!.id).toBe(1);
    });
  });

  describe('advanceTaskState', () => {
    it('does nothing when session does not exist', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();
      manager.advanceTaskState('non-existent', 'task-1', 'coder_run');

      // No error thrown
    });

    it('sets task workflow state', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));

      const manager = await TaskStateManager.load();
      manager.getOrCreateSession('session-1', 'Coder');
      manager.advanceTaskState('session-1', 'task-1', 'coder_run');

      const session = manager.getOrCreateSession('session-1', 'Coder');
      expect(session.taskWorkflowStates['task-1']).toBe('coder_run');
    });
  });

  describe('updateStatus', () => {
    it('maps in_progress to coder_run and persists', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));
      (fs.mkdir as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
      (fs.writeFile as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);

      const manager = await TaskStateManager.load();
      const mapped = await manager.updateStatus('session-1', 'task-1', 'in_progress');

      expect(mapped).toBe('coder_run');
      const session = manager.getOrCreateSession('session-1', 'Manager');
      expect(session.taskWorkflowStates['task-1']).toBe('coder_run');
      expect(fs.writeFile).toHaveBeenCalled();
    });

    it('maps completed to complete and resets failureCount', async () => {
      (fs.readFile as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('ENOENT'));
      (fs.mkdir as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
      (fs.writeFile as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);

      const manager = await TaskStateManager.load();
      const session = manager.getOrCreateSession('session-1', 'Manager');
      session.failureCount = 2;
      const mapped = await manager.updateStatus('session-1', 'task-1', 'completed');

      expect(mapped).toBe('complete');
      expect(session.failureCount).toBe(0);
      expect(session.taskWorkflowStates['task-1']).toBe('complete');
    });
  });
});
