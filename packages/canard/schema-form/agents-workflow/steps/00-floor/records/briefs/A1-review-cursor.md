# Task: independently review the repair of item A1 of schema-form step 00

Repository: /Users/Vincent/Workspace/albatrion, branch `1.0.0/step-engine` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute). You are a reviewer: read and run, but do not edit source or tests. Your only write is the review section appended to the report named below.

## Context

Item A1 of `agents-workflow/steps/00-floor/README.md` (Korean): four standing checks (`gateContextAssertions`, `gateContextCounts`, `gateContextProof`, `guardSeedAdmissionProbe`) failed after the v2 engine was applied. Another worker diagnosed and repaired it. Its report is `agents-workflow/steps/00-floor/records/A1-CAUSE.md`. Its claim: when the engine was applied, the outside research change that lets `hasCompleteExpressionReads` accept static member chains on the form context (`@.enabled`, `@["a"]`, `@?.x`) was not carried over (outside record: `agents-workflow/records/HISTORY-OUTSIDE.md` around line 1275, and `agents-workflow/steps/00-floor/records/VERIFY.md` line 23). So `@.enabled === true` produced `exhaustive: false` and the gate was refused as `gate`.

The repair restores the outside original. The uncommitted change (see `git diff` and `git status`):
- `src/core/engine/blueprint/compileBlueprintExpressions/utils/hasCompleteExpressionReads.ts` — replaced with the original from `git show 272b0226d:packages/canard/schema-form/tools/step-engine/core-m1/p5/replaced/hasCompleteExpressionReads.mts`. Two stated adaptations: `replaceAll(PATH_READ, '0')` became `replace(PATH_READ_PATTERN, '0')` for the ES2020 TypeScript lib, and the callback parameter was renamed to `read`.
- New test `src/core/engine/blueprint/compileBlueprintExpressions/__tests__/hasCompleteExpressionReads.test.ts`.
- `src/core/engine/blueprint/utils/expressions/replaceExpressionPaths.ts` must be unchanged.

## What to judge

1. Fidelity: diff the restored file against the original commit file. Any logic difference beyond the two stated adaptations is a finding.
2. Is the cause right? Confirm the four checks fail for this reason before the change and pass after it: run `zsh tools/step-engine/harness/standingChecks.sh a1rev <name>` for each of the four names, and for the "before" state read the logs in `tools/step-engine/out/a1_diag-standing/` (do not revert files).
3. Is the proof sound? It must admit only read-only expressions whose every read is extracted: no calls, assignments, increments, computed keys, ambient names, comments. Look for an expression it wrongly admits. Consider at least: `@.constructor`, `@.__proto__`, `@ .a` with whitespace, chains inside template literal braces, `@` inside strings and regular expressions, `@.a?.(x)`, `@.a[0](1)`, `@.a.b = 1`, `@.a ** 2`, `@.a ?? b`, `@?.5`, numeric separators, an authored `\u0000` or `\u0001` in the source, and a string literal that contains a quote escape followed by `@`. Run each through the function (a short `node --import tsx -e` script or a scratch test under `$TMPDIR`; add no files to the repository) and report the actual results. A gap that the original also had is still a finding, but mark it "inherited from the original" so Vincent can decide whether to fix it now or later.
4. Does the change match the repository rules: the root `CLAUDE.md` "Verification Discipline", `.claude/rules/seiri_code-comments.md`, and the package `CLAUDE.md`? Note that `CONTEXT_READ` and `PATH_READ` share one doc comment; say whether that breaks the comment rule.
5. The worker reports that `yarn workspace @canard/schema-form test --run src/core/engine/blueprint` passed 121 of 140 files and that all 19 failing files are already listed in `tools/step-engine/lists/failing-tests.tsv`. Rerun that command and check the claim file by file (list file, failing titles, and the matching list rows). Also run `yarn workspace @canard/schema-form lint` and `yarn workspace @canard/schema-form typecheck` (at most the 3 existing diagnostics). Do NOT run the full test suite, the full standing checks, or `rungates.sh`.

## Command constraints in this environment

`git`, `yarn`, `npm` are run as the only command in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc, no `; echo $?`. Use `$TMPDIR` for scratch files. Never use `sudo`. Do not commit, stash, reset or change HEAD.

## Deliverable

Append a section `## 독립 검토 (Cursor)` to `agents-workflow/steps/00-floor/records/A1-CAUSE.md` (Korean): a verdict (PASS, or FAIL with findings ranked most severe first), each finding with evidence (file:line, the input you ran and the actual output), a fix spec a worker could apply for each FAIL finding, and a part separating what you ran, what you only read, and what you did not check. Report done with `worker_done`, with the verdict and the top findings in a few lines.
