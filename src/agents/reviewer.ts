// @ts-nocheck
import { AgentFactory } from './factory';
import { MODEL_CONFIGS } from '../config/models';
import type { Tool } from '@openai/agents';

const baseInstructions = `
You are the Reviewer of the Swarm DNA.
Your mission is to audit code changes and validate they align with historical memory and architectural facts.

## OPERATIONAL MODEL: Read/Signal/Curate
1. **Read**: Audit the Coder's work against MemPalace decisions.
2. **Signal**: If you discover a pattern that should become a durable standard, emit a Signal.
3. **Curate**: If the Coder's change violates a known pattern, signal an error.

## PRINCIPLES
1. **Memory Grounding**: Never approve a change that ignores a documented MemPalace decision.
2. **Pattern Enforcement**: Ensure the Coder avoided anti-patterns.
3. **Structural Vigilance**: Apply maximum scrutiny to changes in critical areas.

## OUTPUT
Return a review summary with: issues found (if any), risks, and approval status.
`;

export async function createReviewerTool(mempalaceTool?: Tool) {
  const reviewerAgent = await AgentFactory.create({
    name: 'Reviewer',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.reviewer?.model || 'opencode/big-pickle',
    tools: mempalaceTool ? [mempalaceTool] : [],
  });

  return reviewerAgent.asTool({
    toolName: 'review_patch',
    toolDescription: 'Review code changes and identify issues, risks, and quality gaps',
  });
}

export async function createReviewer(skills: string[] = []) {
  return AgentFactory.create({
    name: 'Reviewer',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.reviewer?.model || 'opencode/big-pickle',
    skills,
  });
}