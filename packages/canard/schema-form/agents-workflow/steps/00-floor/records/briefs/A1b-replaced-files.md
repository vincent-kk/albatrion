# Task: check whether the other outside replacement files were carried into the branch (item A1, follow-up)

Repository: /Users/Vincent/Workspace/albatrion, branch `1.0.0/step-engine` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute).

## Why

Item A1 found that the application of the v2 engine did not carry over one outside change: the widened `hasCompleteExpressionReads` proof, which lived only as a replacement copy under `tools/step-engine/core-m1/p5/replaced/` and was then deleted. The resulting refusals were hidden in the failing-test list as "a later step will serve this" rows. The same folder held seven more replacement files. Vincent asked to check every one of them. Read `agents-workflow/steps/00-floor/records/A1-CAUSE.md` first for the pattern.

## Inputs

- The copies exist only in git history: `git show 272b0226d:packages/canard/schema-form/tools/step-engine/core-m1/p5/replaced/<name>.mts` for `exitFieldNodeChain`, `queueValueEvent`, `hasChangedEndpointValue`, `markAutomaticSources`, `getTemplateKey`, `compareDeliveryEmissions`, `sameIdentity`. Check the older checkpoints `959384663`, `0e95b7745`, `2a6b927f8` too and say whether the copies differ between them.
- How they were swapped in: `git show 272b0226d:packages/canard/schema-form/tools/step-engine/core-m1/p5/hook.mjs`. Its comment says the probe "replaces three product modules by copies under p5/replaced/ (one comparison each)" and lists five module paths; `sameIdentity` is imported by the copies; find who used `compareDeliveryEmissions` (also look at `tools/step-engine/harness/compareDeliveryEmissions.mts` in the same commit).
- The outside record: `agents-workflow/records/HISTORY-OUTSIDE.md` (search for each name, `p5`, `probe 5b`, `5c`, `R4`) and `agents-workflow/records/` reports.
- Branch states to compare against: the current `src/` file at the mapped path, the same path at `8929574d1` (before the application), and `tools/step-engine/settle/` (an uncommitted copy of the engine as it was before the application) where the path is under `settle/`.

## What to decide for each of the seven files

1. What the copy changes relative to `8929574d1` and relative to the current `src/` (a short semantic diff, not a raw dump).
2. What the copy was for: a measurement or instrumentation probe (a performance experiment, a counter, a single-comparison trial), or a behavior change that the final outside engine shipped with. Cite the outside record line or the code that settles it. If the record does not settle it, say "undetermined" and give what you found.
3. The verdict: `carried` (current `src/` already has the change), `probe-only` (never meant to ship; nothing to carry), `lost` (a shipped behavior change missing from `src/`), or `undetermined`.

## If a file is `lost`

Vincent approved repairing it the same way as A1. Restore the original logic verbatim (adapt only what the location forces: import paths, lint, the repository's comment rule, one documentation comment per declaration); first add a failing case in the owning fractal's `__tests__/` that reproduces the loss; never widen beyond the original. Stop and `ask` before editing if restoring needs a design decision, touches a shared function's signature, or reaches outside `src/core/engine/` and `tools/step-engine/`. After a repair, run the touched test files, `yarn workspace @canard/schema-form lint`, `yarn workspace @canard/schema-form typecheck` (3 existing diagnostics), `zsh tools/step-engine/harness/standingChecks.sh a1b --without-baselines` (40/40) and `zsh tools/step-engine/harness/rungates.sh a1b` (2,146 / 7,512 / 0, refusals 400 / 11 / 4). If nothing is `lost`, run nothing heavy.

Do not run the full test suite. Do not commit, stash, reset or change HEAD. Do not touch the uncommitted A1 repair in `hasCompleteExpressionReads.ts` and its test.

## Command constraints in this environment

`git`, `yarn`, `npm` alone in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc, no `; echo $?`. Write `git show` output to a file by running it bare and saving through your file tool, or compare in a separate call. Use `$TMPDIR` for scratch. Never use `sudo`.

## Deliverable

Write `agents-workflow/steps/00-floor/records/A1b-REPLACED.md` (Korean): a table of the seven files (mapped `src/` path, purpose, verdict, evidence), then one section per file with the semantic diff and the evidence, the repairs (if any) with their check results, the failing-test rows each `lost` file plausibly covers in `tools/step-engine/lists/failing-tests.tsv`, and a part separating what you ran, what you only read, and what you did not check. Report with `worker_done` in a few lines, naming each verdict.
