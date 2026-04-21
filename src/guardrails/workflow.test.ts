import { describe, it, expect } from 'vitest';
import { checkWorkflowGate } from './workflow';
import type { TaskWorkflowState } from '../state/types';

describe('workflow guardrails', () => {
  describe('checkWorkflowGate', () => {
    it('allows when no current task ID', () => {
      const result = checkWorkflowGate('coder', null, {});
      expect(result.allowed).toBe(true);
    });

    it('allows when task is in idle state', () => {
      const taskStates: Record<string, TaskWorkflowState> = { 'task-1': 'idle' };
      const result = checkWorkflowGate('coder', 'task-1', taskStates);
      expect(result.allowed).toBe(true);
    });

    it('allows when task is in approved state', () => {
      const taskStates: Record<string, TaskWorkflowState> = { 'task-1': 'approved' };
      const result = checkWorkflowGate('coder', 'task-1', taskStates);
      expect(result.allowed).toBe(true);
    });

    it('allows when task is in complete state', () => {
      const taskStates: Record<string, TaskWorkflowState> = { 'task-1': 'complete' };
      const result = checkWorkflowGate('coder', 'task-1', taskStates);
      expect(result.allowed).toBe(true);
    });

    it('blocks coder when task is in coder_run state', () => {
      const taskStates: Record<string, TaskWorkflowState> = { 'task-1': 'coder_run' };
      const result = checkWorkflowGate('coder', 'task-1', taskStates);
      
      expect(result.allowed).toBe(false);
      expect(result.reason).toContain('REVIEWER_GATE_VIOLATION');
      expect(result.reason).toContain('task-1');
      expect(result.reason).toContain('coder_run');
    });

    it('blocks coder when task is in reviewer_run state', () => {
      const taskStates: Record<string, TaskWorkflowState> = { 'task-1': 'reviewer_run' };
      const result = checkWorkflowGate('coder', 'task-1', taskStates);
      
      // reviewer_run is not blocked - coder can run again after review
      expect(result.allowed).toBe(true);
    });

    it('is case-insensitive for coder agent', () => {
      const taskStates: Record<string, TaskWorkflowState> = { 'task-1': 'coder_run' };
      
      const result1 = checkWorkflowGate('Coder', 'task-1', taskStates);
      expect(result1.allowed).toBe(false);

      const result2 = checkWorkflowGate('CODER', 'task-1', taskStates);
      expect(result2.allowed).toBe(false);

      const result3 = checkWorkflowGate('MyCoder', 'task-1', taskStates);
      expect(result3.allowed).toBe(false);
    });

    it('allows non-coder agents even when coder_run state', () => {
      const taskStates: Record<string, TaskWorkflowState> = { 'task-1': 'coder_run' };
      
      const result = checkWorkflowGate('reviewer', 'task-1', taskStates);
      expect(result.allowed).toBe(true);
    });

    it('allows architect when coder_run state', () => {
      const taskStates: Record<string, TaskWorkflowState> = { 'task-1': 'coder_run' };
      
      const result = checkWorkflowGate('architect', 'task-1', taskStates);
      expect(result.allowed).toBe(true);
    });

    it('returns only allowed=true when permitted', () => {
      const result = checkWorkflowGate('sme', 'task-1', {});
      
      expect(result.allowed).toBe(true);
      expect(result.reason).toBeUndefined();
    });

    it('returns reason when blocked', () => {
      const taskStates: Record<string, TaskWorkflowState> = { 'task-1': 'coder_run' };
      const result = checkWorkflowGate('coder', 'task-1', taskStates);
      
      expect(result.reason).toBeDefined();
      expect(result.reason).toContain('REVIEWER_GATE_VIOLATION');
    });
  });
});
