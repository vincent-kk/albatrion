> 대상은 `b10eda699`입니다. 지적 1은 `ea2f06ab2`와 `f7affea80`, 2는 `ea2f06ab2`, 3은 `63111812b`, 4와 5는 `cfee0c5c5`, 6은 `238dfd59a`, 7은 `2af78d8d7`, 8은 `5cd2d4aaa`, 9는 `6034503ce`, 10은 `4467de0f1`에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Moved rows still carry facts of another field at `b10eda699`

The engine gives wrong form values in two more places than the first reviewer listed, and wrong `defaultValue`, issues or events in five forms that had not been run. Every fault has the pattern of the task: a fact is kept by a number or by an address and read for another field. Planner's causes hold, with one correction. Two verdicts "equal to the model" in `planner-runs.md` are wrong, because the model gave no answer for the step that mattered.

Paths are below `packages/canard/schema-form/src/core/engine/processes/calculate/processes/`, unless stated otherwise. `F` is `{type: "number"}` in `$defs`. "Cause confirmed" means that a throwaway change in my own copy made the form right; no product code was changed.

## 1. The first reviewer's 33 forms and planner's verdicts

I ran all 33 on `b10eda699`. The model (`5d3326c10`) refuses `resetSubtree`, `setExternalErrors`, `clearExternalErrors` and `validate` as steps and leaves them out of its answer. A form that ends with one of them has not been judged.

| Form | Planner | What I find |
| --- | --- | --- |
| reopen-default-was-on, reopen-handler-was-on | wrong | Right verdict, cause to be corrected, see finding 1. The slot is not shared with the row that left: the new row has new numbers. `showFirstLayout` writes into the snapshot, at the new number, that x shows, because x showed in the row that stood there |
| empty-region-recursive | wrong, not traced | Traced, finding 2. Cause confirmed |
| retry-switch-failed | wrong | Agreed, finding 4. Cause confirmed |
| trim-handler-moved | wrong by its control | Agreed by reading, `settle/wave/utils/observe/observeHandlers/observeEnd.ts:25-29`: `before` counts places before the removal, the list is the one after it |
| reset-alternative-number-first | equal | **WRONG verdict.** The engine loses the value, 7 is due, finding 3 |
| reset-undeclared-tail | equal | **WRONG verdict.** The same, finding 3 |
| retry-reset | equal | **WRONG verdict.** The value is right, but the reset reports a failure that a fresh form does not, finding 4 |
| retry-row-reuse, retry-row-fresh | no judge | They judge each other: the values agree, only the reused row reports a failure. Finding 4 |
| retry-after-move | no judge | A fault, finding 5 |
| detached-reset-number-first / -array-first | equal | Values equal, but the kept node tells `defaultValue` 1 instead of 7 in the first. Finding 6 |
| error-reoccupied-position / -clear | equal | Not judged by the model. They differ from each other, finding 10 |
| detached-group-insert, detached-group-moved | not run | Faults, finding 7 |
| validation-retired-child, validation-surviving-child | not run | Faults, finding 8 |
| watch-delivery-split | not run | A fault, finding 9. The joined control is right |
| shared-relative, watch-change, alias-arguments, watch-argument | not in the table | Still 23, 4, 6 and 4 on `b10eda699`, where 4, 23, 23 and 23 are due. None is repaired |
| reopen-*-was-off, sibling-inject-*, empty-region-expanded, retry-switch-fresh, reset-alternative-array-first | equal or right | Agreed |

## 2. Findings

### 1. A moved row keeps the observation of a field that never showed, into the next input (new, wrong value)

```js
{type: "object", $defs: {F}, properties: {out: {type: "number"}, rows: {type: "array",
  prefixItems: [{type: "object", properties: {s: {type: "number"},
    x: {$ref: "#/$defs/F", controls: {active: "../s === 1"}}}}],
  items: {type: "object", properties: {x: {$ref: "#/$defs/F"}}}}}}
// the handler of F writes /out: add 1. Load {rows: [{s: 1, x: 2}, {x: 3}]}
// remove(0); out = 23; /rows/0/s = 1
```

| Form (`carried.jsonl`) | Model | Engine | With s = 0 in the first row |
| --- | --- | --- | --- |
| late-handler | out 4 | out 23 | 4, right |
| late-formula: F is `/a + 1`, a = 1, x of row 1 deleted before the removal | x = 2 | no value | 2, right |
| late-handler-insert: the row moves into the tail | out 4 | out 23 | right |
| late-handler-fragment: a fragment offers x | out 4 | out 23 | right |
| same-input-formula: s has the default 1 | x = 2 | no value | right |
| inner-list: x in a list inside the row, s has the default 1 | x = 7 | no value | right |

Rule: a hidden field keeps no observation, and one that appears is new to its rules (`settle/wave/DETAIL.md`, "관측"). `settle/utils/install/shiftTemplates/carryFields.ts:28-34` puts the slot in `carried` and copies `key` and `injectKey`. `settle/wave/utils/entry/dropHiddenCarried.ts:14` ends that only for a field the first layout did not show, and the first layout shows what the former row showed. `settle/wave/utils/structure/settleFlips.ts:34` forgets only fields that leave, and this one never showed in the new row. `carried` ends with the input, the two columns do not. So treating the field as new inside the same input repairs the reopen forms and leaves this one.

Cause confirmed: when a carried named field is dropped as soon as its container has had its step and it does not show, after every layout step, all these forms and both reopen forms equal the model. The sentence in `settle/wave/DETAIL.md:145` ("첫 배치와 첫 단계에서 모두 꺼진 필드") states the faulty condition and has to change with the code.

### 2. A recursive property without a value loses its fields when its row moves (wrong value)

`empty-region-recursive`, and by insertion `region-insert`: `next` gets x = 7, the model gives nothing. `region-handler`: the handler below `next` runs again and `out` loses 23.

`settle/utils/instances/installInitial/installInitialContents.ts:40` opens the property in the new row only for a record. `carryFields.ts:43-44` then finds no names in it and carries nothing. The property opens in the layout step and its fields count as new. Cause confirmed: opening it in the new row where the old one was open makes the three forms right.

### 3. A moved row loses the originals of the rows inside it (wrong value after a reset)

| Form | Reset of the inner row gives | Due |
| --- | --- | --- |
| reset-alternative-number-first | no value | 7, as in the array-first form |
| reset-undeclared-tail | no value | 7. The reset of its parent gives 7 (`original-parent-after-move`), and so does a list without `prefixItems` (`original-plain-control`) |
| original-type-differs: x is a number at the first place and a list behind it | no value | 7 |

Rule: `calculate/DETAIL.md`, reset-originals: a row takes its original along, and it stays when the type changes. `settle/utils/install/shiftTemplates/carryMemberOriginals.ts:27` takes the first type of an address, whichever shows, and line 17 ends there when the types differ. A place that declares nothing, or another type, has no inner row to hold the original, and `unplaced` keeps the source alone (`settle/utils/install/placePortion.ts:54,72`). The first half is confirmed. The second half I only read.

### 4. A rule that threw is run again for another formula or another row (one wrong value, three false reports)

`pending` and `retries` hold the number of a field, and `settle/wave/utils/observe/observeFormula.ts:55` lets a retry pass the rule "a field with a value only remembers".

| Form | Engine | Due |
| --- | --- | --- |
| retry-switch-failed | f = "next" | "mine", by the model |
| retry-reset, retry-overwrite-value | EXPRESSION_THREW at the reset | none, as a fresh form with the same data (`retry-fresh-value`) |
| retry-row-reuse | EXPRESSION_THREW | none, as retry-row-fresh |
| retry-return: the field throws, leaves in the same input and returns with its value | EXPRESSION_THREW | none, as `retry-return-control` |

Only `retireItem.ts:51` takes a number off. Cause confirmed: taking it off also in `restartField.ts:17`, where the observation is forgotten in `observeFormula.ts:39`, and when a field leaves makes all of them right.

### 5. A rule that threw is no longer reported once its row crosses the tuple (lost report)

`retry-move tuple` against `retry-move plain`: after the removal and after an unrelated input the plain list reports EXPRESSION_THREW at `/rows/0/f`, the tuple nothing. Rule: `calculate/DETAIL.md`, declaration-failures: a declaration that keeps throwing is reported by every operation. `carryFields` carries the observation, `retireItem.ts:51` drops the retry, and nobody hands it on.

### 6. A reset tells a wrong original for a row that ends (`defaultValue`)

`detached-reset-number-first`: the kept node of x tells 1, not 7. In the other order it is 7. `settle/operate/utils/inputs/resetSubtree.ts:29-30` installs every type of the address, and `installInitialTwinRoots.ts:28` has installed the others already. The second pass writes `previousOriginals` again (`installInitialItems.ts:47`), by then with the new original. Read; the run shows the result.

### 7. A virtual group of a removed row reads the original at its old address (`defaultValue`)

`detached-group-insert`: `[7]` becomes `[undefined]`. `detached-group-moved`: `[7]` becomes `[1]`, which belongs to the row that stood there at the load. The sibling x keeps 7 in both. The parent is unbound before the group is read (`reflect/utils/outcome/steps/retireDepartures.ts:19`), so `reflect/utils/readings/readMountedLoadOriginal.ts:22` falls back to the address. Read; the run shows the result.

### 8. Validator issues change hands when a row moves and a field in it leaves

Manual validation, then `insert(0, …)`.

| Form | `globalErrors` after the insertion | Due |
| --- | --- | --- |
| validation-retired-child | minimum at `/rows/1/x`, a field that is gone | none |
| validation-surviving-child | none, and none on the live x with -1 | minimum at `/rows/2/x`, which the next validation gives |

`reflect/utils/outcome/constants/outcomeSteps.ts:34-35` moves the ended record before the issues. `reflect/utils/outcome/steps/relocateHeldIssues.ts:38` then reads its new address as the previous one, which is the previous address of the next row's x. It overwrites the entry of line 33. Read; both results follow from it.

### 9. A field whose second declaration states `watch` gets no event

`watch-delivery-split`: `watchValues` reads `[2]`, but no event comes. With one type for both declarations the event comes. `reflect/utils/delivery/queuePublishedChanges.ts:98` asks the declarations of the node's own type group, while the watch that applies belongs to the other group.

### 10. To be decided: clearing the errors of a new row takes the issue of another field

`error-reoccupied-position`: the error of row 7 keeps the path `/rows/0` after the row moved. `setExternalErrors([])` on the new row at `/rows/0` removes it from `globalErrors`, while the moved node still shows it. `clearExternalErrors()` on the same node leaves it. `../dispatch/utils/entry/utils/rebuildRootExternalErrors.ts:55` decides by the path. The two calls should agree; which is right is a policy.

## 3. The tables of the state

"Safe" is a reading unless a finding or a form is named.

**Kept from one input to the next**

| Table | Key | Emptied by | Can the next owner meet the old entry? |
| --- | --- | --- | --- |
| All columns of `OccurrenceTable` | number or slot | `initializeOccurrences` when a number is used again, `releaseEnded` for values, `rollback` | No for a number that is used again; `two-lists` ran right. A row that starts over keeps its number, see the next lines |
| `key`, `injectKey` | slot | `forgetObservation` (leaves, starts over), `forgetFormula`, `forgetHandler`, `dropHiddenCarried` | **Yes, finding 1.** The copy in `carryFields` reaches fields that never show |
| `original` | number of a row | `createItem`, `installInitialItems`, `carryMemberOriginals` | Not met by another; **lost, finding 3** |
| `unplaced` | slot | `clearUnplaced` in `installInitial` | No. It holds no originals, finding 3 |
| `ownRows` | slot | `releaseKey`, `holdRow`, `placePortion` | No |
| `pos` | slot | `renumberItems`, `shiftTemplates` | No |
| `items`, `members` | number of a list | `trimItems`, `retireItem`, `releaseEnded` | No |
| `extReaders`, `cellReaders`, `watch`, `chain` | number or slot | `toggleReader`, `flushRebinds` | No; the cells leave in the input that ends the row, before the number is free |
| `heldAt` | slot, holds the operation | `settleFlips`; another operation makes it void | No |
| `markedAt`, `listedAt`, `builtAt`, `baseFlipAt`, `sourceAt`, `queuedAt`, `containersAt`, `savedAt` | number, hold a counter | the counter goes on | No |
| `twin`, `twinEnd`, `solvedTwin` | number | `initializeOccurrences`, `discardInput`, `releaseEnded` | No |
| `pending` | number of a rule | `keepPending`, `retryPending`, `retireItem`, `discardInput` | **Yes, finding 4**: a field that starts over, turns or returns. **Lost at a move, finding 5** |
| `freeRanges` | template | `instantiate`, `freeRetired` | Meant to be; two places that share a template share the numbers |
| `installedRanks` | instance map | none, a `WeakMap`; the ways are compared before use | No |
| `publishedCopies`, `solvedCopies`, `ownRecords` | object | none, weak | No |
| `refOf`, `refGen` | number, with its generation | `endLifetime`, `admitLifetime` | No |
| `idOf`, `readings`, `sourcePairs`, `assembled`, `staleSources`, `interactions`, `inactive.owners` | lifetime, never used again | `endLifetime`, `departed` | No |
| `inactive.entriesByPath` | **address** | replaced at each boundary | It can be met, but an entry is used only for an equal value |
| Validator issues, `misfitPaths` | **address** | `relocateHeldIssues`, `relocateLifetimes` | **Yes, finding 8** for issues. Marks are cleared before they are set |
| External errors | node, with a path inside | `rebuildRootExternalErrors` | **Yes, finding 10** |
| `loadSnapshot`, the root's original | **address** | the next load | **Yes, finding 7** |

**Kept for one input or one step** (`closeInput` replaces all of them)

| Table | Key | Emptied by | Can the next owner meet the old entry? |
| --- | --- | --- | --- |
| `carried` | slot | `settleFlips`, `dropHiddenCarried` | **Yes, finding 1**: the same field, hidden in between |
| `retries` | number | `observeFormula` | **Yes, finding 4** |
| `ends` | list, holds a **position** | the input | **Yes, trim-handler-moved**: another row has the position |
| `previousOriginals.items` | number of a row | the input | **Overwritten, finding 6** |
| `parked` | slot | `grantField`, `completeWave` after each step | No |
| `heldRecords` | slot | the input | An old record can stay, but `readHeldRecord` asks `heldAt` first |
| `arrivals` | row, holds the row that stood there | `listFirstLayout`; `move` in `shiftTemplates` | No. It brings the layout of the other row on purpose, which finding 1 takes for the field's own |
| `coveredEntries` | number | after the first step; `discardInput` | No |
| `cut`, `cutByList`, `severed` | number | `settleCuts` after each step | No |
| `entering`, `loaded`, `rows`, `deep`, queues, `selected`, `newlyRead` | number | each `takeEach`, which passes over ended rows | No |
| `overlong`, `reaches` | list | `trimItems`, `retireItem`; `completeWave` | No |
| `refusedDefaults`, `ruleFailures`, `selectedFailures`, `gateFailures`, `restless`, `flipped`, `rebinds`, `unseen`, `replacedOutputs`, `repairedTwins` | number | the input | No; a number is not used again before the input has ended |

## 4. What I ran and what I only read

- **Run on `b10eda699`** in an archive copy: the 33 forms, 48 small forms (`carried.jsonl`, `retry-original.jsonl`, `retry-return.jsonl`) and the forms that need a kept node, a validator or a subscription (`claude-kept.mts`). The model answered the first set of small forms (`carried.answers.jsonl`); it cannot judge text formulas, so the retry forms are judged by their controls.
- **No fault found:** the formula and the handler of an address with several types in either order, two lists that share a definition and its numbers, a kept recursive property with a value, a default the field cannot read, insertion and removal of the last row while the end of a list turns.
- **Not possible:** an address that takes both an object and a list at a moved row, and a formula on a list. The engine refuses both by name.
- **Not judged:** `same-template`. The model refuses its absolute path.
- **550 random forms** (`claude-dice.mjs` 85, `claude-narrow.mjs` 465) with tuples, conditions, defaults and one handler equal the model. 144 of them move a row across the tuple. This is weak evidence, because they do not meet the faults above either.
- **Only read:** the second half of finding 3, the causes of findings 5 to 10, and every "No" in the tables that names no form.
- Test groups were not run. `copy-claude` is deleted; to repeat, put an archive of the revision there and run `claude-judge.mts` and `claude-kept.mts` from inside it.
