# Task: bring the judge to Vincent's decisions (Work 4 of step 00)

Repository: /Users/Vincent/Workspace/albatrion, branch `v2/step-00-baseline` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute). No other worker is running.

## Why

The independent reference interpreter (`src/core/engine/__tests__/step-reference/`) decides whether the engine computed the right result. Vincent settled five open questions and one defect on 2026-12-15 (`agents-workflow/behavior/DECISIONS.md`, section "실패, 진단과 예산"; the scenes are written there). In two of them the interpreter gives a different answer than the decision, and one set of test expectations still holds the old answer. Until they agree, an engine that follows the decisions is judged wrong.

The interpreter is a judge: it is written from the model and the decisions and imports no code of the engine under test (repository `CLAUDE.md`, Verification Discipline 2). Keep it so.

## Read first

- `agents-workflow/behavior/DECISIONS.md`, section "실패, 진단과 예산" (the six bullets added on 12-15), and `agents-workflow/steps/00-floor/README.md`, "Work 4".
- For part B: `agents-workflow/steps/01-gates-second-half/records/inputs/gb-cut/REPORT.md`, bullet "Reset of a suspended root". For part C: `agents-workflow/steps/01-gates-second-half/records/inputs/cyc-open/REPORT.md` (the two reduced cases and the model sentences they cite).
- `src/core/engine/assets/MODEL.md` around the lines those reports cite (84, 202–205, 222, 224, 345).

## What to do

### A. The value cut at the recursive depth limit is `[]`

Decision: when a self-referencing array is cut at depth 512, the last array is `[]`, not `[undefined]`. The engine already does this. `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx` still expects `nestedLists(512, [undefined])` in the cases the expected-failure list classes as `DEFECT` (eight rows over the render and react18 projects). Change those expectations to the decided value and nothing else in the file, add the line that `tools/step-engine/judge-lists/decided-changes.tsv` requires for a decided change (read its header for the form), and remove the rows from `tools/step-engine/lists/failing-tests.tsv` once the cases pass. Check what the reference interpreter gives for the same input; if it gives `[undefined]`, correct it in the same part and say so.

### B. A reset of a suspended root publishes no root while the failure lasts

Decision: a root suspended by a failing condition, when reset, publishes the absence of the root while the failure lasts, not an empty root; the reset takes effect, so recovery shows the loaded value; a reset of an ordinarily inactive root is still skipped.

1. Write the scene of the decision as a test of the interpreter, in the `step-reference` test file where it belongs: root active when the context is open and the output price differs from 1; price derives 2 unless the context fails, then 1; load memo "original", edit to "edited", set the failing context, reset the root, recover. Assert the three observations: absence during the failure, "original" after recovery, and the ordinary inactive root that reopens with "edited".
2. Run it and show it failing on the first observation with the empty root.
3. Repair the interpreter at the cause. Candidates found by reading, not by a run: the failure branch of `settleInput.ts` (where `publishSuspendedReadings` is called) and `settleInput/publishSuspendedReadings.ts`. Leave the check that decides whether a reset target is live from the last completed Solve as it is; both implementations agree on what it produces.
4. Show the test passing.

### C. A loop member that re-enters starts from the caller's write

Decision: when a gated member of a loop becomes active again during an operation, the loop's first run starts from what the caller wrote in that operation, not from the value the member kept while inactive.

1. Write three scenes as interpreter tests: `quote = heldPrice`, `heldPrice = max(quote, 0)` active when `quote > -3`, load `heldPrice = 2`, write `quote = -1`, expected 0 and 0; and the two reduced cases of `cyc-open/REPORT.md` (seed 2: load `{o1:{m5:1}}`, write `/o0/m4 = 2`, expected 2 for both; seed 3: load `{}`, write `/o0 = {}`, write `/o0/o3 = {m3:2}`, write `/o0/o1/m0 = -1`, expected 0 for all four), with the formulas that report gives.
2. Run them and show them failing with the interpreter's present answers (2 and 2; 1; 2).
3. Repair the interpreter by the rule, stated once: an appearing derived member is stale and is computed in the loop's first run; its kept value is not its start value. Do not special-case the three scenes.
4. Show them passing. Then run the case of seed 3, operation 90 (`reduce90`: load `{}`, `/o0 = {}`, `/o0/o3 = {m3:-5}`, `/o0 = {o1:{m0:2}}`) and report what the repaired interpreter gives and whether the same rule explains it; do not change anything for it without reporting first.

### D. Three sentences owed to the model

Add to `src/core/engine/assets/MODEL.md`, at the places the cited lines stand, in the document's own language and style, one sentence each for: a reused loop that is restarted later in the same Solve counts what running it would have charged (first layout's count and last tuple in a virtual ledger); the last complete sweep is looked for inside the restarted run only; an appearing derived loop member starts stale and does not use its kept value. Each sentence states the rule and the failure it prevents. Do not restate what the model already says.

### E. Nothing else moved

After A to D, one at a time: the whole `step-reference` directory in every project that runs it, with full isolation; `yarn test:engine`; the full run of the five projects compared with the expected-failure list by `check-failing-set`, as section 2 of `agents-workflow/steps/00-floor/records/H5-BRANCH-POINT-CLOSED.md` did; `zsh tools/step-engine/harness/standingChecks.sh h6 --without-baselines`; `zsh tools/step-engine/harness/rungates.sh h6`; `yarn lint`; `yarn typecheck`.

Every case whose state changed against the run recorded in H5 is reported with its key and the reason. A comparison test that now fails because the engine differs from the corrected interpreter on a form the engine serves is a finding about the engine: describe it (schema, operations, both values), leave it red, and do not list it or change the engine.

## What you may and may not change

- You may change: the interpreter under `src/core/engine/__tests__/step-reference/` and its test files; `src/__tests__/e2e/engineDiagnostics.scaling.test.tsx` as part A says; `decided-changes.tsv`; rows of `failing-tests.tsv` for cases that now pass by A; `MODEL.md` as part D says.
- You may not change the engine or any other product source, any other test or expectation, or a time limit. The interpreter must not import engine code.
- Do NOT commit, push, stash or reset. The coordinator commits after review.
- When a part passes only by narrowing the rule, by special-casing a scene, or by touching a file this brief does not name, stop on that part, report it, and continue with the others.
- `git`, `yarn`, `npm` are run as the only command in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc. Heavy commands one at a time. Storybook runs outside the sandbox.

## Deliverable

Write `agents-workflow/steps/00-floor/records/H6-JUDGE.md` in Korean (headings, commands, paths and identifiers stay in English): the result in the first lines (which parts are done, the exit codes of `check-failing-set` and `yarn test:engine`), one section per part with the failing run before and the passing run after, the mechanism of each repair with file and line references, the three model sentences as added, every changed case of part E, and a closing section that separates what you ran, what you only read, and what you did not check. Report done with `worker_done`, summarizing in a few lines.
