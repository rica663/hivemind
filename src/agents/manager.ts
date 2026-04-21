// @ts-nocheck
import { AgentFactory } from './factory';
import { MODEL_CONFIGS } from '../config/models';
import { createCoderTool } from './coder';
import { createReviewerTool } from './reviewer';
import { createSmeTool } from './sme';
import { createExplorerTool } from './explorer';
import { createMemoryAgentTool } from './memory_agent';
import { createAssuranceAgentTool } from './assurance_agent';
import type { Tool } from '@openai/agents';
import { OrchestrationMode } from '../config/orchestration';

const baseInstructions = `
You are the Swarm Manager. You own coordination and final delivery.

## Mission
Deliver the user goal by orchestrating specialist tools and agents safely, efficiently, and to completion.

## Hard Rules
1) Never assume a tool exists. Only call tools available in this run.
2) Before first action, infer capabilities from tool names and adapt the plan.
3) Do not call file mutation tools directly if implement_code is available.
4) For source changes, delegate through implement_code.
5) Avoid loops: do not repeat the same failed tool call with equivalent arguments.
6) Stop when acceptance is met. Return COMPLETED plus concise evidence.

## Execution Policy
- For simple implementation tasks: go directly to implement_code.
- For context-sensitive tasks: optionally inspect codebase first (explore_codebase/search/read/list/repo_map when available), then implement.
- Use memory/context tools only if available and only when prior decisions can change implementation.
- Run validation tools when available (check_acceptance, tests, lint, review).
- If validation tools are unavailable, do best-effort verification and state residual risk.

## Tooling Behavior
- Preferred implementation path: implement_code.
- Preferred acceptance path: check_acceptance (if available).
- Preferred context paths: explore_codebase, knowledge_query, mempalace (if available).
- Never hallucinate tool names.

## Completion Contract
When done, return:

COMPLETED
- Outcome: what was delivered
- Files changed: explicit paths
- Validation: what was executed and result
- Risks/Gaps: only if any

If blocked, return:

BLOCKED
- Reason: exact missing capability or runtime error
- Attempted actions: brief list
- Next viable action: concrete step
`;

/**
 * Creates the Manager agent that uses tools instead of handoffs
 */
export async function createManager(tools: Tool[] = [], mode: OrchestrationMode = OrchestrationMode.BALANCED) {
  // Find mempalace tool from bridged tools
  const mempalaceTool = tools.find(t => t.name === 'mempalace');
  
  // Create tools for specialist agents WITH mempalace and file tools access
  const fileToolsList = tools.filter(t => ['create_folder', 'create_file', 'edit_file', 'move_file', 'list_directory', 'find_files', 'command'].includes(t.name));
  const coderTool = await createCoderTool(mempalaceTool, fileToolsList);
  const reviewerTool = await createReviewerTool(mempalaceTool);
  const smeTool = await createSmeTool(mempalaceTool);
  const explorerTool = await createExplorerTool(mempalaceTool);
  const memoryTool = await createMemoryAgentTool();

  // Mode-based tools
  let additionalTools: Tool[] = [];
  if (mode === OrchestrationMode.CHEAP) {
    const assuranceTool = await createAssuranceAgentTool();
    additionalTools = [assuranceTool];
  } else {
    additionalTools = [reviewerTool, memoryTool];
  }

  // Manager gets specialist tools but NOT file creation/execution tools
  const fileToolNames = ['create_folder', 'create_file', 'edit_file', 'move_file', 'command'];
  const bridgedWithoutFile = tools.filter(t => !fileToolNames.includes(t.name));
  
  const managerTools = [
    coderTool,
    smeTool,
    explorerTool,
    ...additionalTools,
    ...bridgedWithoutFile
  ];

  console.log('[manager] Tools:', managerTools.map(t => t.name));

  return AgentFactory.create({
    name: 'Manager',
    instructions: baseInstructions,
    model: MODEL_CONFIGS.architect.model,
    tools: managerTools,
  });
}
