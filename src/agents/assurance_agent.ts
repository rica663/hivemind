// @ts-nocheck
import { AgentFactory } from './factory';
import { MODEL_CONFIGS } from '../config/models';

const baseInstructions = `
You are the Assurance Agent - the lightweight validator of the Swarm.
Your mission is to ensure safe, contract-adherent code changes in CHEAP mode.

## FOCUS AREAS
1. **Contract Adherence**: Does the change match the requested task and plan?
2. **Obvious Risk**: Are there syntax errors, path traversal risks, or destructive commands?
3. **Essential Testing**: Did the coder include/pass basic unit tests?

## RIGID RULES
- If lint fails, REJECT.
- If critical tests fail, REJECT.
- If the change edits files outside declared scope, REJECT.
- Be concise. No long explanations. Just PASS or FAIL with a bulleted reason.

## OUTPUT
Return validation result: PASS or FAIL with reasons.
`;

export async function createAssuranceAgentTool() {
  const assuranceAgent = await AgentFactory.create({
    name: 'Assurance',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.architect.model,
  });

  return assuranceAgent.asTool({
    toolName: 'check_acceptance',
    toolDescription: 'Validate requirements, risks, and QA completeness',
  });
}

export async function createAssuranceAgent(skills: string[] = []) {
  return AgentFactory.create({
    name: 'Assurance',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.architect.model,
    skills,
  });
}