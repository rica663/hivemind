export enum OrchestrationMode {
  CHEAP = 'cheap',
  BALANCED = 'balanced',
  EXPENSIVE = 'expensive',
  COMPLETE = 'complete',
}

export const ORCHESTRATION_MODE_VALUES = Object.values(OrchestrationMode);

const MODE_ALIASES: Record<string, OrchestrationMode> = {
  plan: OrchestrationMode.BALANCED,
  review: OrchestrationMode.EXPENSIVE,
};

export function normalizeOrchestrationMode(
  mode: string | undefined,
): { mode: OrchestrationMode; normalizedFrom?: string } {
  if (!mode) return { mode: OrchestrationMode.BALANCED };

  const lower = mode.toLowerCase();
  if (ORCHESTRATION_MODE_VALUES.includes(lower as OrchestrationMode)) {
    return { mode: lower as OrchestrationMode };
  }

  const alias = MODE_ALIASES[lower];
  if (alias) {
    return { mode: alias, normalizedFrom: mode };
  }

  return { mode: OrchestrationMode.BALANCED, normalizedFrom: mode };
}

export interface ModeConfig {
  mode: OrchestrationMode;
  agents: string[];
  mandatoryReview: boolean;
  toolSet: string[];
  curationFrequency: 'periodic' | 'event-driven' | 'real-time';
}

export const MODES: Record<OrchestrationMode, ModeConfig> = {
  [OrchestrationMode.CHEAP]: {
    mode: OrchestrationMode.CHEAP,
    agents: ['Architect', 'Coder', 'Assurance'],
    mandatoryReview: false,
    toolSet: ['read_file', 'edit_file', 'command', 'search', 'repo_map', 'lint', 'test_runner', 'create_folder', 'create_file', 'move_file', 'list_directory', 'find_files', 'install_dependency', 'init', 'mempalace', 'knowledge_query', 'update_status'],
    curationFrequency: 'periodic',
  },
  [OrchestrationMode.BALANCED]: {
    mode: OrchestrationMode.BALANCED,
    agents: ['Architect', 'Coder', 'Reviewer', 'SME', 'Explorer', 'MemoryAgent'],
    mandatoryReview: true,
    toolSet: ['read_file', 'edit_file', 'command', 'search', 'repo_map', 'knowledge_query', 'status', 'test_runner', 'lint', 'create_folder', 'create_file', 'move_file', 'list_directory', 'find_files', 'install_dependency', 'init', 'mempalace'],
    curationFrequency: 'event-driven',
  },
  [OrchestrationMode.EXPENSIVE]: {
    mode: OrchestrationMode.EXPENSIVE,
    agents: ['Architect', 'Coder', 'Reviewer', 'SME', 'Explorer', 'MemoryAgent', 'Coordinator', 'Ops', 'ReleaseAuthority'],
    mandatoryReview: true,
    toolSet: ['*'], // All tools available
    curationFrequency: 'real-time',
  },
  [OrchestrationMode.COMPLETE]: {
    mode: OrchestrationMode.COMPLETE,
    agents: ['Architect', 'Coder', 'Reviewer', 'SME', 'Explorer', 'MemoryAgent', 'Coordinator', 'Ops', 'ReleaseAuthority', 'SecurityAudit', 'QualityGate'],
    mandatoryReview: true,
    toolSet: ['*'],
    curationFrequency: 'real-time',
  },
};
