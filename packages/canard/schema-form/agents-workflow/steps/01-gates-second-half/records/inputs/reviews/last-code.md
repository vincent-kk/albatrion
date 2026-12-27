fail

Since `91e05c401` an input can commit a wrong form value without an error (finding 1). A one-condition repair removed
every case I found; with it I would answer `pass with conditions` (findings 2 and 3).
Paths are below `src/core/engine/processes/calculate/processes/settle`. "Run" means I executed it on files of
`93809dfc7`; "read" means I only read the code. "Before" is `8356cd7ce`, the parent of `91e05c401`.

## 1. A reader that leaves during an input leaves a half-way output, and the commit publishes it (run)
`commit/utils/rebuildOutputs.ts:34-35`. Regression of `91e05c401`; before it, all forms below are right.

    schema   rows:    array of { type: number, default: 4 }
             readers: array of { p: { type: number, default: 1, controls.active: '/rows === undefined' } }
    initial  { rows: [null], readers: [{}] }          the form shows rows [4]
    input    setValue({ rows: [null], readers: [] })
    model    { rows: [4] }     before: { rows: [4] }     now: { rows: [undefined] }, while /rows/0 has the value 4

Second form: `box.a` has `derived: '/on * 0 + 4'` and a row of `readers` `derived: '((/box) || {}).a + 1'`.
`setValue({ on: 2, box: { a: 9 }, readers: [] })` gives `box: { a: 9 }`, while the field `/box/a` has the value 4.

Cause:
1. The container changes while a rule reads it, so it joins `publishQueue`. The same input then ends the reader's row.
2. `publishWave` still builds the container, so `solved` holds the half-way value.
3. The child returns to its published value. Nothing reads the container now, so `markChanged` does not queue it.
4. The commit patches the twin, sees no change against the last commit (`twin === false`) and keeps `solved` as it is.
   That was safe only while the waves kept every `produced` output up to date.

The wrong value stays until the output of that container changes again (read).
Repair: line 35 becomes `if (twin || !isPublished) state.solved[id] = copyTwin(state.twin[id]!)`. `keepOutput` already
runs in that case and puts the published object back when the value is equal. The comment on line 30 should say that the
value can also be out of date.

Evidence:
- Eight handwritten forms against the Lean model: now 6 differ, before 0, with the repair 0. With the repair the
  rebuilt-form check finds nothing in them either.
- Drawn forms, this code against the same code with `isOutputRead` always true: 16 of 36,847 opened forms differ. All
  15 of one table (8,695 forms) are gone with the repair. Five more tables with this repair and that of finding 3
  (39,530 forms): 0 differ.
- With both repairs, 15 test files around commit, rows and outputs give 77 passes and 3 failures, all 3 listed in
  `failing-tests.tsv`.
Add the first form to `utils/outputs/__tests__/unreadOutputs.test.ts`. No test of the three commits lets a reader leave
between two changes of what it read.

## 2. Conditions of an ended row are still decided (run; the same before the three commits)
`wave/utils/structure/evaluateStructure.ts:16`. `retireItem` takes a row out of `rows` and `loaded`, not out of `heap`.
`DETAIL.md:73` says that an ended row leaves the lists that wait for a layout, so the document is not true for `heap`,
`selected`, `layoutQueue` and `entering`.

    schema   x: { type: number, default: 5 }
             fragment active '/on === 1': u: { type: array, prefixItems: [
               { w: { type: number, controls.active: '(/u).length > 1' } },
               { d: { type: number, controls.derived: '/x + 1' } } ] }
    initial  { u: [[], {}] }        input  merge { on: 1 }

`setValue` throws "Active expression failed", at `/u/0/w`, a row that has ended. When conditions of ended rows are
skipped, the same input throws nothing and gives the same value. Skipping them in 13,378 opened forms changed the
failures of 5 and the calls of author functions of 78 others, and nothing else. I looked at two of the 5: in one,
skipping gave one report more, and I did not trace why.

I would keep the ended numbers in one set of `SettlementWork`, filled by `retireItem`, and skip them where `heap` is
emptied. The mark `'ended'` in `staleOccurrences` cannot serve: a later write to the occurrence replaces it
(`utils/snapshot/noteStaleOccurrence.ts:17`).
No row ended twice in any of the 98,199 drawn forms, so I found no gap in what `93809dfc7` repairs.

| List | What happens to an ended row |
|---|---|
| `rows`, `loaded`, `coveredEntries`, `State.pending` | Removed by `retireItem`. |
| `overlong` | Removed, if the list still has the array kind (read). |
| `heap` | Stays and is decided: finding 2 (run). |
| `selected` | Filled from `heap`; the ended selection is stored (run). |
| `flagQueue` | Removed, but `settleFlags` met ended flags 45 times (run). `setFlagAttachment` after `selected` puts them back (read). |
| `layoutQueue`, `entering` | Stays; `isLiveAt` and `takeEntering` turn it away (run, harmless). |
| `ruleQueue`, `retries`, `handlerQueue`, `reaches`, `insertedItem` | Stays; liveness is asked first. |
| `publishQueue` | Stays; the output remains `undefined` (run, harmless). |
| `cellQueue`, `State.rebinds` | Stays; the cell is bound and read, and can queue ended readers (run, no effect on values). |
| `newlyRead` | No check, but the row or the next publication empties it; never held an ended row in the runs. |
| `arrivals` | Not removed; no install ends a row after it entered (read). None in the runs. |
| `carried`, `parked`, `heldRecords`, `writtenExtents`; `refusedDefaults`, `restless`, `restlessHandlers` | Asked by address, or read only for reports. |
| `ruleFailures`, `gateFailures`, `selectedFailures` | Not removed: a failure of an ended row is reported with its address. |
| `changed`, `flipped`, `readingCandidates`, `sourceTouched` | Consumed after the commit, by lifetime or address (read, not every consumer). |

## 3. One row more or less rebuilds everything below a list read at its end (run; new in `91e05c401`)
`utils/positions/rebindCell.ts:32-33`. The cell is taken off every place of its old way and then put on the new one. If
it is the only reader of a list that trims its end, the list has no reader in between. `requireOutputs` then queues
every container below it.
`outer` has `omitTrailingEmpty`, `/outer/1 !== undefined` is read, and row 0 holds n inner rows. Calls of `buildOutput`:

| Input | every output kept, as before (n = 64 / 256) | now | with the repair |
|---|---|---|---|
| push row 1 | 10 / 10 | 76 / 268 | 10 / 10 |
| remove row 1 | 2 / 2 | 68 / 260 | 2 / 2 |

Repair: leave the registration alone at a step where the old and the new way have the same place and both read its
output. A search of `growthScenarios.mts` showed no scenario of this shape; add one.
I found no other new walk or copy per row, cell or container. `newlyRead.splice(0)` copies only new entries.
`isOutputRead` climbs to the nearest reader for each changed leaf, so its cost is the depth, as the commit says.

## 4. Structure (read)
- One rule in six places: `produced[...] && isOutputRead(...)` stands in `markChanged` (twice), `drainOutputs`,
  `projectLayout`, `relive` and `queueOutputs`. A caller that forgets the first half is wrong only in recursive forms.
  Ask `produced` first inside `isOutputRead` and drop it at the callers (`seiri_code-smells` §1).
- `takeEach` also gives out entries added while it runs; `takeAll` did not. Nothing adds one today; say so in its comment.
- Names, placement and the split into directories follow the rules. I found no parameter or field that nothing needs.

## Question 1: other places that read `solved` of a container while settling
- Selections and conditions: registered readers. Own values (`isOwnValue`, `hasOwnReading`): `solved` of leaves only.
- Defaults do not read it. Handlers read their own projection, built from `published`.
- First layout: `projectLayout` follows containers that are read; `renewSnapshot` builds the rest for a new row. About
  87,000 renewals in 20,000 enumerated forms, many where the container leaves in the same step: no difference.
- Undoing: the journal restores `solved`, and `advanceSnapshot` copies what `renewSnapshot` noted (read).
- The commit is the one reader that is not registered: finding 1.
On the fixed commit, 1,081 drawn forms agree with the Lean model and 73 are refused as `array`. In an instrumented copy
without the repairs, 450 more agree.

## Not looked at
- `if` conditions (my generator produced none that open), recursive forms, and unions that switch kind by a handler.
- Elapsed time, `bench:growth`, the whole engine test run and the screen tests.
- The eval-gate worktree is on `9b01ffae3` with uncommitted files that equal `93809dfc7` (compared). All runs used copies
  in my scratch folder; I changed nothing in the worktree.
