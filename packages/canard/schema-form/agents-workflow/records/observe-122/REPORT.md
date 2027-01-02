# Gated-form object differences

| Group | Count | Decision in `decisions.md` | What a consumer would notice |
| --- | ---: | --- | --- |
| A · Old array positions survive a shorter exit replacement | 64 | The length of an array is the array's | Reopening a list used to bring extra rows or labels back, and the new engine opens it at the replacement's length. |
| B · Array replacement in a root merge drops a calculation | 58 | NONE | After a root merge replaces a list, a row's calculated value that used to disappear from `getValue()` is present on the new engine. |

**64 prescribed by an owner decision, 58 with no decision prescribing the result, 0 observation artefacts.**

## A · Departure replacement sets the list length

- **The length of an array is the array's** (`T/decisions.md:79`). “A position of an array exists exactly while its index is below the array's own length.” “When an array leaves with a departure setting of its own, its new length is the replacement's length (0 for a clear), and a position outside it ends with everything kept below it.” The `clearing-array-keep.test.tsx` and `settle.retained-source-array-compaction.test.ts` entries in `T/decided-changes.tsv` record the changed row and scalar expectations.
- 41 product-only row objects, 15 extra `rows` keys at the root, and 8 extra `labels` keys at the root. These count separate address observations, including root and row observations at the same operation. The product lets a surviving item source or empty object envelope extend the installed array at departure. Its `retainDepartureContainers.ts` records the minimum extent and `projectField.ts` takes the maximum of that and the installed length. In the label case, popping a position consumes the extra product slot, so the product retains a placeholder and then shows the last label when its item gate opens.
- **Reduced schemas.** Each root is an object with boolean `open` and one list. The list declares `controls: {active: '/open === true', inactiveValue: replacement}`. All items use `active: '@.enabled === true'`. A row is an object with numeric `n` and numeric `doubled` whose `controls.derived` is `(../n ?? 1) * 2`. A label is a string. Load with `open:true` and context `{enabled:true}`; set `open=false` then `open=true`. The tests below vary the exit settings and the operations after reopening.

| List and reduced inputs | Product `getValue()` | SP1 `getValue()` | SP1 reference output |
| --- | --- | --- | --- |
| `rows`, replacement `[{}]`, item `unsetOnInactive:false`, load `[{n:2},{n:3}]`; reopen | `{open:true,rows:[{n:2,doubled:4},{n:3,doubled:6}]}` | `{open:true,rows:[{n:2,doubled:4}]}` | `{open:true,rows:[{n:2,doubled:4}]}` |
| `rows`, replacement `[]`, item `inactiveValue:{}`, same load; reopen | `{open:true,rows:[{doubled:2},{doubled:2}]}` | `{open:true}` | `{open:true}` |
| `labels`, replacement `['R']`, item `unsetOnInactive:false`, load `['A','B']`; reopen, set context `{enabled:false}`, then `pop()` | `{open:true,labels:[null]}` | `{open:true}` | `{open:true}` |
| Same label run, then set context `{enabled:true}` | `{open:true,labels:['A']}` | `{open:true}` | `{open:true}` |

The closed root omits the gated list in all three arms. On reopening the first row case, `/rows/1` is live and readable in the product; SP1 and the reference have no such row. The root outputs differ at the same completed operation, so the 41 one-sided readings record actual membership changes.

## B · Root merge fails to recalculate an omitted descendant

- **NO DECISION PRESCRIBES IT.** “Merge” says “arrays and scalars are replaced whole,” and “Writes” says what a replacement clears. “Derived” explicitly covers changes to dependencies. None of these sentences specifies recalculation on a whole ancestor write when the dependency is unchanged. No matching expectation change was found in `T/decided-changes.tsv`.
- **Documented behavior supports SP1.** `MODEL.md:282`, “An effective whole write invalidates its derived descendants exactly when its value differs from the path's output at the start of the step.” The staleness equation at line 203 includes “an ancestor of p was invalidated by a whole write since the previous Solve.” The consumer `schema-reference.mdx:112` states “Omitted keys remain, and arrays and scalars are replaced whole.” Its line 153 says “`controls.derived` maintains a target from its dependencies.” Together they describe an array replacement and the model's recalculation; the consumer text leaves the precise trigger to the model.
- In the product, the merge installs the named array as a replacement and clears its omitted `doubled` source. `applyStepWrite.ts:213` adds derived invalidation only for a top-level `replace` write mode. The root's merge mode supplies no ancestor invalidation, and the unchanged dependency supplies no trigger either. Following the surviving field identities back from all 58 observations reaches 10 root-merge operations. This includes a row carried to a new address by a subsequent remove.
- **Reduced form.** Use the row schema from A with an additional string `tag` on each row, boolean `open`, numeric `x`, `rows.controls.active: '/open === true'`, and no item gate or exit settings. Load `{open:true,rows:[{n:2}],x:0}`, write `/rows/0/doubled=9`, then Merge `{rows:[{n:2}]}` at the root. Write `/x=1`, then `/rows/0/n=3` in separate operations.

| Boundary, output projected to `rows` | Product | SP1 | SP1 reference |
| --- | --- | --- | --- |
| After load, then manual write | `[{n:2,doubled:4}]` → `[{n:2,doubled:9}]` | `[{n:2,doubled:4}]` → `[{n:2,doubled:9}]` | `[{n:2,doubled:4}]` → `[{n:2,doubled:9}]` |
| After root merge, then after unrelated write to `x` | `[{n:2}]` at both | `[{n:2,doubled:4}]` at both | `[{n:2,doubled:4}]` at both |
| After `n=3` | `[{n:3,doubled:6}]` | `[{n:3,doubled:6}]` | `[{n:3,doubled:6}]` |

The product keeps the same live `doubled` field through the merge and reads `undefined` there. All 58 observations also omit the key in the product's root output. A control run using a direct overwrite of `/rows` gave a computed value on all three arms. The unrelated write in the reduced run confirms the root-merge discrepancy survives another publication boundary.

## Verification

Replayed seeds 1–8 through the SP1 router and the product in separate processes, using the SP1 judge independently to choose the same operations and compute its readings. Both replays matched every archived object-key reading. Counted 9,521 shared objects, 9,440 with identical key sets and orders, 81 with differing key sets, plus 41 product-only objects. Reduced runs used `buildFieldNodeTree`, `mountFieldNode` and `applyAction`, and the judge's `step` with `ajvConditionProvider`. Both processes loaded `S/gates-sp1/judge/ref-gates/register.mjs`. Only SP1 also loaded `S/gates-sp1/harness/register.mjs` with `P1_ARM=new`. The archived key readings are in `S/gates-ml/out/ml-object-order`.
The tests read the settled root's `outputValue`, which is what `FormRoot.getValue()` returns. Outputs above ignore object key order. In rows.tsv (original evidence: rows.tsv), the empty address is the root, operation 0 is load, and ∅ means no object was observed at that address. Root values show the affected list key only, and B row values show the calculation and its input only.

`S` is the step-engine design directory, `T` is the step-engine-rebuild task directory, `MODEL.md` is the verify package's engine model, and `schema-reference.mdx` is the verify consumer schema reference.
