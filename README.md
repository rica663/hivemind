# Hivemind

Hivemind is an OpenCode plugin that runs a multi-agent swarm with guardrails, memory, and runtime validation.

## How Hivemind Thinks

Hivemind uses an orchestrated mind model:

- `.swarm` is the **execution brain**: live run state, traces, guardrail outcomes, and run logs.
- `.mempalace` is the **long-term memory**: durable knowledge, diaries, and searchable project context.
- Execution loop: **retrieve -> decide -> act -> validate -> persist**.

```mermaid
flowchart LR
  A["User Goal"] --> B["Manager Orchestration"]
  B --> C["Retrieve Context (.mempalace)"]
  B --> D["Execute Tools/Agents (.swarm runtime)"]
  D --> E["Validate (lint/test/acceptance)"]
  E --> F["Persist Signals + Memory"]
  F --> C
  E --> G["COMPLETED or BLOCKED"]
```

## What You Get

- Multi-agent orchestration powered by OpenAI Agents SDK + OpenCode plugin runtime.
- Tool bridge for file operations, command execution, search, repo mapping, knowledge query, MemPalace, lint/test/status.
- Guardrails for authority, workflow gates, loop detection, and destructive commands.
- Modes: `cheap`, `balanced`, `expensive`, with alias normalization (`plan` -> `balanced`, `review` -> `expensive`).
- Live trace visibility in OpenCode (`trace=critical`) with controlled persistence under `.swarm`.

## Swarm Agents

Hivemind is not a single model prompt. It is a coordinated set of agent roles:

- `Manager`: orchestrates the plan, delegates work, and owns final `COMPLETED` / `BLOCKED`.
- `Coder` (`implement_code`): performs implementation changes.
- `Explorer` (`explore_codebase`): maps structure and dependencies before coding.
- `SME` (`do_research`): handles deeper diagnosis and domain-level investigation.
- `Reviewer` (`review_patch`): quality/risk review in non-cheap modes.
- `MemoryAgent` (`lookup_memory`): retrieves and curates historical context from MemPalace.
- `Assurance` (`check_acceptance`): lightweight acceptance validator in `cheap` mode.

Mode behavior:

- `cheap`: Manager + Coder + Explorer + SME + Assurance.
- `balanced` / `expensive` : Manager + Coder + Explorer + SME + Reviewer + MemoryAgent.

## Guardrails

Hivemind enforces guardrails at runtime (not just in prompt text):

- **Authority Guard (`GOVERNANCE_LOCK`)**: blocks restricted agents from editing source code directly.
- **Memory Gate (`MEMORY_GATE`)**: in `expensive`/, code mutation is blocked until memory checkpoint is established (`knowledge_query` or `lookup_memory`).
- **Workflow Gate (`REVIEWER_GATE_VIOLATION`)**: prevents repeated coder loops without review transition.
- **Operational Guard (`OPERATIONAL_GUARD`)**: blocks destructive commands (for example hard reset/force push/root delete patterns).
- **Loop Guard (`LOOP_GUARD`)**: blocks repeated equivalent tool-call patterns.
- **Safe Trace Defaults**: trace payloads are sanitized in `trace_detail=safe` to reduce sensitive leakage.

Trust model in practice:

- Every run produces runtime evidence (`.swarm/swarm.log`, live trace, archived trace).
- Guardrail failures are explicit and visible in logs/traces.
- Final outputs are contract-style (`COMPLETED` with evidence, or `BLOCKED` with reason).

## Quickstart

### 1) Install

```powershell
cd <repo-root>
npm install
```

### 2) Build

```powershell
npm run build
```

### 3) Install MemPalace (recommended)

```powershell
npm install -g mempalace
mempalace status
```

MemPalace improves continuity across runs by enabling memory retrieval and durable write-back.

### 4) Run Hivemind

Inside OpenCode:

```text
/swarm run [goal=Create runtime-fire-output/index.html and runtime-fire-output/styles.css as a polished enterprise landing page, mode=balanced, trace=critical, trace_detail=safe]
```

### 5) Validate output

```powershell
Test-Path .\runtime-fire-output\index.html
Test-Path .\runtime-fire-output\styles.css
Get-Content .\.swarm\swarm.log -Tail 40
```

Expected:

- Final output contains `COMPLETED`.
- Target files exist.
- `.swarm/swarm.log` records run completion.

## Commands and Runtime Interface

Plugin tools:

- `run_swarm(goal, mode?, trace?, trace_detail?)`
- `swarm_status()`
- `swarm_plan()`
- `swarm_init()`

Supported tracing args in `run_swarm`:

- `trace`: `off | critical` (default: `critical`)
- `trace_detail`: `safe` (default: `safe`)

Bridged tools (mode-dependent):

- File/system: `read_file`, `edit_file`, `create_folder`, `create_file`, `move_file`, `list_directory`, `find_files`
- Execution/context: `command`, `search`, `repo_map`
- Memory/knowledge: `knowledge_query`, `mempalace`
- Quality/status: `test_runner`, `lint`, `update_status`

## Memory and Cost Efficiency

Hivemind reduces token waste over time by shifting from blind exploration to targeted recall.

Why this lowers cost in long-lived workflows:

- fewer repeated repository scans,
- fewer repeated prompt explanations for the same architecture,
- more focused tool usage because prior decisions are retrieved first.

### Practical Measurement Recipe

Use the same task family twice (first-time vs follow-up):

1. Run baseline:
   - New task with little prior memory.
   - Keep trace enabled (`trace=critical`).
2. Run follow-up:
   - Similar task after memory has been written.
3. Compare evidence:
   - `.swarm/traces/<runId>.jsonl` event flow,
   - tool call mix (less broad exploration, more targeted retrieval),
   - model usage signals and shorter context-heavy turns.
4. Confirm outcome quality is preserved:
   - acceptance checks still pass,
   - final output remains `COMPLETED`.

## Graph Capabilities: Current vs Planned

### Current (available now)

- Structural repo mapping via `repo_map` for architecture hotspots and blast-radius awareness.
- Semantic retrieval via `knowledge_query` + MemPalace search for historical decisions and context reuse.

### Planned / Not default yet

- Semantic vector knowledge graph layer (embeddings + similarity graph traversal) on top of current mapping/retrieval flow.
- Goal: improve recall precision and reduce unnecessary context/tool churn in large repositories.

## Where to Look While It Runs

Primary runtime artifacts:

- `.swarm/swarm.log` -> lifecycle log for swarm runs.
- `.swarm/trace.current.jsonl` -> live ring-buffer trace for current/most recent run.
- `.swarm/traces/<runId>.jsonl` -> archived per-run trace.

Critical live event types you will see:

- `agent_started`
- `handoff`
- `tool_call_started`
- `tool_call_finished`
- `guardrail_result`
- `status_transition`
- `run_error`
- `run_completed`

Retention and noise control:

- `trace.current.jsonl` is capped (ring buffer) to avoid context bloat.
- archived traces are pruned by retention policy.
- payloads are sanitized in `safe` detail mode (no raw reasoning dump).

## Orchestration Modes

- `cheap`: faster, lower-cost orchestration with lightweight validation.
- `balanced`: default mode for strong delivery quality.
- `expensive`: deeper specialist usage and stricter coordination.
- `complete`: maximum orchestration depth and quality checks.

Aliases:

- `plan` -> `balanced`
- `review` -> `expensive`

## Troubleshooting

| Symptom | Likely Cause | Mitigation |
|---|---|---|
| `401 incorrect API key` | Invalid fallback key or endpoint mismatch | Prefer OpenCode Go auth; remove stale `OPENAI_API_KEY`; verify provider route |
| `Tool <name> not found` | Prompt references unavailable runtime tools | Use runtime toolset as source of truth; align instructions |
| `Max turns exceeded` | Repeated failing loop pattern | tighten task prompt, reduce failing command patterns, review guardrail output |
| `429 provider quota` | Upstream provider quota reached | retry later or switch compatible model/route |
| `404 Not Found` | Model/transport mismatch | use model compatible with endpoint transport (`chat/completions` vs `messages`) |

## Technical Notes

For deeper hardening rationale:

- `docs/hardening-2026-04-20.md`

## Roadmap

- richer live observability and timeline UX in OpenCode,
- stronger transient failure auto-recovery,
- planned semantic vector graph layer for memory retrieval.

## Contributing

1. Keep changes focused and testable.
2. Prefer runtime-validated flows over static assumptions.
3. Keep prompts/tool contracts aligned with real runtime behavior.
4. Document measurable acceptance criteria for new capabilities.
