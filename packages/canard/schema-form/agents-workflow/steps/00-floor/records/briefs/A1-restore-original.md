# Follow-up for item A1: replace the rewrite with the original outside proof

Vincent reviewed your A1 repair. The cause you found is accepted. The implementation is not: it is a rewrite, while the original outside version still exists in git history. Restore the original instead.

## The original

`git show 272b0226d:packages/canard/schema-form/tools/step-engine/core-m1/p5/replaced/hasCompleteExpressionReads.mts`

It marks `@` reads with `\u0000` and other path reads with `\u0001` through the existing two-argument `replaceExpressionPaths`, collapses the context read and its static member chain with one `CONTEXT_OR_STRING` regex, refuses sources that already contain either marker, and forbids `[<>]{2,3}=`.

## What to do

1. Replace the body of `src/core/engine/blueprint/compileBlueprintExpressions/utils/hasCompleteExpressionReads.ts` with the original, unchanged in logic. Adapt only what the new location forces: the import path of `replaceExpressionPaths`, and the repository's formatting and lint. Keep the documentation comments of the original (they satisfy `.claude/rules/seiri_code-comments.md`); do not add behavior the original does not have.
2. Revert your change to `src/core/engine/blueprint/utils/expressions/replaceExpressionPaths.ts` completely (`git diff` on that file must be empty afterwards). Restore it by editing the file back, not with `git checkout`, `git restore`, `git stash` or `git reset`.
3. Keep your new test `src/core/engine/blueprint/compileBlueprintExpressions/__tests__/hasCompleteExpressionReads.test.ts`. Run it against the original. If a case fails, do NOT change the original to make it pass and do NOT delete or weaken the case: report the case, the original's actual result, and whether the outside record (`agents-workflow/records/HISTORY-OUTSIDE.md` around line 1275, "gateContextProof.mts의 허용 5건과 거절 10건") supports your expectation or the original's. Then stop and `ask` which to keep. Only cases that the original handles may stay as they are.
4. If everything passes, rerun: `zsh tools/step-engine/harness/standingChecks.sh a1orig gateContextProof`, the same for `guardSeedAdmissionProbe`, `gateContextAssertions` and `gateContextCounts`, then `zsh tools/step-engine/harness/standingChecks.sh a1orig --without-baselines` (expect 40/40), `zsh tools/step-engine/harness/rungates.sh a1orig` (2,146 / 7,512 / 0, refusals 400 / 11 / 4), `yarn workspace @canard/schema-form typecheck` (3 existing diagnostics), `yarn workspace @canard/schema-form lint`, and `yarn workspace @canard/schema-form test --run src/core/engine/blueprint`.
5. Do not run the full test suite. Do not commit.

Same command constraints as before: `git`, `yarn`, `npm` alone in their shell call, no pipes, no `cd`, no `VAR=x` prefix, no heredoc; `$TMPDIR` for scratch.

## Deliverable

Update `agents-workflow/steps/00-floor/records/A1-CAUSE.md` (Korean): rewrite the "수리 내역" section to describe the restored original (source commit and path, what was adapted), state that `replaceExpressionPaths.ts` is unchanged, replace the "검증 결과" section with the new runs, and keep the cause sections. Report with `worker_done` in a few lines.
