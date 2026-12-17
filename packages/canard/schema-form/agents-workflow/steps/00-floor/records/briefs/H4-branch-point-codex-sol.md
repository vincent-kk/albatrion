# Task: take the branch point of step 00 (the full run and the confirmed expected-failure list)

Repository: /Users/Vincent/Workspace/albatrion, branch `v2/step-00-baseline` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute).

No other worker is running. Heavy commands run one at a time.

## Why

`agents-workflow/steps/00-floor/README.md`, "Work 2": after the test run rule, the whole package suite is run once and the expected-failure list is confirmed against it. That run is the point later work starts from: from then on every test run is green, a failure outside the list is a break, and a listed case that passes is a feature restored. The list (`tools/step-engine/lists/failing-tests.tsv`) is a record of one earlier run that has only been corrected for the unmarked engine unit files so far.

## Read first

- `agents-workflow/steps/00-floor/README.md` (Goal, current state, Work 2), `/Users/Vincent/Workspace/albatrion/TESTPOLICY.md`, `tools/step-engine/README.md`, `tools/step-engine/bin/check-failing-set` and `tools/step-engine/bin/test-engine`.
- `agents-workflow/steps/00-floor/records/H1c-APPLY.md` sections 6 and 8 (what was already corrected, the fifteen indirect rows, the three cases that pass in one run and time out in another) and `H3b-CONTEXT-REPAIR.md`.

## What to do

1. **Prerequisites.** Build the workspace dependencies in the order the package `CLAUDE.md` names, then `yarn build` for the package (it includes `build:verify:types`). Report each result. A build failure is reported with its output and does not stop the test run.
2. **The full run.** Run every group of every Vitest project of the package with full isolation and the JSON reporter `check-failing-set` reads (`tools/step-engine/bin/project-json-reporter.mjs`), one project at a time if that is how the tool expects it. Report per project: files, cases, passed, failed, skipped, wall time, unhandled errors.
3. **Compare with the list in both directions**, by the key of `check-failing-set`: failures outside the list, and listed cases that pass. For every difference give the key, the class and step the list holds, and the failure message or the fact that it passes.
4. **Settle each difference by its cause, never by convenience.**
   - A listed case that passes: read why (which commit or repair serves it now) and remove the row. Cases that pass in one run and time out in another are not removed: run each three times alone, report the durations, and list them as unstable with the timeout that applies; do not change a timeout.
   - A failure outside the list: decide which it is and show the evidence. A named refusal of a feature the engine does not serve yet is added as `REFUSED` with the refusal name and the owning step. A failure that follows from such a refusal is added as `REFUSED-INDIRECT` only with evidence that the form was refused. A test that reads an internal observation of the removed engine is `OBSERVATION`. Anything else is a **broken behavior**: do not list it, describe it (schema, operations, expected, received), and leave the run red on it.
   - The fifteen rows the per-edit command prints as "Indirect, refusal not observed": for each, show that a refusal causes the failure (the form's construction or a nested construction throws the named refusal) or report that it does not. Where it does not, reclassify or mark it broken as above.
   - A row whose refusal name differs from the name the engine gives is corrected, old and new reported.
5. **Rows listed under two steps.** For the rows whose step column is `01 or 03` or `02 or 03`, read the form each test builds and assign one step: a terminal selected by a gate, or a reference under a gate, belongs to the earlier step; a fixed terminal or another reference to step 03; what cannot be told apart to step 03. Report the counts per rule and twenty examples of each.
6. **The judges.** `zsh tools/step-engine/harness/standingChecks.sh branch --without-baselines` (40 expected) and `zsh tools/step-engine/harness/rungates.sh branch` (2,146 scenes, 7,512 endpoints, no difference; refusals 400 / 11 / 4). Then `yarn lint` and `yarn typecheck` (three diagnostics existed before; report the count).
7. **Close the loop.** After the list is corrected, run the comparison again on the same reports and show that the only remaining differences are the broken behaviors you described, if any. Run `yarn test:engine` and report its exit code.
8. **State the branch point.** In the report, one table: the commit it was taken on, per project the passed / expected-failure / broken counts, the list's rows by class and by step before and after, and the results of step 6.

## What you may and may not change

- You may change only `tools/step-engine/lists/failing-tests.tsv` (as step 4 and 5 say) and, if its generated companions exist, regenerate them with their own tool (`agents-workflow/steps/*/records/failing-tests.md`), saying which.
- You may not change product source, any test, expectation, timeout, tool or configuration. A break is reported, not repaired.
- Do NOT commit, push, stash or reset. The coordinator commits after review.
- When a difference can be made to disappear only by classifying it more kindly than its evidence allows, it stays red and is reported.

## Command constraints in this environment

`git`, `yarn`, `npm` are run as the only command in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc, no `; echo $?`. Use the tool's own flags to choose a directory. Save long output by running the command bare and processing it in a separate call; a `node .../vitest.mjs` call may take environment variables and redirection. Use `$TMPDIR` for scratch files and `tools/step-engine/out/` for run output. Never use `sudo`.

## Deliverable

Write `agents-workflow/steps/00-floor/records/H4-BRANCH-POINT.md` in Korean (headings, commands, paths and identifiers stay in English): three lead lines (whether the full run is green against the corrected list and on which commit, how many rows changed and how, every broken behavior found), one section per step above, and a closing section that separates what you ran, what you only read, and what you did not check. Report done with `worker_done`, summarizing in a few lines.
