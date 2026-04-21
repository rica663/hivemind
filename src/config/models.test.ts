import { describe, it, expect } from 'vitest';
import {
  ARCHITECT_MODEL,
  CODER_MODEL,
  REVIEWER_MODEL,
  SME_MODEL,
  EXPLORER_MODEL,
  DEFAULT_MODEL,
  ADVANCED_MODEL,
  FAST_MODEL,
  MODEL_CONFIGS,
} from './models';

describe('models config', () => {
  it('defines DEFAULT_MODEL', () => {
    expect(DEFAULT_MODEL).toBe(ARCHITECT_MODEL);
  });

  it('defines ADVANCED_MODEL', () => {
    expect(ADVANCED_MODEL).toBe(ARCHITECT_MODEL);
  });

  it('defines FAST_MODEL', () => {
    expect(FAST_MODEL).toBe(EXPLORER_MODEL);
  });

  describe('MODEL_CONFIGS', () => {
    it('has architect config', () => {
      expect(MODEL_CONFIGS.architect).toBeDefined();
      expect(MODEL_CONFIGS.architect.model).toBe(ARCHITECT_MODEL);
      expect(MODEL_CONFIGS.architect.temperature).toBe(0.1);
    });

    it('has coder config', () => {
      expect(MODEL_CONFIGS.coder).toBeDefined();
      expect(MODEL_CONFIGS.coder.model).toBe(CODER_MODEL);
      expect(MODEL_CONFIGS.coder.temperature).toBe(0.1);
    });

    it('has reviewer config', () => {
      expect(MODEL_CONFIGS.reviewer).toBeDefined();
      expect(MODEL_CONFIGS.reviewer.model).toBe(REVIEWER_MODEL);
      expect(MODEL_CONFIGS.reviewer.temperature).toBe(0.1);
    });

    it('has sme config', () => {
      expect(MODEL_CONFIGS.sme).toBeDefined();
      expect(MODEL_CONFIGS.sme.model).toBe(SME_MODEL);
      expect(MODEL_CONFIGS.sme.temperature).toBe(0.2);
    });

    it('has explorer config with FAST_MODEL', () => {
      expect(MODEL_CONFIGS.explorer).toBeDefined();
      expect(MODEL_CONFIGS.explorer.model).toBe(EXPLORER_MODEL);
      expect(MODEL_CONFIGS.explorer.temperature).toBe(0.1);
    });

    it('all configs have required properties', () => {
      Object.entries(MODEL_CONFIGS).forEach(([key, config]) => {
        expect(config).toHaveProperty('model');
        expect(config).toHaveProperty('temperature');
        expect(typeof config.model).toBe('string');
        expect(typeof config.temperature).toBe('number');
      });
    });

    it('all temperatures are within valid range', () => {
      Object.values(MODEL_CONFIGS).forEach(config => {
        expect(config.temperature).toBeGreaterThanOrEqual(0);
        expect(config.temperature).toBeLessThanOrEqual(2);
      });
    });

    it('coder has lowest temperature for deterministic output', () => {
      expect(MODEL_CONFIGS.coder.temperature).toBe(0.1);
    });

    it('sme has highest temperature for creativity', () => {
      expect(MODEL_CONFIGS.sme.temperature).toBe(0.2);
    });

    it('architect has higher temperature than reviewer', () => {
      expect(MODEL_CONFIGS.architect.temperature).toBe(0.1);
    });

    it('explorer uses fast model for speed', () => {
      expect(MODEL_CONFIGS.explorer.model).toBe(FAST_MODEL);
      expect(MODEL_CONFIGS.explorer.temperature).toBe(0.1);
    });
  });
});