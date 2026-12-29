> 거부만 푼 `e166d8d33`에서 틀린 폼 149개의 원인을 가른 기록입니다. 고친 방법은 [설계](../../../DESIGN.md)와 `settle`의 계약에 있습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Step 02 cause probes · e166d8d33

## A · Decide on a path. Pin the root only for a firing wave.

**Model.** In `models/Wave/StepWave`, `Form/Program.lean:published` reads a path from `publicRoot`. `Integrated/Observation.lean:seenH` pairs the selected live declaration with C.take of that public reading. `request` calls the body only on change, with that reading and the same state's observation function. `Program.requests` collects formulas and injections from one state before `wave` commits. Forget on exit. A live handler can observe absence. Other root reads create no subscription.

**Ran.** With `observe.patch` alone run `node --import tsx observe.mts`. Updating x0 spread 9 and 65 keys with no firings. In [null,null], deleting then restoring the masked first value each sliced 2 rows and spread the root without firing. Writing 2 at position 1 changed the public end from 0 to 2. Position 0 also fired with null, then with undefined on retrimming. When a requested t=7, b still saw t=1. The t handler saw 1 then 7. Reading a's saved context for the first time after another input still gave 1. The callback probe complements `observation.answers.jsonl`.

**Read and inferred.** Resolve masks before closing the queue, even if empty. Resolve each public path by its comparison. Compare previous and current *effective* ends including option changes, visit crossed positions and reachable subscriptions (`markProjectionInterval`), then decide. Static `markInjectionReach` and using today's flag for both ends risk missing flag switches. Respect ancestor masks, parent keys, live alternatives, omission and position via slot. Compare declaration and structural value (`isDeepSame`), transferring stable observations on moves. A dirty child alone proves no difference. Even root handlers can compare exact projected deltas without copying.

Pin one immutable wave version by first invocation. Skip this snapshot when no handler fires. `invokeFixedHandler` copies self. `readInjectionContext` lazily makes private writable parent and root copies per callback. Even an unread getter may escape. Never capture a mutable twin or a live state lookup. Later materialization needs the pinned version, including unchanged siblings and context. Commit alone is too late. A formula or validator receiving a whole object independently needs a stable value at its own read.

**Cost, inferred.** For k dirty places at depth d let E be distinct reached edges (≤ kd), W the sum of reached widths including list lengths, R the rows and reachable descendants crossed by masks or moves. `publishOutput` can rebuild full widths. `readRootProjection` walks E then copies or rebuilds W. `listRebuilds` buckets E by depth. `refreshTwin` patches but commit copies changed containers again. Trimming can scan a suffix and check or copy the prefix. Counting one pass per phase gives O(E+d+W+R) plus path walks, equality, sorting and callback copies. Repeated boundary reads can rescan. One leaf in a width-w chain can cost wd per wave.

Eager repair of E places costs Ω(E) plus changed reads. Dense interval scans add R. Deduplicate child places up to first visited ancestor, repair deepest first once per visibility boundary, stop propagation on unchanged placement. Maintain ordered key slots, extras, visible counts, row extent and last nonempty position (scan only the crossed tail, or index nonempty rows). Keep local and projected readings distinct. Accumulate changes since each exposed version even across skipped waves. For ordinary flat JS snapshots copy each changed exposed ancestor once, sharing unchanged children. Changed width w costs Ω(w) to expose, and reading a private deep copy costs its full size per callback. Charge cold builds, reshapes and full comparisons separately.

On discard restore observations, references, order, holes, masks and work stamps or invalidate every touched twin and dependent cache for exact reconstruction from rolled-back state. Track touches across waves separately from commit's operation stamp. Current `dropRebuilds` checks only that stamp. Never use a transient solved value as the published equality baseline. Rollback and selected trim switches were read only.

## C · Equal ranks explain the deeper losses. Position changes need a different repair.

**Ran.** Apply the supplied `recursive.patch` with its depth stop, then each combination below independently. G = `gate.patch`, R = `rank.patch`, S = `route.patch`, T = `retry.patch`. Run `zsh ../../../../run.zsh c LABEL` per row (setup below). Wrong values among 220 open base, 12 open extended and 18 anchors follow. Every row also had 309 named ref refusals and 46 depth throws in base, 1 depth throw in extended, none in anchors. No other throws or lost matches.

|Probe|Base|Extended|Anchors|
|---|---:|---:|---:|
|lift only or R|29|8|8|
|G|9|4|8|
|G S|9|4|0|
|G R or G T|0|0|8|
|G R S|0|0|0|

All base differences lie in the 46 forms with active on the next array. G repairs 20 of 29. S adds none there. R or T after G repairs the remaining 9.

With G and `trace.patch`, `ONLY='^deeper$' zsh ../../../../run.zsh c trace` showed gate 14 consuming gate 9's undecided value first at rank 1048576. Gate 9 then returned true and called enqueue for 14. Revision 1 suppressed that second visit. This prerequisite climbs two parents and walks zero downward steps. No intermediate list index went missing. R orders actual instance depths then template order. T lets a popped gate return within the revision, independently confirming the stale read. It could revisit cycles. S additionally registers traversed parents during reads, without cleaning up obsolete subscriptions. With G R, `node judge.cjs small.json ../../../../recursive.answers.jsonl` matched deeper but gave 2 for d instead of 4 after insertion. With S too both matched. `notifyItems` can wake a reader of the crossed list even though the old element survives. Recycling and arbitrary depths remain open.

## B · Split at the writing layout. Decide inheritance after grants.

**Ran.** On the supplied injection lift, 441 + 240 + 1,402 + 100 newly served forms gave 2,032 matches, 139 value differences and 12 throws. A separate replay accepting InjectTargetMissing after settlement found 10 wrong readings and 2 matching clears among the throws. Thus 149 value failures and 2 additional diagnostic failures. The 14 undeclared controls all threw. **13** had wrong values on replay. In `absent-list` the model owns an empty list, although omission hides it in output. A write beyond an existing end leaves that list alone. Re-asking the 14 and the omission control reproduced their answers.

Each run counts repairs among 149, prior matches lost and throws in 2,183. No new refusals. `causes.tsv` gives the first difference per form and a 1 for a complete match.

|Device (patch stems in order)|Fixed|Lost|Throws|
|---|---:|---:|---:|
|D direct|50|0|0|
|O ownership|24|0|12|
|F freeze|56|0|12|
|H freeze origin equal|63|0|12|
|Q decision|5|0|12|
|bind|0|0|12|
|queue, also bind queue|5|1|12|
|cut|24|1|12|
|rows, also rows equal|5|1|12|
|equal|0|0|12|
|X drop or E extras individually|1|0|12|
|D O|74|0|0|
|D Q|56|0|0|
|O F|81|0|12|
|Core = D O H Q|144|0|0|
|Core X E|147|0|0|
|Core X E plus waiting or prune|148|0|0|
|All = Core X E waiting prune|149|0|0|

D also cleared both diagnostic-only failures. In the separate 14 it left 12 matches and 2 missing-position throws, both with matching values. Other devices without D left 14 throws. D and Q together recover injects 163. O and F together recover give-object/1618.

**Read and tested against examples.** `Program.tracked/distribute` folds requests in order under one starting `Supply.reserved` (live names plus supplied names, fixed targets down dormant paths). In `Form/Input/Calculation.lean`, `cut` stops at the first unreserved key or position. `put` replaces a field subtree with separate stripped fields and extras, or `update` writes the remaining suffix within that parent's payload while retaining the same-named private subtree.

* D. Validation (`readValidatedReturn`, `followInjectionPath`, `readInjectionStep`) drops unknown names. Installation (`installHandlerWrite`, `reachTarget`) parks even an off-fragment key. D writes the key at its owner. This fixes root, row, off and list-key. In box, empty and length the newly selected b must lose its key via `releaseKey`. The visible proposal can still determine row reach. An overlong row can ask once and `finishAtList` can materialize [] without creating a row. All 20 boundary failures disappeared without changing formulas or row scheduling.
* O. `installObjectValue` already tests reservation for keys but `receiveObject` also seeds hidden originals and `parkValue/parkPortions` offer names again after selection. In fragment and row-fragment this turns an extra into an entering field. O keeps the split through parking. Extending it to caller input (cut) loses give-object/350. Keep first input layout and `divideLeaving` separate.
* H. `Tree.grant` reads the old original or default. `Program.advance`, `Origin.project/select` and `Frozen.restore` distinguish continuing objects from a new parent or a replaced array. After `grantField`, `holdOwnRows`, `divideLoaded` and `holdEntry`, `completeWave` drops unclaimed portions. F saves reserved ones for new objects (hidden, prior, item-default). H covers reused positions in `placeItem`. Omitting equal still fixed 63 but missed list-stale outside the set. Saving before grants (rows) breaks give-object/307, like enter-on-replace where 0 must beat 1. A coordinate surviving does not prove the old private payload survives.
* Q. The winning declaration can change without a value change (start). Reaching `observeHandlers` from `applySelection` on that transition sufficed. Widening `bindInjectionDeclarations` alone fixed none. Reaching it on every selection (queue) instead broke handler-reads-conditional-omit-empty, z=5 versus 3. `observed` applies C.take. The answer runner uses `Engine.numeric Nat`, collapsing absence and empty string, while the public value channel distinguishes them. Preserve this discrepancy for a decision before using numeric answers for full-value firings. Check that losing the handler alone also clears injectKey.
* X tests loss of origin on a null request before `protectRecord` rebuilds a parent (396, reset). E fills unclaimed extra keys alongside an entry grant (1896 alone, also 89 with H, output). The last probes keep an unconsumed `appendItems` row when its parent closes (356, closed-row) and prevent a formerly reserved portion returning as an extra after its fragment closes (1322, closed-fragment).

Item 5 comes first. Recheck candidate masks, placement of extras and selection-only output changes after it. Copy timing cannot recover a discarded write, grant or missed declaration. These mutations bypass layering and types. Examples are small witnesses. No group tests, timing, minimality proof or general fix. Metadata, multiple ordered writes, alternate types, lifetimes and rollback remain open.

## Replay

Use a fresh archive named archive here, with linked dependencies, cloned Lean builds and `{"compilerOptions":{"jsx":"react-jsx"}}` in archive/tsconfig.base.json. D is this report's folder. Copy the scripts named in run.zsh to the package. Apply patches from archive root using `patch -p1`. Run other commands from the package. The runner bundles the package's judgeModelAnswer with esbuild. Commands for each run and input order are in [run.zsh](run.zsh). Only the six named answers in names.answers.jsonl override the tables (answers-names.patch, lake build answers in tools/model-scenes, then node ask.mjs FILE). All over both tables and both generated sets preserved every verdict outside the lift. Totals were 20,737 matches, 958 refusals, 3 differences and 3 throws. Non-JSON warnings were not judged. The package comparator matched all 21 in injection.answers.jsonl.
