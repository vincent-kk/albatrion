# Task: design the speed measurement of step 00 (design only)

Repository: /Users/Vincent/Workspace/albatrion, branch `v2/step-00-baseline` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute).

This task writes a design and work orders. It runs no benchmark, no test and no build: another worker is renaming test files and timing test runs in this workspace, and anything heavy here would spoil its numbers. Read code and documents, and write one file.

## Why

Step 00 ends with a speed baseline (`agents-workflow/steps/00-floor/README.md`, "Work 3"). Vincent wants the present engine measured as a ratio to the base engine, and the same measurement repeated with the same code every time a later step adds a feature, so each step shows what it cost or gained. The engine is the propagation engine under `src/core/engine/settle/`; later steps restore refused features and then reduce the amount of computation.

## Fixed requirements (Vincent)

1. **Both sides are measured from bundled output.** Loading sources unbundled adds import cost and gives wrong numbers. The present engine is measured from the package's built bundle, the base engine from a bundle built at its tag.
2. **The comparison is a ratio to the base engine**, tag `archive/settlement-engine-before-rebuild`. The step-model original, tag `archive/settlement-engine-step-model`, is available as a second reference. Both tags are on the remote.
3. **The method stays in the repository**: the measuring code, the command, and a record format, so the same items are measured the same way after each feature lands and the records can be compared over time.
4. Existing measuring code may be reused or replaced. If a different design is more efficient or measures something more useful, write it new and say why.

## Read first

- `bench/distEngine/` (it already loads built workspace bundles and installed 0.16.x bundles), the package `CLAUDE.md` sections "Build Output" and the benchmark paragraph of "Fractal Contracts in This Package".
- `tools/step-engine/README.md`, `tools/step-engine/baselines/README.md` (how the tags are materialized and bundled), and the measuring tools under `tools/step-engine/harness/` (`instr.sh` and `instr/`, `measure.mts`, `fieldVisitorCounts.sh`, the alternating benchmarks the workflow documents mention), with `agents-workflow/tools/README.md` and `agents-workflow/goals/INDICATORS.md` for what the earlier work measured and which limits it met.
- `agents-workflow/steps/05-speed/README.md` for the items step 05 will need, so this design does not have to be replaced there.
- `/Users/Vincent/Workspace/albatrion/TESTPOLICY.md` for the field-count groups and the scale widths (64, 256, 1,024, and 4,096 under `SCHEMA_FORM_SCALE_RANGE=complete`).

## What the design must settle

1. **What is measured.** A fixed set of scenarios through the public entry points, each named and stable: mount (load), single leaf write, whole-object write, array verbs, a gate switch, a derived chain, an injection, a reset, validation where it belongs, at the widths that show growth. For each scenario say what behavior it stands for and which later step is expected to move it. State how a scenario that the present engine refuses is recorded (as refused with its refusal name, never as a time, and never silently dropped), so the same list keeps working as steps restore features.
2. **Which indicators.** Time per operation is required. Propose what else is worth recording because it is less noisy or explains the time: instruction counts (the Darwin counters under `tools/step-engine/harness/instr/`), calls or visits counted by probes, allocations or retained memory. For each, say whether it can be taken from a bundle without instrumenting the code under measurement, and what it costs to keep working when names in the source change (one probe already broke on a renamed constant).
3. **How the two bundles are produced and addressed.** The exact steps from a tag to a bundle (materialize without changing this checkout's HEAD, install, build, where the output lives, how it is cached and how the cache is invalidated), the same for the present tree, and how the harness is told which bundle is which. The base engine's public API differs in places from the present one: list the differences that matter to the scenarios and how one scenario description drives both.
4. **How a fair number is obtained.** Process isolation, warm-up, sample counts, alternating order between the two sides, the statistic reported (and its spread), garbage collection control, pinned Node flags, what machine state is recorded, and the noise bound below which a ratio change is not a finding. Say how long one full measurement takes and whether a shorter form exists for use during a step.
5. **The record.** One file per measurement in a fixed format: commit, bundle identities, environment, per scenario and width the values of both sides and the ratio, and the refused scenarios. Say where the records live, how two records are compared by a command, and what the summary printed for a person looks like.
6. **Where the code lives and what it may import.** Follow the package's rules for benchmarks and tools; the harness must not make the package export anything for its sake.
7. **How it is verified.** How a reader knows the harness measures the bundle it claims (for example by a deliberate slowdown in one bundle that the ratio must show), and that a scenario exercises the behavior it names.

## Deliverable

Write `agents-workflow/steps/00-floor/records/H2-SPEED-DESIGN.md` in Korean (headings, commands, paths and identifiers stay in English): three lead lines (what is measured and how long it takes, what is reused and what is new, the largest risk), one section per point above, then **work orders** for the worker who will build it: ordered steps, the files to create or change, the command that proves each step, and what is out of scope. Mark every statement about existing code as read, not run. Close with the decisions that are Vincent's, one line each with your recommendation. Report done with `worker_done`, summarizing in a few lines.

## Constraints

Write only the deliverable. Do not run benchmarks, tests, builds or installs; do not create worktrees; do not commit, push, stash or reset. `git` is run as the only command in its shell call: no pipes, no `cd`, no `VAR=x` prefix. A decision this brief does not cover stops you: report it, do not guess.
