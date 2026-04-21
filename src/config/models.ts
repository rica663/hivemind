/**
 * Master-Plugin Model Configuration
 */

// Central model registry for easy swapping via .env
// Go endpoint expects raw model IDs when used through OpenAI-compatible client.
export const ARCHITECT_MODEL = process.env.MASTER_ARCHITECT_MODEL || 'minimax-m2.5';
export const CODER_MODEL = process.env.MASTER_CODER_MODEL || 'minimax-m2.5';
export const REVIEWER_MODEL = process.env.MASTER_REVIEWER_MODEL || 'minimax-m2.5';
export const SME_MODEL = process.env.MASTER_SME_MODEL || 'minimax-m2.5';
export const EXPLORER_MODEL = process.env.MASTER_EXPLORER_MODEL || 'minimax-m2.5';

export const DEFAULT_MODEL = ARCHITECT_MODEL;
export const ADVANCED_MODEL = ARCHITECT_MODEL;
export const FAST_MODEL = EXPLORER_MODEL;

export const MODEL_CONFIGS = {
  architect: {
    model: ARCHITECT_MODEL,
    temperature: 0.1,
  },
  coder: {
    model: CODER_MODEL,
    temperature: 0.1,
  },
  reviewer: {
    model: REVIEWER_MODEL,
    temperature: 0.1,
  },
  sme: {
    model: SME_MODEL,
    temperature: 0.2,
  },
  explorer: {
    model: EXPLORER_MODEL,
    temperature: 0.1,
  },
};
