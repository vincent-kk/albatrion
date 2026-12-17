# Task: close item A1 of schema-form step 00 (four failing standing checks): diagnose, then repair

Repository: /Users/Vincent/Workspace/albatrion, branch `1.0.0/step-engine` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute).

## Read first

- `agents-workflow/steps/00-floor/README.md`, sections "현재 상태" and "A" (Korean). Item A1 is your task.
- `agents-workflow/method/WORKING-RULES.md`, `agents-workflow/behavior/DECISIONS.md` (search it for form context, construction-time compile, gate refusal), the package `CLAUDE.md`, and the repository `CLAUDE.md` section "Verification Discipline".
- `tools/step-engine/README.md` and `agents-workflow/tools/README.md` ("상시 검사").

## Facts already established

- The application of the v2 engine sits as five commits on top of `8929574d1` (unpushed). The engine is under `src/core/engine/settle/`. v1's computation parts were deleted. A form v2 cannot take throws `JSONSchemaError` (code `UnknownJsonSchema`, `details.refusal` names the refusal) at construction.
- Right after the tools were ported (before the application) the standing checks passed 46/46. Now `zsh tools/step-engine/harness/standingChecks.sh <label> --without-baselines` passes 37 of 41.
- Failing: `gateContextAssertions` and `gateContextCounts` — forms whose gate condition reads the form context are refused at construction with refusal `gate`. `gateContextProof` and `guardSeedAdmissionProbe` fail their own self-condition validation. Sources: `tools/step-engine/harness/<name>.mts`.
- Hypothesis to test (not established): compiling the engine at form construction now refuses forms that depend on form context, which does not exist yet at that moment.
- Comparison sources: commit `8929574d1` (before the application), tag `archive/settlement-engine-before-rebuild` (engine before the rebuild), tag `archive/settlement-engine-step-model` (step model original), and `tools/step-engine/settle/` (an uncommitted copy of the pre-application engine). If you need a pre-application tree, extract it with `git archive <rev> packages/canard/schema-form` into a directory under `$TMPDIR`; do not create git worktrees and do not change the current checkout's HEAD.
- No other worker runs while you work. `tools/step-engine/harness/vitest.new.config.mts` (which ran tests against `tools/step-engine/settle`) is deleted and is restored later as item A5; do not restore it yourself. Use the commit or tag extraction above to compare. Do not edit anything under `tools/step-engine/harness/` except what your repair strictly needs.

## What to do

1. Find the root cause of each of the four failures, with evidence (the code lines, the refusal path, and a run that separates "application broke it" from "it was already so / the check is stale"). The four may have one cause or several; say which.
2. Vincent approved repairing it. If the cause is a loss introduced by the application (engine source or wiring under `src/`), repair it at the cause, in one place: first add a failing case that reproduces it (a test in the fractal that owns the code, or the standing check itself if that already fails for this reason), then fix. If the cause is a stale or wrong check in the tools, fix the check only when you can show from the model documents (`src/core/engine/assets/MODEL.md`, `DECISIONS.md`) that the check's expectation is the wrong one; never weaken a check to pass.
3. Stop and `ask` before editing if the repair needs a design decision the documents do not settle (for example, moving compile time, changing what is refused, or changing a public type), or if it touches files outside `src/core/engine/` and `tools/step-engine/`.
4. After the repair, run: `zsh tools/step-engine/harness/standingChecks.sh a1 --without-baselines` (all 41 should pass, or each failure gets a stated reason), `zsh tools/step-engine/harness/rungates.sh a1` (scenes 2,146 / endpoints 7,512 / differences 0, refusals 400 / 11 / 4 — report any change in refusal counts by name), `yarn workspace @canard/schema-form typecheck` (at most the existing 3 diagnostics), `yarn workspace @canard/schema-form lint`, and the test files your change touches with `yarn workspace @canard/schema-form vitest run <files>` (check the package scripts for the exact form).
5. Do NOT run the full test suite (a later worker does that alone). Do NOT commit, push, stash, or reset; the coordinator commits after review. Do not touch files you did not need to change.

## Command constraints in this environment

`git`, `yarn`, `npm` are run as the only command in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc, no `; echo $?`. Shape output with the tool's own flags; save long output by running the command bare and processing the saved output in a separate call. Use `$TMPDIR` for scratch files. Never use `sudo`.

## Deliverable

Write the report to `agents-workflow/steps/00-floor/records/A1-CAUSE.md` (English is fine; Korean preferred to match the folder): for each of the four checks — cause, evidence (file:line, commands run with their result lines), classification (application loss / pre-existing / stale check), the repair (files and one-line reason each) or why none. Then a section separating what you ran, what you only read, and what you did not check. Also list the impact on the failing-test list: which `REFUSED` / `REFUSED-INDIRECT` rows in `tools/step-engine/lists/failing-tests.tsv` your cause plausibly covers (pattern or test files), so the next worker can rerun them. Report done with `worker_done`, summarizing the cause, the repair, and the check results in a few lines.
