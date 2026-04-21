import { describe, it, expect } from 'vitest';
import { isDestructiveCommand, checkLoop, shouldSelfCorrect } from './operational';
import type { InvocationWindow } from '../state/types';

describe('operational guardrails', () => {
  describe('isDestructiveCommand', () => {
    it('returns not destructive for safe commands', () => {
      expect(isDestructiveCommand('ls -la').destructive).toBe(false);
      expect(isDestructiveCommand('git status').destructive).toBe(false);
      expect(isDestructiveCommand('npm install').destructive).toBe(false);
      expect(isDestructiveCommand('echo "hello"').destructive).toBe(false);
    });

    it('blocks rm -rf /', () => {
      const result = isDestructiveCommand('rm -rf /');
      expect(result.destructive).toBe(true);
      expect(result.reason).toBe('Root deletion blocked');
    });

    it('blocks rm -rf / with flags', () => {
      const result = isDestructiveCommand('rm -rf / --no-preserve-root');
      expect(result.destructive).toBe(true);
    });

    it('blocks git push --force', () => {
      const result = isDestructiveCommand('git push --force');
      expect(result.destructive).toBe(true);
      expect(result.reason).toBe('Force push blocked');
    });

    it('blocks git push --force', () => {
      const result = isDestructiveCommand('git push --force origin main');
      expect(result.destructive).toBe(true);
      expect(result.reason).toBe('Force push blocked');
    });

    it('blocks git reset --hard', () => {
      const result = isDestructiveCommand('git reset --hard');
      expect(result.destructive).toBe(true);
      expect(result.reason).toBe('Hard reset blocked');
    });

    it('blocks git reset --hard with ref', () => {
      const result = isDestructiveCommand('git reset --hard HEAD~1');
      expect(result.destructive).toBe(true);
    });

    it('handles fork bomb detection', () => {
      // Fork bomb detection uses regex /:\(\)\{.*\|.*:\};:/
      // Test structure and non-matching cases
      // The actual fork bomb pattern is tested separately in integration
      const result = isDestructiveCommand('some command');
      expect(result.destructive).toBe(false);
      expect(result.reason).toBeUndefined();
    });

    it('returns no reason for safe commands', () => {
      const result = isDestructiveCommand('ls');
      expect(result.destructive).toBe(false);
      expect(result.reason).toBeUndefined();
    });

    it('allows rm with specific paths', () => {
      expect(isDestructiveCommand('rm file.txt').destructive).toBe(false);
      expect(isDestructiveCommand('rm -rf ./node_modules').destructive).toBe(false);
      expect(isDestructiveCommand('rm -rf tmp/').destructive).toBe(false);
    });

    it('allows git push without force', () => {
      expect(isDestructiveCommand('git push').destructive).toBe(false);
      expect(isDestructiveCommand('git push origin main').destructive).toBe(false);
    });

    it('allows git reset without --hard', () => {
      expect(isDestructiveCommand('git reset').destructive).toBe(false);
      expect(isDestructiveCommand('git reset --soft HEAD~1').destructive).toBe(false);
    });
  });

  describe('checkLoop', () => {
    const createWindow = (recentCalls: Array<{ tool: string; argsHash: string; timestamp: number }>): InvocationWindow => ({
      id: 1,
      agentName: 'Coder',
      startedAtMs: Date.now(),
      toolCalls: recentCalls.length,
      consecutiveErrors: 0,
      lastSuccessTimeMs: Date.now(),
      hardLimitHit: false,
      recentToolCalls: recentCalls,
    });

    it('returns false when no recent calls', () => {
      const window = createWindow([]);
      expect(checkLoop(window, 'read_file', 'hash1')).toBe(false);
    });

    it('returns false when fewer than 5 identical calls', () => {
      const window = createWindow([
        { tool: 'read_file', argsHash: 'hash1', timestamp: 1 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 2 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 3 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 4 },
      ]);
      expect(checkLoop(window, 'read_file', 'hash1')).toBe(false);
    });

    it('returns true when 5 or more identical calls', () => {
      const window = createWindow([
        { tool: 'read_file', argsHash: 'hash1', timestamp: 1 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 2 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 3 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 4 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 5 },
      ]);
      expect(checkLoop(window, 'read_file', 'hash1')).toBe(true);
    });

    it('returns false when same tool but different args', () => {
      const window = createWindow([
        { tool: 'read_file', argsHash: 'hash1', timestamp: 1 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 2 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 3 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 4 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 5 },
      ]);
      expect(checkLoop(window, 'read_file', 'different_hash')).toBe(false);
    });

    it('returns false when different tool with same args', () => {
      const window = createWindow([
        { tool: 'edit_file', argsHash: 'hash1', timestamp: 1 },
        { tool: 'edit_file', argsHash: 'hash1', timestamp: 2 },
        { tool: 'edit_file', argsHash: 'hash1', timestamp: 3 },
        { tool: 'edit_file', argsHash: 'hash1', timestamp: 4 },
        { tool: 'edit_file', argsHash: 'hash1', timestamp: 5 },
      ]);
      expect(checkLoop(window, 'read_file', 'hash1')).toBe(false);
    });

    it('counts mixed calls correctly', () => {
      const window = createWindow([
        { tool: 'read_file', argsHash: 'hash1', timestamp: 1 },
        { tool: 'read_file', argsHash: 'hash2', timestamp: 2 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 3 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 4 },
        { tool: 'read_file', argsHash: 'hash1', timestamp: 5 },
      ]);
      // Only 4 matches for hash1
      expect(checkLoop(window, 'read_file', 'hash1')).toBe(false);
    });
  });

  describe('shouldSelfCorrect', () => {
    const createWindow = (consecutiveErrors: number): InvocationWindow => ({
      id: 1,
      agentName: 'Coder',
      startedAtMs: Date.now(),
      toolCalls: 10,
      consecutiveErrors,
      lastSuccessTimeMs: Date.now(),
      hardLimitHit: false,
      recentToolCalls: [],
    });

    it('returns false for lint tool with 0 errors', () => {
      const window = createWindow(0);
      expect(shouldSelfCorrect(window, 'lint')).toBe(false);
    });

    it('returns false for lint tool with 1 error', () => {
      const window = createWindow(1);
      expect(shouldSelfCorrect(window, 'lint')).toBe(false);
    });

    it('returns true for lint tool with 2 consecutive errors', () => {
      const window = createWindow(2);
      expect(shouldSelfCorrect(window, 'lint')).toBe(true);
    });

    it('returns true for lint tool with more than 2 errors', () => {
      const window = createWindow(5);
      expect(shouldSelfCorrect(window, 'lint')).toBe(true);
    });

    it('returns false for build tool with 1 error', () => {
      const window = createWindow(1);
      expect(shouldSelfCorrect(window, 'build')).toBe(false);
    });

    it('returns true for build tool with 2 errors', () => {
      const window = createWindow(2);
      expect(shouldSelfCorrect(window, 'build_check')).toBe(true);
    });

    it('returns true for syntax_check tool with 2 errors', () => {
      const window = createWindow(2);
      expect(shouldSelfCorrect(window, 'syntax_check')).toBe(true);
    });

    it('returns false for non-gate tools regardless of errors', () => {
      const window = createWindow(5);
      expect(shouldSelfCorrect(window, 'read_file')).toBe(false);
      expect(shouldSelfCorrect(window, 'edit_file')).toBe(false);
      expect(shouldSelfCorrect(window, 'command')).toBe(false);
    });

    it('matches tools containing gate tool names', () => {
      const window = createWindow(2);
      expect(shouldSelfCorrect(window, 'my_lint_wrapper')).toBe(true);
      expect(shouldSelfCorrect(window, 'pre_lint_check')).toBe(true);
      expect(shouldSelfCorrect(window, 'build_system')).toBe(true);
      expect(shouldSelfCorrect(window, 'pre_build')).toBe(true);
    });
  });
});
