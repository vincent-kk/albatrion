# Task: close item A5 of schema-form step 00: restore the means to run tests against the pre-application engine

Repository: /Users/Vincent/Workspace/albatrion, branch `1.0.0/step-engine` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute).

## Read first

- `agents-workflow/steps/00-floor/README.md`, sections "현재 상태" and "A" (Korean). Item A5 is your task; item A1 explains why it is needed.
- `tools/step-engine/README.md`, `tools/step-engine/baselines/README.md`, and the repository `CLAUDE.md` section "Verification Discipline".

## Facts already established

- The v2 engine was applied as five commits on top of `8929574d1`. During that work `tools/step-engine/harness/vitest.new.config.mts` was deleted. Without it, the package's tests cannot be run against `tools/step-engine/settle/` (an uncommitted copy of the engine as it was before the application).
- Earlier versions of that file exist in Orca checkpoint commits, for example `git show 272b0226d:packages/canard/schema-form/tools/step-engine/harness/vitest.new.config.mts` (also `959384663`, `0e95b7745`, `2a6b927f8`; pick the latest one that matches the current tree, and say which).
- The alternative named by the step is comparing against a tag (`archive/settlement-engine-before-rebuild` or `archive/settlement-engine-step-model`), built in a separate directory. Prefer restoring the config if it works against the current tree; use the tag route only if it cannot.
- In parallel, another worker diagnoses item A1 (four failing standing checks around form context and gate refusal) and may edit `src/core/engine/`. Do not edit `src/`. Your edits are limited to `tools/step-engine/harness/` and, to document the command, `tools/step-engine/README.md`.

## What to do

1. Restore (or rewrite) the config so that one command runs a chosen set of schema-form test files with the engine resolved to `tools/step-engine/settle/` instead of `src/core/engine/settle/`, and leave a short line in `tools/step-engine/README.md` with that command.
2. Prove it resolves the old engine, not the new one: pick a test that behaves differently between the two (for example one listed as `REFUSED` in `tools/step-engine/lists/failing-tests.tsv`: it fails on the current `src/` with a `JSONSchemaError` refusal and should pass or fail differently on the old copy), run it both ways, and show the two results. Also show the resolution itself (for example, a module path printed or an alias trace), so it is not inferred from outcomes alone.
3. Then run the four tool checks of item A1 that you can run against the old engine, if the tools allow selecting it (`tools/step-engine/harness/gateContextAssertions.mts`, `gateContextCounts.mts`, `gateContextProof.mts`, `guardSeedAdmissionProbe.mts`): record whether each passes on the old engine. If the tools cannot select the old engine, say so and do not modify them.
4. Do NOT run the full test suite. Do NOT commit, push, stash, or reset; the coordinator commits after review.

## Command constraints in this environment

`git`, `yarn`, `npm` are run as the only command in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc, no `; echo $?`. Shape output with the tool's own flags; save long output by running the command bare and processing it in a separate call. Use `$TMPDIR` for scratch files. Never use `sudo`. Do not create git worktrees or change the current checkout's HEAD; if you need a tag's tree, extract it with `git archive` into `$TMPDIR`.

## Deliverable

Write the report to `agents-workflow/steps/00-floor/records/A5-COMPARE.md` (Korean preferred): the restored file and its source commit, the command, the two-way run with result lines, the resolution evidence, the four A1 checks on the old engine, and a section separating what you ran, what you only read, and what you did not check. Report done with `worker_done`, summarizing in a few lines.
