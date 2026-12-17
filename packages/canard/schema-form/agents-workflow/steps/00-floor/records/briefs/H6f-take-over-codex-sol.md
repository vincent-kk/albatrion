# Task: take over and finish the outstanding-invalidations work

Repository: /Users/Vincent/Workspace/albatrion, branch `v2/step-00-baseline` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it). No other worker is running. The worker that had this task stopped in the middle because its model server had no capacity; you continue from the working tree it left. Nothing of it is committed.

## Read first, in this order

1. `agents-workflow/steps/00-floor/records/briefs/H6e-outstanding-invalidations-antigravity.md`: **this is your specification**. Its sections 1 to 5, its constraints and its deliverable apply to you unchanged.
2. `agents-workflow/steps/00-floor/records/H7-MODEL-REVIEW.md`: the review whose section 4 gives the model text to apply and whose sections 2, 3 and 5 give the cases.
3. `agents-workflow/steps/00-floor/records/H6-JUDGE.md` (untracked, the running report of this task): what was done in H6, H6b, H6c and H6d, and why.
4. `agents-workflow/steps/00-floor/records/briefs/H6-judge-to-decisions-antigravity.md` for the constraints of the whole task, and `agents-workflow/behavior/DECISIONS.md`, section "실패, 진단과 예산".

## The state you inherit

- `src/core/engine/assets/MODEL.md` is **partly edited**. The previous worker had begun section 1 of the specification: the `Solve(S, M, P, I)` notation at the top and some further sentences are in, and a multi-part edit failed twice before it stopped, so other sentences are not. Start by comparing the file with `HEAD` (`git diff` on that file alone) and with section 4 of the review, and make a table of every proposed sentence: applied, not applied, applied differently. Treat what is there as a draft: a sentence that differs from the review's wording is kept only with a stated reason. The three sentences of the earlier part D (about loops, near lines 222 and 224) are also uncommitted and stay under the rule the specification gives for them.
- The reference interpreter under `src/core/engine/__tests__/step-reference/` holds three uncommitted repairs: `compileSchema.ts` (a parent's common condition is not duplicated onto children), `solve.ts` and `project.ts` (an appearing derived loop member does not start from its kept value), and `settleInput.ts`, `types.ts`, `copyState.ts`, `fixtures/stateReplay.setup.ts` (`State.pendingWhole`, a set of path strings). The first two are reviewed and stay as they are. The third is the one the specification replaces with the set of instances the model text defines.
- The tests `detachedSubtreeReset.test.ts` and `layoutLoopReach.test.ts` hold the uncommitted cases of those repairs; they pass in the inherited state.
- The last full verification of the inherited interpreter state (before the model edits) is recorded in H6-JUDGE.md, section H6c: `check-failing-set` over the five projects exit 0 with 3,500 identities, `yarn test:engine` exit 0, standing checks 40 of 40, scene judge without difference.

## What to do

Carry out sections 1 to 5 of the specification completely: the model first, then the interpreter to the text, then the tests (each written first and shown failing where the behavior changes), the open items reported and not changed, then the verification one command at a time.

Two reminders that the specification already contains and that matter most:

- The reference interpreter is a judge. It is written from the model's text and imports no engine code. An expected value in a test comes from a sentence of the model or of a decision that you name in the report; a value you cannot derive is reported, not asserted.
- If applying a proposed sentence contradicts another sentence of the model, or a test can be made to pass only by narrowing a rule or special-casing a scene, stop on that part, report both sides, and continue with what does not depend on it.

## Constraints

- You may change `MODEL.md` and the interpreter and its tests under `src/core/engine/__tests__/step-reference/`. Nothing else: no engine or other product source, no other test or expectation, no list.
- Do NOT commit, push, stash or reset. The coordinator commits after an independent review of the model text.
- `git`, `yarn`, `npm` are run as the only command in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc. Heavy commands one at a time. Storybook runs outside the sandbox.

## Deliverable

Append "H6e. Outstanding invalidations" to `agents-workflow/steps/00-floor/records/H6-JUDGE.md` as the specification describes (in Korean; headings, commands, paths, identifiers and model sentences stay in English), beginning with the table of what you found already applied in `MODEL.md`. Report done with `worker_done`, summarizing in a few lines: the exit codes of `check-failing-set` and `yarn test:engine`, the number of model sentences changed, and anything you stopped on.
