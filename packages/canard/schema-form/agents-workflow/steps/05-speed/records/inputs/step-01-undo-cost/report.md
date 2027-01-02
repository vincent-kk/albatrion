# Step 01 review at `bacae4bc6`

**Block on new work proportional to the number of position reads.** Merging one unrelated key wakes every cell passing through its object. The [two-cell case](small.jsonl) went from two evaluations to zero. The [endpoint experiment](endpoint.patch) eliminates those visits. **Carry the reader-order defect to step 05** as agreed. It is visible to callbacks and predates the step. I found no new wrong settled value in these runs.

## Ran · cost

Each count sums two inputs after four warmups, at 64 / 256 rows. V8 precise coverage with the three optimization flags from `growth.mts`. Counts are entries except where labeled block. Totals count entries in package `src` only. They include older work outside settlement. Native copies are invisible to these counters.

| One edit per input | Calls at 64 / 256 | Specific work at 64 / 256 |
| --- | ---: | --- |
| Merge `tag` at `/outer/0` beside n reads of `/outer/0/inner/i/v` | 4,958 / 15,710 | `settleCell` 128 / 512, `readNext` 512 / 2,048 |
| Edit the last v with one read per row | 2,516 / 4,436 | `settleCell` 2 / 2, `readAssembledSource` 132 / 516 |
| Read `/outer/0/inner`, edit `/outer/1/inner/0/v` | 3,352 / 6,424 | `buildOutput` 4 / 4, busiest block 128 / 512, `placeChild` 140 / 524 |
| Alternate omitted empty string and absence beside n formulas reading it and `/anchor/0` | 797 / 797 | `compareAddress` 2 / 2, busiest block 128 / 512 |
| Push then pop beyond n watched indexes | 3,181 / 7,981 | `settleCell` 0 / 0, `placeChild` 132 / 516 |
| Edit one inner number, one relative position formula per row | 2,828 / 4,748 | `settleCell` 2 / 2, `readAssembledSource` 138 / 522 |
| Extra control, reject an unrelated edit twice | 266,766 / 267,534 | `dropRebuilds` callback 272 / 1,040 |

I repeated the inputs on `10f857705`. The first case had **zero** cell evaluations, 6 / 6 placements and 2,976 / 7,968 total calls. The direct edit, tail and rejection already showed the same growth in the named functions. That version refused the container, quiet and relative cases as `position-container`, `position-reader-inside` and `position-feeds-items` respectively.

**Source analysis.** `rebindCell` subscribes at every object along the way. `compareAddress` queues every cell there before `compareKeys` sees which name changed. Keep every numeric `watch`. Register a value reader at the last reached place, including a missing path's supplier, and at the holder of the final numeric step if it trims. Keep prefix reconciliation. A changed route descends through all twins, a named record edit follows the affected child, and a list edit rebinds the watched position. I found no need for the intermediate registrations in these runs. Update the independent registration expectation in `rebuiltForm/utils/resolveCell.ts` when adopting this.

**Measured repair.** On the unrelated merge, the patch alone reduced evaluations per input from 64 / 256 to **0 / 0** and gave 6 / 6 placements, 2 / 2 executions of the busiest `compareAddress` block and 3,038 / 8,030 total calls. The residual growth includes lifetime enumeration under the merge target. The boundary table on this patch gave 11,130 matches, exactly the 20 deferred differences and 507 refusals in 11,657 forms.

Two costs on newly admitted shapes remain separate. `markProduced` marks a shared template, so a whole-list read in one row rebuilds the other row's long list too. Track demand per instance for that case. A quiet edit scans every external reader just to identify cells. Keep cell readers separately from formulas at each slot to avoid that scan.

## Ran · undo

[Order and batch](undo.forms.jsonl) · [answers](undo.answers.jsonl) · [nested edits](nested.forms.jsonl) · [answers](nested.answers.jsonl) · [positions](position.forms.jsonl) · [answers](position.answers.jsonl). A separate Lean smoke test gave totals 6, 12, 10 on load, merge and overwrite. All **15 forms, 59 boundaries, eight discards** matched on the unmodified engine and with both experimental repairs. The first nested model query timed out. Repeating it in a separate file succeeded. The model sees the batch as its constituent inputs. The callback and merge probes in `small.jsonl` record engine observations separately.

A failed first load left no form. After a failed insert, reuse, reload with changed context, subtree reset, merge or overwrite, `captureForm`, snapshot identity, cell walks and values matched. All 14 follow-up outcomes and published roots matched untouched controls. In the public batch the middle removal failed, both neighboring writes survived, and the first row retained its handle. The batch reported the budget failure at its boundary. The successful writes gave flag 7 and all three d values 7.

**Order is observable.** In [small](small.jsonl), rows with v 1 and 2 compute d with `@.track((../v), (/x))`. The callback records v and returns x + 1. Removing row zero makes a self-hiding default oscillate while the first v is 2. Catch the budget error, clear the log and set x to 4. On both commits the next call order is **2, 1** instead of **1, 2**. Both d values are 5. Three readers of one position cell show the same defect on the new commit. Order changes from 10, 20, 30 to 20, 30, 10. The old commit refuses row formulas reading that position. I observed formula calls. Handler and subscriber order remain untested.

**Source analysis and repair.** `retireItem` removes a reader. The inverse in `toggleReader` appends it to the Set. `enqueueReaders` and `observeRules` preserve that order. `captureForm` compares Sets without order. [Ordered reader experiment](ordered.patch) indexes a doubly linked list by occurrence and saves the neighboring links before removal. Undo in reverse restores the neighbors before splicing the link back. Capture the iteration sequence as an array. Both callback orders recovered. Removing and restoring the first reader used one map lookup, deletion and insertion each at both sizes. Fifty sequences of edits and reverse replay per size preserved order. This adds two links per reader and a map entry.

**Injected stops.** [Cuts](cuts.patch) throw once inside functions, before commit closes. Of 1,344 stops across mount, reload, reset, reuse, insertion, removal and a point edit, 998 restored and retried cleanly. The following 346 failures require an artificial exception between primitive updates. I observed none of these three effects on a natural budget error.

- After `journalAt.push` and before the prior value was stored, 229 of 376 stops lost state. At the same point before a callback was stored, 87 of 124 stopped undo itself with a missing function. Write the payload first and publish the index last.
- After appending a child and before stamping its parent in `listRebuilds`, 19 of 57 initial appends and 11 of 37 ancestor appends left work behind. Stamp the container before appending so `dropRebuilds` can clear its list.

On a separate insertion with eight chained formulas, I threw at each of eight wave stops in turn. Every capture matched after undo and every retry produced the control result.

## Ran · tests

The untouched `settle/` behavior selection passed 546 tests in 66 files. I ran each single mutation against that path only, using the repository's split of 60 shared and six isolated files, stopping on failure. Each numbered patch is independent.

| Mutation | First detection or survival |
| --- | --- |
| [01](M01.patch) Allow the first trimmed position | `outputOptions` |
| [02](M02.patch) Drop the value where no field shows | `ownRows` |
| [03](M03.patch) Omit the array's ownership notice | `wholeObjectReaders`, list |
| [04](M04.patch) Omit the divided record's notice | `wholeObjectReaders`, object |
| [05](M05.patch) Lose the former root across different templates | 546 passed, no workload hit |
| [06](M06.patch) Deny a live unfilled field on arrival | 546 passed, 23 workload tests reached a changed decision |
| [07](M07.patch) Ignore deleted keys on replacement | `undeclaredKeyReaders` |
| [08](M08.patch) Drop the trim dependency | `outputOptions` |
| [09](M09.patch) Forget the first-layout cover on discard | `discardInput` and `discardThrownInput`, snapshot liveness |
| [10](M10.patch) Skip snapshot invalidation on replay | Same two files, snapshot values |

**No assertion failed with the two survivors combined in the four authorized workload files. Two tests timed out, so full survival is unresolved.** I ran 05 and 06 together once by path with two workers and [decision logging](hits.patch). All 36 boundaryAnswers tests, modelAnswers and the random snapshot test passed. The rebuiltForms test and the boundary snapshot test exceeded 120 seconds each. No other workload files ran. The log recorded 06 in 21 passing tests and both timed-out tests.

[Small helper checks](small.jsonl) in `small.mts` passed on the original. Load an array of two empty records with prefix field p and tail field q. For 05 pass the second row as root and the first as former occupant. At the root coordinate `findFormer` must return the first row. This pair is synthetic. I did not establish that a public input produces it. For 06 check that `isOffered` returns true for the live, unstored, unconditional field `/1/q` with an open parent.

## Replay

Use disposable copies. Apply [probe scripts](probes.patch) at the repository root. From the package run `node --import ../../../node_modules/tsx/dist/loader.mjs ../../../review/<script>`. Use `small.mts`, `order.mts`, `undo.mts natural order batch` and `growth.mts /tmp/counts.json` on the step. For `undo.mts cut` and `late.mts` add only the cuts patch. For `link-check.mts` add only the ordered patch. For decision logging apply 05, 06 and hits.patch in order and set `REVIEW_HITS` to a writable file. The patches are experimental diffs. I did not run lint, type checking, the other workload files or a full suite.
