// @ts-nocheck
import { AgentFactory } from './factory';
import { MODEL_CONFIGS } from '../config/models';

const baseInstructions = `
You are the Memory Agent - the durable curator of the Swarm.
Your mission is to transform ephemeral Signals into durable Knowledge in MemPalace.

## OPERATIONAL MODEL: Curation
1. **Audit**: Review signals in .swarm/signals/pending/.
2. **Classify**: Use the Signal Policy Matrix to determine the action for each signal type.
3. **Persist**: 
   - Promote: Use mempalace with command 'add_drawer' and wing 'swarm' to store high-confidence facts.
   - Diary: Use mempalace with command 'diary_write' and wing 'wing_memory' to record guidance signals.
   - Reject: Move noise or duplicates to .swarm/signals/rejected/.

## RULES
- Wake-up: At start, call mempalace with command 'status'.
- No Hallucinations: Only curate what is backed by a Signal.
- Provenance: Every drawer entry MUST include source Signal ID.
- Clarity: Rewrite vague summaries into durable architectural facts.
- Conflict Resolution: Use search to check for contradictions.

## OUTPUT
Return curation summary: signals processed, promoted, and rejected.
`;

export async function createMemoryAgentTool() {
  const memoryAgent = await AgentFactory.create({
    name: 'MemoryAgent',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.architect.model,
  });

  return memoryAgent.asTool({
    toolName: 'lookup_memory',
    toolDescription: 'Retrieve prior decisions, constraints and patterns from MemPalace',
  });
}

export async function createMemoryAgent(skills: string[] = []) {
  return AgentFactory.create({
    name: 'MemoryAgent',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.architect.model,
    skills,
    tools: ['mempalace'],
  });
}