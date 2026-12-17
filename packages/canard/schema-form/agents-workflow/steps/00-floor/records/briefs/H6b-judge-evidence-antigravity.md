# Follow-up: show that the two interpreter repairs hold by rule

Same task, branch and constraints as `H6-judge-to-decisions-antigravity.md`. Part A is committed (`d3d944570`). Parts B, C and D are reviewed and not committed yet: the reference interpreter is the judge of every later step, so each repair needs evidence that it follows the decision as a rule, not the one scene that was written. Nothing here asks for a different result; it asks for the runs that would show a problem if there is one.

## B. The reset of a suspended root

Your repair is one line in `compileSchema.ts` (`childKnown` now always carries the conditions common to every shape), and your account of the old result is about which sweep happened to be the last complete one. That leaves two questions.

1. **Why the old condition was there.** `declarations.some((entry) => entry.reference)` entered in `5052a8779`. Read that commit and say what the distinction protected. Then state why duplicating a parent's common condition onto children without a reference was wrong by `MODEL.md`, or, if the model allows both readings, say so.
2. **Does the decision hold when the scene varies?** The decision does not depend on sibling count, declaration order or what was loaded. Run these variants of the scene through the repaired interpreter and report, for each, what the root publishes during the failure, after recovery, and for the ordinarily inactive root:
   - `memo` declared before `price`;
   - no `memo` at all (the root has only `price`);
   - two more unrelated siblings, one with a default;
   - `price` loaded with a value (for example 5) before the failing context;
   - the root's condition placed on an object one level down (`/box` with the same condition reading `./price`), reset at `/box`: the decision speaks of a root, so report what the interpreter gives for the nested case without changing anything for it;
   - the same scene with the reset issued one operation later (an unrelated write to `memo` between the failing context and the reset).
   If the published root differs between variants of the first four kinds, the repair depends on the order of sweeps and not on the rule: report the variant and both values, and stop on part B.
3. Keep the variants that state the decision (the first four) as cases of the same test, table-driven beside the one you wrote.

## C. The start value of a re-entering loop member

`shouldOmitHeld` has three conditions and `project` adds four more (`isLive`, no computed result, no inherited value, a `derived` facet). For each of the seven: name the sentence of `MODEL.md` or of the decision that requires it, and show the run that needs it, by removing that one condition in a scratch copy and naming the existing test or scene that then fails with both values. A condition whose removal fails nothing is reported as such; do not remove or keep it on your own judgment.

Two scenes to add to the report (run them; add them as cases only if they state the decision):

- the member re-enters during a **load** that carries a value at the member's own path (the caller's value in that operation is the loaded one);
- an appearing derived member that is **not** in a loop and has a kept value, read by a later declaration: show that the reader sees the computed value and that the result equals the result before your change.

## D. The model sentences

No change requested. If the answers to B or C change what a sentence should say, report the sentence and the proposed wording; do not edit `MODEL.md` again without that report.

## After B and C

If you added cases or changed code: `yarn test:engine`, the whole `step-reference` directory with full isolation, `standingChecks.sh h6b --without-baselines`, `rungates.sh h6b`, `yarn lint`, `yarn typecheck`, one at a time. The full run of the five projects is needed only if interpreter code changed after your H6 run.

## Deliverable

Append a section "H6b. Evidence by rule" to `agents-workflow/steps/00-floor/records/H6-JUDGE.md`: the reading of `5052a8779`, the table of variants with the three observations each, the table of seven conditions with the sentence and the failing run for each, the two scenes of part C, and what you ran, only read, and did not check. Report done with `worker_done` in a few lines. Do NOT commit, push, stash or reset.
