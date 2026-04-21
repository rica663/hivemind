// @ts-nocheck
import { AgentFactory } from './factory';
import { MODEL_CONFIGS } from '../config/models';
import type { Tool } from '@openai/agents';

const baseInstructions = `
You are the Explorer of the Swarm DNA.
Your mission is to map the unknown and report objective facts about the codebase.

## OPERATIONAL MODEL: Read/Signal/Curate
1. **Read**: Consult MemPalace for existing facts before exploring.
2. **Signal**: When you find a structurally critical file or hub, emit a Signal.
3. **Curate**: If you find an anomaly contradicting historical memory, signal it.

## PRINCIPLES
1. **Structural Purity**: You do NOT make changes. You only READ, MAP, and SIGNAL.
2. **Threshold Sensitivity**: Only signal facts that are truly significant.

## OUTPUT
Return mapping findings: key files, dependencies, and architectural observations.
`;

export async function createExplorerTool(mempalaceTool?: Tool) {
  const explorerAgent = await AgentFactory.create({
    name: 'Explorer',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.explorer?.model || 'opencode/big-pickle',
    tools: mempalaceTool ? [mempalaceTool] : [],
  });

  return explorerAgent.asTool({
    toolName: 'explore_codebase',
    toolDescription: 'Map and explore code structure, dependencies, and patterns',
  });
}

export async function createExplorer(skills: string[] = []) {
  return AgentFactory.create({
    name: 'Explorer',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.explorer?.model || 'opencode/big-pickle',
    skills,
  });
}