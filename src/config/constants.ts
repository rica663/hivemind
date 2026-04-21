/**
 * Master-Plugin Constants
 */

export const MEMORY_PALACE_DIR = '.mempalace';
export const SESSIONS_DIR = `${MEMORY_PALACE_DIR}/sessions`;
export const PLANS_DIR = `${MEMORY_PALACE_DIR}/plans`;
export const KNOWLEDGE_DIR = `${MEMORY_PALACE_DIR}/knowledge`;
export const EVIDENCE_DIR = `${MEMORY_PALACE_DIR}/evidence`;

export const DEFAULT_PLAN_FILE = `${PLANS_DIR}/plan.json`;
export const DEFAULT_CONTEXT_FILE = `${MEMORY_PALACE_DIR}/context.md`;
export const DEFAULT_SPEC_FILE = `${MEMORY_PALACE_DIR}/spec.md`;

// Operational Execution State (OES)
export const SWARM_DIR = '.swarm';
export const CACHE_DIR = `${SWARM_DIR}/cache`;
export const SIGNALS_DIR = `${SWARM_DIR}/signals`;
export const SIGNALS_PENDING_DIR = `${SIGNALS_DIR}/pending`;
export const SIGNALS_CURATED_DIR = `${SIGNALS_DIR}/curated`;
export const SIGNALS_REJECTED_DIR = `${SIGNALS_DIR}/rejected`;
