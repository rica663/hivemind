import { describe, expect, it } from 'vitest';
import {
  normalizeOrchestrationMode,
  OrchestrationMode,
  ORCHESTRATION_MODE_VALUES,
} from './orchestration';

describe('orchestration mode normalization', () => {
  it('accepts canonical modes', () => {
    for (const mode of ORCHESTRATION_MODE_VALUES) {
      const normalized = normalizeOrchestrationMode(mode);
      expect(normalized.mode).toBe(mode);
      expect(normalized.normalizedFrom).toBeUndefined();
    }
  });

  it('normalizes legacy aliases', () => {
    expect(normalizeOrchestrationMode('plan').mode).toBe(OrchestrationMode.BALANCED);
    expect(normalizeOrchestrationMode('review').mode).toBe(OrchestrationMode.EXPENSIVE);
  });

  it('falls back to balanced for unsupported mode', () => {
    const normalized = normalizeOrchestrationMode('unsupported-mode');
    expect(normalized.mode).toBe(OrchestrationMode.BALANCED);
    expect(normalized.normalizedFrom).toBe('unsupported-mode');
  });
});
