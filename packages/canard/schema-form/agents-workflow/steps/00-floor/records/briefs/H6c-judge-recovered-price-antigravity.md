# Follow-up: the derived field is missing after the reset and recovery

Same task, branch and constraints as `H6-judge-to-decisions-antigravity.md` and `H6b-judge-evidence-antigravity.md`. Nothing of parts B, C or D is committed yet.

## The finding (a run by the coordinator on the current working tree)

The scene of part B, through `step` of the repaired interpreter, with `price: { derived: '@.fail ? 1 : 2' }`:

| Operation | error | root output | root live | price live | price value | price output |
| --- | --- | --- | --- | --- | --- | --- |
| load `{ memo: 'original' }`, open | — | `{ memo: 'original', price: 2 }` | true | true | 2 | 2 |
| write `/memo = 'edited'` | — | `{ memo: 'edited', price: 2 }` | true | true | 2 | 2 |
| context `fail: true` | solve | absent | false | false | 2 | absent |
| reset root | solve | absent | false | false | 2 | absent |
| context `fail: false` (recovery) | — | `{ memo: 'original' }` | true | **true** | **absent** | **absent** |
| write `/memo = 'later'` after recovery | — | `{ memo: 'later' }` | true | **true** | **absent** | **absent** |
| recovery without the reset (from the failed state) | — | `{ memo: 'edited', price: 2 }` | true | true | 2 | 2 |

After the reset and the recovery, `price` is live, its formula returns 2 with `fail: false`, and it publishes nothing, in that operation and in the next. The first load of the same data publishes `price: 2`, and so does recovery without the reset. A reset loads the original data of its range, and a load fills an empty position with the computed value, so the expected reading after recovery is `{ memo: 'original', price: 2 }`.

The table cases added in H6b pin the observed value (`recoveredOutput: { memo: 'original' }`, and `{}` for the price-only variant). Those expectations were taken from the run, not from the model.

## What to do

1. Reproduce the table above. Then find which state produces the missing value: run the same scene on (a) the interpreter at `HEAD` without your changes, (b) with only the `compileSchema.ts` change, (c) with only the `solve.ts`/`project.ts` change, in a scratch copy. Report the recovery row for each.
2. State what the model requires for `price` after recovery, with the sentences of `MODEL.md` (load fills an empty position with the computed value; a live derived field whose expression returns a value; what a reset loads). If you conclude that the absent value is what the model requires, show the sentences and stop there: do not change the expectation on your own reading; report.
3. If it is a defect: write the failing assertion first (the recovery reading of the root in the decision's scene and in the first three variants, with `price: 2`), show it failing, repair at the cause by a rule stated once, show it passing. If the cause is one of your changes, the repair may replace that change; if it was there before your changes, repair it as its own cause and say so.
4. Correct every expectation in the table cases that was pinned from the run. For each expected value in those cases, say in the report which sentence of the model or of the decision gives it. A value you cannot derive is listed as not derived, not asserted.
5. Run the seven-condition check of H6b again if `solve.ts` or `project.ts` changed, and then, one at a time: the two test files, the whole `step-reference` directory with full isolation in the projects that run it, `yarn test:engine`, the full run of the five projects compared by `check-failing-set` (interpreter code changed), `standingChecks.sh h6c --without-baselines`, `rungates.sh h6c`, `yarn lint`, `yarn typecheck`.

A comparison test that turns red because the engine differs from the corrected interpreter on a form the engine serves is a finding about the engine: describe it, leave it red, do not list it, do not change the engine.

## Deliverable

Append a section "H6c. The derived field after recovery" to `agents-workflow/steps/00-floor/records/H6-JUDGE.md`: the three-state table of item 1, the model's requirement, the cause with file and line, the failing and passing runs, the derivation of each expected value in the table cases, the results of item 5, and what you ran, only read, and did not check. Report done with `worker_done` in a few lines. Do NOT commit, push, stash or reset.
