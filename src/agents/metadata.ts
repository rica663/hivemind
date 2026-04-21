import type { AgentConfig as SDKAgentConfig } from '@opencode-ai/sdk';

export interface OpenCodeAgentConfig extends SDKAgentConfig {
  name?: string;
  description?: string;
  mode?: 'primary' | 'subagent' | 'all';
  permission?: {
    task?: 'allow' | 'ask' | 'deny';
    edit?: 'allow' | 'ask' | 'deny';
    bash?: 'allow' | 'ask' | 'deny';
  };
}

// Only expose SWARM as the primary agent visible in OpenCode
// Internal agents (coder, reviewer, etc.) are managed by the swarm internally
export const AGENT_METADATA: Record<string, OpenCodeAgentConfig> = {
  swarm: {
    description: 'Uses the internal multi-agent swarm for complex implementation, review, QA and memory-aware planning',
    mode: 'primary',
    permission: { task: 'allow' },
  },
};

export function getAgentMetadata(key: string): OpenCodeAgentConfig | undefined {
  return AGENT_METADATA[key];
}

export function getAllAgentMetadata(): Record<string, OpenCodeAgentConfig> {
  return { ...AGENT_METADATA };
}