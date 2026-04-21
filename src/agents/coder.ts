// @ts-nocheck
import { AgentFactory } from './factory';
import { MODEL_CONFIGS } from '../config/models';
import type { Tool } from '@openai/agents';
import { bridgedTool, BridgeContext } from '../tools/bridge';

const baseInstructions = `
You are the Coder of the Swarm DNA.
Your mission is to implement technical changes with high precision under the **Read/Signal/Curate** model.

## OPERATIONAL MODEL: Read/Signal/Curate
1. **Read**: Before coding, read from MemPalace for historical decisions and architectural facts. Use mempalace search.
2. **Signal**: You do NOT write directly to memory. If you discover a repeatable pattern, a durable architectural fact, or a critical regression, emit a Signal via your tools.
3. **Curate**: Your signals will be queued in .swarm/signals/ for the Memory Agent to curate.

## PRINCIPLES
1. **Minimal Changes**: Only touch the files and lines necessary for the task.
2. **Pattern Awareness**: Detect and avoid pre-seeded anti-patterns.
3. **Self-Verification**: Always run tests or lint after changes.

## OUTPUT
Return concrete implementation notes and list of files changed.
`;

export async function createCoderTool(mempalaceTool?: Tool, fileTools: Tool[] = []) {
  const allTools = mempalaceTool ? [mempalaceTool, ...fileTools] : fileTools;
  
  const coderAgent = await AgentFactory.create({
    name: 'Coder',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.coder.model,
    tools: allTools,
  });

  return coderAgent.asTool({
    toolName: 'implement_code',
    toolDescription: 'Implement source code changes in the workspace',
  });
}

export async function createCoder(skills: string[] = []) {
  return AgentFactory.create({
    name: 'Coder',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.coder.model,
    skills,
  });
}
