blocked — 3,704 served, 3,704 right, 0 wrong against Lean. Two output identity defects exceed 1 in 200.

## Decision

Both identity defects reproduce at `fd0abd8b4` and `25c9bd777`. Neither is a value regression. The frequency rule blocks each in its own random family. I found no new growth against the start, crash, endless settlement or failed undo on the reviewed engine. Two constant-touch operations still scale with untouched rows.

### 1. A trimmed child and its parent publish different objects

**First input of `trim-min`**, in [the answers](all.answers.jsonl). Declare `rows` as a number array with `omitTrailingEmpty: true` and `omitEmpty: false`. Load `{"rows":[]}` and push `null`. The model and engine both give `{"rows":[]}`. The local array gains a place. Its output should stay the same empty array as before and the same one held by the parent. The parent keeps its output, but the child's `outputValue` equals neither object by reference. Both comparisons are false at both commits.

In `settle/utils/lifetimes/readFieldOutput.ts`, a named field derives its output from its local publication through `readView`. The memo in `foundations/utils/projection/omitTrailingEmptyArray.ts` is keyed by that local array. When the local array changes, it returns a fresh slice even if the visible prefix is equal. The parent can keep the earlier prefix by content. This breaks both identity promises of `Reading` in `calculate/structures/contract/types/calculator.ts`.

The same loss of output identity occurs on removal at input 2 in **48 of 320** served `moveWrite` forms and in **18 of 320** served `shorten` forms. The separate public-node replay confirms the parent mismatch in `moveWrite/5`. The start also fails the minimal form and that example. Its other forms can follow different value paths.

### 2. A field that leaves and returns in one input loses its output reference

**First input of `return`**. Declare numbers `on` and `mode`, with `mode` derived from `/on`. Declare a number array `rows` active when `/mode !== 1`. Load `{"on":0,"mode":0,"rows":[9]}` and merge `{"on":2,"mode":1}`. The model and engine both finish at `{"on":2,"mode":2,"rows":[9]}`. The field keeps its lifetime. Its previous and next outputs should be the same array. Both engines return a new `[9]`. All **240 of 240** served `returnList` forms fail at this merge at both commits, including forms whose title and required mark change.

In `settle/wave/utils/structure/relive.ts` lines 66–68, leaving clears the solved value of a container without a `produced` mark. When the formula restores the field, `settle/commit/utils/rebuildOutputs.ts` lines 37–41 restores the old equal published reference only for a marked container. The new candidate in `collectGateLifetimes` lets the declaration be read again but does not recover the object.

[Current public replay](current.extra.identity.log) and [start replay](start.extra.identity.log) show both minimal forms. For the randomized cases, [all.rebuild.json](all.rebuild.json) gives each occurrence by name, input, path and output. The earlier value is identical by deep equality and recursive key order. [identity-cases.jsonl](identity-cases.jsonl) gives the first such input per affected form with both outputs. Lean supplies values. Reference identity comes from the engine contract.

## Runs

I copied the package before reading it and checked 3,106 tracked engine files against the blobs of `25c9bd777`. I read the nine requested changes with `git show`. The second engine came from `fd0abd8b4`. The linked dependencies came from the workspace. No source or model change was made in either checkout.

[Forms](all.forms.jsonl) and [answers](all.answers.jsonl) contain 4,664 distinct ordered records. The generators draw the inputs and variants deterministically. I ran `node tools/model-scenes/answers.mjs --file` per batch, then the requested `compare.mts` with the workspace tsx loader, including one comparison over the concatenation. Load is input 0. The model checks 17,772 readings including loads and discarded inputs in served forms. I used no object-field set.

| Group | Served | Right | Refused |
|---|---:|---:|---:|
| Tuple moves, nested loss, first merge from {}, trimming, shared gated references and gated injections | 1,280 | 1,280 | 960 |
| Shared references, shortening writes, trimming, moving handlers, gate flips, held scalar places | 1,920 | 1,920 | 0 |
| Type and lifetime probes | 15 | 15 | 0 |
| Returning arrays, empty defaults, minimal cases and undo | 485 | 485 | 0 |
| Further discarded inputs | 4 | 4 | 0 |

The [reviewed comparison](reviewed.json) refuses 320 `ref` and 640 `controls.inject` forms. These cover the combined conditional and reference or injection declarations. I could check the model but not engine behavior past refusal for these forms. The served sets separately exercise shared declarations across tuple ends, a handler writing to a shortened list and beyond a moved list's end, and formulas in conditional lists that lose their value. The 320 `first` cases mount with `{}` before the first write. Frequencies describe these generated families only.

The [baseline comparison](baseline.json) uses the same judge and model-answer helpers with the older engine because its original judge treats expected discarded inputs as errors. It serves 1,576, matches 1,145 and differs on 431. Every form it serves matches today. The other 2,128 served today were refused at the start.

### Undo and reports

Fourteen served forms have a model-discarded input in the middle followed by a successful input. They include a tuple insertion, an insertion with a shared handler, losing an outer list, shortening by injection, changing type and replacing several root keys. Every comparison checks the repeated reading and the later one. Forced stops extend that coverage to individual calls.

I ran Vitest with `--maxWorkers 2` on the copies using the repository's engine observer and fixtures. `stopRecordedInputs` stopped 17,903 calls in [36 forms](current.stops.json) and 8,117 in [a second overlapping selection](targeted.stops.json). Both runs found zero differences after rollback and successful replay. The files list exact call counts, including `takeRow`, `carryFields`, `alignRows`, `trimItems`, `findLostList`, `hasPosition` and `finishAtList`. The fixture wraps exported calculation calls and stops through `settleBaseline`, or through the end of the first load. Internal helpers, preparation before an input and closed operations are outside this check.

Across 17,772 engine operations, `rebuildAnswerForm` found zero differences in the current engine, including `source`, `inactiveValues`, active declarations and values. This rebuild uses the engine's own full builders and cannot detect an error common to both paths. A parallel check retained the prior output per lifetime. Of 8,343 equal non-null object or array output pairs, 545 changed identity in 308 forms, as described above. The extra engine-only `probe/declarations` uses equality between two paths, which this model driver cannot bind. Its rebuilt reading agreed too. It is outside the Lean totals.

## Call counts

I used the exact `count` function from `tools/benchmarks/call-counts/growth.mts` with [these scenarios](scenarios.mts). Each cell sums the busiest block per function across two alternating inputs after four warm-ups. [Current counters](current.cost.jsonl) and [start counters](start.cost.jsonl) list each function growing by at least 96 counts. Native array copies inside JavaScript built-ins are invisible.

| Two inputs | Start 64 | Start 256 | Reviewed 64 | Reviewed 256 |
|---|---:|---:|---:|---:|
| Change a middle row's number | 3,522 | 7,554 | 3,664 | 7,696 |
| Same with trimming enabled | 3,584 | 7,616 | 3,726 | 7,758 |
| Insert before the last row and remove, moving one row | 5,764 | 14,212 | 6,164 | 14,612 |
| Move one row across a tuple end beside n unchanged rows | 4,153 | 4,153 | 5,060 | 5,060 |
| Hide and show a one-row list beside n unchanged rows | 2,804 | 2,804 | 3,201 | 3,201 |
| Hide and show all n rows and one fixed sibling | 81,823 | 316,726 | 94,089 | 364,320 |

The untouched-row goal fails in the first three rows at both revisions. The slopes and growing function names agree across revisions. Editing one row adds 21 counts per additional row across the two inputs. `readAssembledSource` still visits the whole changed array (134 to 518), and equality checks scan the prefix. Moving one row adds 44 per additional row. The list changes length, so `needsFullBuild` requests a full output, and `readLiveChildren` and child publication also walk the list. These are pre-existing costs. Hiding the entire list changes every row, so its larger linear cost is separate from growth with unrelated rows.

## Which rows a walk needs

I traced the production reads of `items` in the calculation, including aliases of the list, through their callers. V means positions in the value, limited by `members`. R means allocated rows, including a row the current layout chose past the value. Some R rows have no live field. B means a boundary at which both lengths agree, before a layout or after settlement. These are readings of code. The rebuild run checks equality again after inputs.

| Walk or access | Needs | What the code does |
|---|---|---|
| `touchChildren`, `relive`, `isLiveAt` | R | All rows get the layout decision. Slot identity and snapshot reach exclude detached or unreached positions. |
| `alignRows`, `trimItems` | R | Keep the larger of value and reach while shown, just the value on leaving. Schedule the excess for a new decision in `completeWave`. |
| `queueUnreached` | V plus a separate decision for R | Requeue the changed interval within members. The list itself goes back on the queue for the excess. |
| `compareRows` | R | Visit the addresses under a changed list when a list shows or a position is watched. The value of a position is separately bounded in `walkCell`. Hidden unobserved lists wait. |
| `updateSelectedOutput`, `markProjectionInterval`, `markProjectedRules` | R | Candidate readings and handlers may need to see disappearance. The interval comes from old and new trimmed outputs, recursion includes every live rule. |
| `isAttached`, `notifyItems`, `readWatchedItems`, `copyItems` | R | Check instance identity or preserve the full list for binding and undo. A notification does not itself supply the value. |
| `retireItem`, `retireUnionItems` | R | Retire every allocated descendant and its registrations. |
| `installArray`, `installInitialItems` | R for clearing, V for adding | After trimming, each retained row is installed, with undefined beyond the supplied length. `appendItems` adds rows only through the new value. Entry installs use `storeHidden`. |
| `holdOwnRows` | R candidates | Check that the position still holds the same occurrence. `holdRow` with neither value nor original creates no owned payload. |
| `followInjectionPath` | Declaration, including future positions | Follows the instance when available and the template otherwise. `reachTarget` checks `hasPosition` against both members and written extent before descending. `finishAtList` can create an empty list. |
| `findLostList`, `protectList`, `isRetainedPosition` | V | Stop a formula at the outermost missing place, protect only real members and withhold defaults past the value. |
| `buildOutput`, `collectSource`, `readKeptValue`, `readAssembledSource`, `readUndeclaredRows`, `isOwnList`, `readBlock` | V | Size or slice by members, test extent, or reject a detached position. |
| `shiftTemplates`, `placePortion`, `takePortion`, `carryMemberOriginals` | V at B | Input-only moves precede layout. Placement walks a newly created instance of the moved value. Taking a portion and matching reset originals explicitly bound the walk by members. |
| `carryFields` | R at B | Transfer observations for live fields with matching destination instances before retiring the old template. |
| `insertItem`, `removeItem`, `insertVerbItem`, `removeVerbItems`, `updateVerbItem`, `renumberItems`, `recordArrivals`, `settleShiftedItems`, `readAddress` | V at B | The verb starts from settled positions, scans the affected suffix and records the position before a move. |
| `restartFields`, `revealScope`, `hasSameRows`, `collectAddress` | R at B | Whole input, load and first-layout walks run before the step can add excess rows. |
| `alignLoadedOriginals`, `listTrimmedItems`, `isReshaping`, `readChildren` (via `listSubtree`, `admitSubtree`, `readLiveChildren` and `readInactiveWork`) | V at B | First-operation alignment, commit, lifetime enumeration and report assembly operate on settled rows. |
| `readOccurrenceBinding` | R | Resolves a recursive binding anchor. Conditional recursive graphs are refused. |

The equality in `settle/DETAIL.md` and the description of `members` in `occurrenceTable.ts` need a phase qualifier. During settlement, `probe/lost` shows a list whose prior visible value had one row. Its formula can act while the value has zero positions. The current `wave/DETAIL.md` describes this exception. The start revision ended the row at once.
