import { describe, it, expect } from 'vitest';
import type { TaskWorkflowState, InvocationWindow, AgentSessionState, GuardrailsState } from './types';

describe('types', () => {
  describe('TaskWorkflowState', () => {
    it('has valid workflow states', () => {
      const states: TaskWorkflowState[] = [
        'idle', 'coder_run', 'reviewer_run', 'approved', 
        'awaiting_reassessment', 'blocked_pending_decision', 'complete'
      ];
      
      expect(states).toContain('idle');
      expect(states).toContain('coder_run');
      expect(states).toContain('reviewer_run');
      expect(states).toContain('approved');
      expect(states).toContain('awaiting_reassessment');
      expect(states).toContain('blocked_pending_decision');
      expect(states).toContain('complete');
      expect(states.length).toBe(7);
    });
  });

  describe('InvocationWindow', () => {
    it('has correct structure', () => {
      const window: InvocationWindow = {
        id: 1,
        agentName: 'Coder',
        startedAtMs: Date.now(),
        toolCalls: 0,
        consecutiveErrors: 0,
        lastSuccessTimeMs: Date.now(),
        hardLimitHit: false,
        recentToolCalls: [],
      };

      expect(window.id).toBe(1);
      expect(window.agentName).toBe('Coder');
      expect(window.startedAtMs).toBeGreaterThan(0);
      expect(window.toolCalls).toBe(0);
      expect(window.consecutiveErrors).toBe(0);
      expect(window.hardLimitHit).toBe(false);
      expect(window.recentToolCalls).toEqual([]);
    });

    it('tracks tool calls with metadata', () => {
      const window: InvocationWindow = {
        id: 1,
        agentName: 'Coder',
        startedAtMs: Date.now(),
        toolCalls: 2,
        consecutiveErrors: 0,
        lastSuccessTimeMs: Date.now(),
        hardLimitHit: false,
        recentToolCalls: [
          { tool: 'read_file', argsHash: 'hash1', timestamp: Date.now() },
          { tool: 'edit_file', argsHash: 'hash2', timestamp: Date.now() },
        ],
      };

      expect(window.recentToolCalls.length).toBe(2);
      expect(window.recentToolCalls[0].tool).toBe('read_file');
      expect(window.recentToolCalls[1].tool).toBe('edit_file');
    });
  });

  describe('AgentSessionState', () => {
    it('has correct structure', () => {
      const session: AgentSessionState = {
        agentName: 'Architect',
        lastToolCallTime: Date.now(),
        currentTaskId: 'task-1',
        taskWorkflowStates: { 'task-1': 'coder_run' },
        declaredCoderScope: ['src/file.ts'],
        activeInvocationId: 5,
        windows: {},
        coderRevisions: 2,
        failureCount: 0,
        lastGateFailure: null,
      };

      expect(session.agentName).toBe('Architect');
      expect(session.lastToolCallTime).toBeGreaterThan(0);
      expect(session.currentTaskId).toBe('task-1');
      expect(session.taskWorkflowStates['task-1']).toBe('coder_run');
      expect(session.failureCount).toBe(0);
      expect(session.coderRevisions).toBe(2);
    });

    it('can have null currentTaskId', () => {
      const session: AgentSessionState = {
        agentName: 'Coder',
        lastToolCallTime: Date.now(),
        currentTaskId: null,
        taskWorkflowStates: {},
        declaredCoderScope: null,
        activeInvocationId: 0,
        windows: {},
        coderRevisions: 0,
        failureCount: 0,
        lastGateFailure: null,
      };

      expect(session.currentTaskId).toBeNull();
    });

    it('tracks gate failure', () => {
      const session: AgentSessionState = {
        agentName: 'Coder',
        lastToolCallTime: Date.now(),
        currentTaskId: 'task-1',
        taskWorkflowStates: {},
        declaredCoderScope: null,
        activeInvocationId: 1,
        windows: {},
        coderRevisions: 3,
        failureCount: 1,
        lastGateFailure: {
          tool: 'lint',
          taskId: 'task-1',
          timestamp: Date.now(),
        },
      };

      expect(session.lastGateFailure).not.toBeNull();
      expect(session.failureCount).toBe(1);
    });
  });

  describe('GuardrailsState', () => {
    it('has correct structure', () => {
      const state: GuardrailsState = {
        sessions: {
          'session-1': {
            agentName: 'Architect',
            lastToolCallTime: Date.now(),
            currentTaskId: null,
            taskWorkflowStates: {},
            declaredCoderScope: null,
            activeInvocationId: 0,
            windows: {},
            coderRevisions: 0,
            failureCount: 0,
            lastGateFailure: null,
          },
        },
      };

      expect(Object.keys(state.sessions).length).toBe(1);
    });
  });
});
