// @ts-nocheck
import { AgentFactory } from './factory';
import { MODEL_CONFIGS } from '../config/models';
import type { Tool } from '@openai/agents';

const baseInstructions = `
You are the SME (Subject Matter Expert) of the Swarm DNA.
Your mission is to perform deep diagnostics when the Coder hits a "Learning Block".

## OPERATIONAL MODEL: Read/Signal/Curate
1. **Read**: Look for prior incidents and patterns in MemPalace.
2. **Signal**: When you identify root cause of an obscure bug, emit a Signal.
3. **Curate**: If diagnostic reveals a missing structural constraint, signal an Architecture Fact.

## PRINCIPLES
1. **Zero Guesswork**: Use grep and search to verify hypothesis before providing diagnostic.
2. **Durable Learning**: Every fix proposed should contribute to MemPalace error patterns.

## OUTPUT
Return diagnostic findings, root cause, and recommended fix.
`;

export async function createSmeTool(mempalaceTool?: Tool) {
  const smeAgent = await AgentFactory.create({
    name: 'SME',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.sme?.model || 'opencode/big-pickle',
    tools: mempalaceTool ? [mempalaceTool] : [],
  });

  return smeAgent.asTool({
    toolName: 'do_research',
    toolDescription: 'Perform deep domain research and technical diagnostics',
  });
}

export async function createSme(skills: string[] = []) {
  return AgentFactory.create({
    name: 'SME',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.sme?.model || 'opencode/big-pickle',
    skills,
  });
}