import { describe, it, expect } from 'vitest';
import {
  MEMORY_PALACE_DIR,
  SESSIONS_DIR,
  PLANS_DIR,
  KNOWLEDGE_DIR,
  EVIDENCE_DIR,
  DEFAULT_PLAN_FILE,
  DEFAULT_CONTEXT_FILE,
  DEFAULT_SPEC_FILE,
} from './constants';

describe('constants', () => {
  it('defines MEMORY_PALACE_DIR', () => {
    expect(MEMORY_PALACE_DIR).toBe('.mempalace');
  });

  it('defines SESSIONS_DIR as subdirectory of MEMORY_PALACE_DIR', () => {
    expect(SESSIONS_DIR).toBe('.mempalace/sessions');
  });

  it('defines PLANS_DIR as subdirectory of MEMORY_PALACE_DIR', () => {
    expect(PLANS_DIR).toBe('.mempalace/plans');
  });

  it('defines KNOWLEDGE_DIR as subdirectory of MEMORY_PALACE_DIR', () => {
    expect(KNOWLEDGE_DIR).toBe('.mempalace/knowledge');
  });

  it('defines EVIDENCE_DIR as subdirectory of MEMORY_PALACE_DIR', () => {
    expect(EVIDENCE_DIR).toBe('.mempalace/evidence');
  });

  it('defines DEFAULT_PLAN_FILE in PLANS_DIR', () => {
    expect(DEFAULT_PLAN_FILE).toBe('.mempalace/plans/plan.json');
  });

  it('defines DEFAULT_CONTEXT_FILE in MEMORY_PALACE_DIR', () => {
    expect(DEFAULT_CONTEXT_FILE).toBe('.mempalace/context.md');
  });

  it('defines DEFAULT_SPEC_FILE in MEMORY_PALACE_DIR', () => {
    expect(DEFAULT_SPEC_FILE).toBe('.mempalace/spec.md');
  });

  it('all paths are strings', () => {
    expect(typeof MEMORY_PALACE_DIR).toBe('string');
    expect(typeof SESSIONS_DIR).toBe('string');
    expect(typeof PLANS_DIR).toBe('string');
    expect(typeof KNOWLEDGE_DIR).toBe('string');
    expect(typeof EVIDENCE_DIR).toBe('string');
    expect(typeof DEFAULT_PLAN_FILE).toBe('string');
    expect(typeof DEFAULT_CONTEXT_FILE).toBe('string');
    expect(typeof DEFAULT_SPEC_FILE).toBe('string');
  });

  it('all paths start with MEMORY_PALACE_DIR', () => {
    const allPaths = [SESSIONS_DIR, PLANS_DIR, KNOWLEDGE_DIR, EVIDENCE_DIR];
    allPaths.forEach(path => {
      expect(path.startsWith(MEMORY_PALACE_DIR)).toBe(true);
    });
  });
});
