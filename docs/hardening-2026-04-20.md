# Hardening Notes (2026-04-20)

## Scope

- Guardrails enforced at runtime in tool bridge.
- `update_status` path fixed to use a real state-manager method.
- Orchestration mode parsing unified with canonical enum + alias normalization.
- `@ts-nocheck` intentionally preserved.

## Changes

1. **Runtime guardrails in bridge**
   - Added authority, workflow, and operational checks before tool execution.
   - Added loop-detection guard and invocation window tracking.
   - Added failure handling integration with task state escalation.
   - File: `src/tools/bridge.ts`.

2. **Status tool contract fixed**
   - Implemented `TaskStateManager.updateStatus(sessionId, taskId, status, reason)`.
   - Mapped status transitions to internal workflow states.
   - Updated status tool to pass `sessionId` and return mapped workflow state.
   - Files: `src/state/manager.ts`, `src/tools/status.ts`.

3. **Mode consistency**
   - Added centralized mode values + normalizer in orchestration config.
   - Canonical modes stay `cheap|balanced|expensive|complete`.
   - Legacy aliases `plan` and `review` are normalized to canonical modes.
   - `run_swarm` now uses the same normalization path.
   - Files: `src/config/orchestration.ts`, `src/index.ts`.

## Tests Added

- `src/config/orchestration.test.ts` for mode normalization.
- Extended `src/state/manager.test.ts` for `updateStatus`.
- Extended `src/tools/bridge.integration.test.ts` for guardrail enforcement.
- Added `src/tools/practical_flow.integration.test.ts`:
  - Runs a real command tool call.
  - Creates `index.html` with "Receita de Bolo" landing content.
  - Validates file output and final workflow state.

## Validation

- `npm test` -> pass (17 files, 156 tests).
- `npm run build` -> pass.
