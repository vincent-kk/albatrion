> 대상은 `b4b6d94c5..269984537`의 제품 코드입니다. 지적 1은 `09e54c825`, 2는 `3e3e41d32`, 3은 `1ed6404c0`, 4는 `a41017ce0`, 5는 `30b519367`, 6은 `f9f14b16c`, 7은 `421f232db`, 8은 `2c8c8bc8f`, 9는 `5ec99e5ce`, 11은 `6a7fad5dd`에서 고쳤습니다. 10은 조각 1,000개에서 첫 전환이 프로세서 시간 7.5ms라 코드를 그대로 두었습니다. 결정 D40의 여섯 폼은 모두 모델과 같습니다. 여러 길이 층마다 곱해지는 정의는 `cf81e314b`가 거부합니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Hold the pull request at `269984537`

Six findings block the pull request. Five change values on the pushed `f14dffe98`. A reference to an earlier property loses its formula, a failure already present at the end of step 01. A recursive property reverses two handlers and changes the stored result from 2 to 1. A closed reference and a null tag can each suppress a default of 9. Equal object or array tags can give an earlier default precedence. Opening a list with 100 fixed pieces takes 17.805 ms at `269984537`, up from 4.253 ms on `71da364f8`.

I reviewed the product changes in `b4b6d94c5..269984537` under `packages/canard/schema-form/src`, excluding tests. Paths below start at `src/core/engine/processes` unless stated otherwise. `prepare/`, `settle/` and `reflect/` stand for the corresponding directories under `calculate/processes/`. The revision under review is the upper endpoint. Comparisons with other revisions do not date the introduction of a defect.

## 1. A bare reference to an earlier property loses its formula

**Blocks the pull request. Present at the end of step 01.** [Four forms](property-alias.jsonl) · [comparison program](run-property-alias.mjs) · [my results on two earlier commits](property-alias.earlier.json). I traced the code at `269984537`. The coordinator ran the model, `f14dffe98` and `6d3fb3247`. I ran `b3dce63ad` and `71da364f8`, using two isolated archives in one Node process that rejected cross-snapshot imports.

```js
const schema = {type: "object", properties: {
  v: {type: "number"},
  a: {type: "number", controls: {derived: "../v + 1"}},
  b: {$ref: "#/properties/a"}
}}
const initial = {v: 3}
```

Load the form, then set `v` to 5. The model gives `a = b = 4`, then `a = b = 6`. All four executed engine revisions omit `b` both times in this order. My two runs give `{v:3,a:4}` then `{v:5,a:6}`. Moving `b` before `a`, adding `title:"b"` beside the reference, or inlining the declaration restores 4 and 6 on all four revisions. The failure predates the review range.

`compile/buildNodes/utils/references/getTemplateKey.ts:23–39` gives the bare reference and the declaration itself the same key. `compile/buildNodes/buildNodes.ts:66–72` therefore returns the template built directly at `a`. `src/core/engine/structures/blueprint/utils/children/createChildEntry.ts:28–38` keeps its schema but replaces the declaration's path with that of `b`. The expression compiler visits node declarations and registers the formula at `a` only (`compile/compileBlueprintExpressions/utils/visitControlGroups.ts:24–48`). The engine builds the edge from the renamed entry (`prepare/utils/buildGraphInput/buildLayout.ts:53–58`) and looks for the formula at `b` (`prepare/utils/buildGraphInput/readControlFacets/readControl.ts:25–27`). That lookup misses. `prepare/utils/buildGraphInput/readControlFacets.ts:59–68` treats the string as a blank formula.

**Repair.** Distinguish a bare reference from a direct declaration in the template cache key. References to the same target can still share one template. Keep the referring entry's address for the binding and the target's authored address for its formula. Test both property orders on load and after changing the operand.

## 2. A recursive property reverses two writes at the third level

**Blocks the pull request. Executed on three engine revisions and the model.** [Three inputs](tie.jsonl) · [model answers](tie.answers.jsonl) · [reviewed revision and depth controls](ties.269984537.json) · [earlier revision](tie.71da364f8.json) · [pushed revision](tie.f14dffe98.json).

This is the smallest failing depth in the run. The order of the names inside each object matters. Here `H(v)` is a number field whose `controls.inject` returns `{"/out":v}`.

```js
const N = {type: "number"}
const H = v => ({...N, controls: {inject: () => ({"/out": v})}})
const D = {type: "object", properties: {
  go: N, a: N, b: H(1),
  next: {$ref: "#/$defs/D", controls: {active: "../go === 1"},
         properties: {b: N, go: N, a: H(2)}}
}}
const schema = {type: "object", $defs: {D},
                properties: {p: {$ref: "#/$defs/D"}, out: N}}
const level = next => ({go: 1, a: 5, b: 6, next})
const initial = {p: level(level(level({go: 0, a: 5, b: 6})))}
```

The model received the two numeric writes recorded with each form. The inline control expands the three levels with the effective name order `go,b,a` below `p`. The peer control prepends one unused number field to the root.

| Form | Model `02fae9764`, /out | `269984537` | `71da364f8` | `f14dffe98` |
|---|---:|---:|---:|---:|
| Recursive, three levels | 2 | 1 | refused `ref` | 1 |
| Inlined levels | 2 | 2 | 2 | 2 |
| Recursive with peer first | 2 | 1 | refused `ref` | 1 |

Both handlers have property index 2 and write in the same wave. The name `b` first occurs at index 0 of the referring declaration and `a` at index 1 of the target. The prescribed order is therefore `b,a` (`settle/DETAIL.md:63`). At the first two levels the trace has that order. At `/p/next/next/next` it has `a,b`. Depth four repeats the reversal. The earlier refusal gives no prior value to compare.

`prepare/utils/compileGraph/utils/compilePropertyRegion.ts:42–52` copies the first property's draft, including its selection objects, into the shared region. `prepare/utils/compileGraph/utils/compileRoot/bindUnitRules.ts:21–29` preserves them. `prepare/utils/compileGraph/utils/bindInjectionDeclarations.ts:72–77` builds the name order from these objects. In `settle/wave/utils/observe/observeHandlers/readHandlerPlaces.ts:25–42`, the order comes from the content region, while the selected owners come from the actual enclosing property. The identity test misses the later property's objects. The same identity test appears in `settle/wave/utils/observe/observeHandlers/readHandlerPlaces/orderAppliedNames.ts:27–35`. The fallback gives child layout order, which breaks the tie at `settle/wave/utils/observe/observeHandlers/orderFirings.ts:28–32`.

**Repair.** Bind the names for a recursive property on the enclosing property that holds its selection, even when the region holds its children. Read the ordering and the selected owners from that same property. Keep the region's layout separate. Check both the order and the final write through at least three levels.

## 3. A closed reference narrows the discriminator of its enclosing branch

**Blocks the pull request.** I traced the code on `269984537`. The coordinator independently reproduced the lost value on `f14dffe98` and obtained [six model answers](closed-tag.answers.jsonl). I checked those saved answers. I did not run this case on the reviewed revision.

This [reduced example](tag.jsonl) shows the distinction. With `k = 1`, the branch states its own tag and supplies `x = 9`. Substituting the body of `D` at the site leaves the tag at `[1,2]`. The reference makes it `[2]` and the branch no longer supplies `x`.

```js
const schema = {
  type: "object", controls: {discriminator: "k"},
  properties: {k: {type: "number"}},
  $defs: {D: {controls: {active: false}, properties: {k: {const: 2}}}},
  oneOf: [{
    properties: {k: {enum: [1,2]}, x: {type: "number", default: 9}},
    allOf: [{$ref: "#/$defs/D"}]
  }]
}
const initial = {k: 1}
```

In the coordinator's cases the discriminator is `/p/kind`. At load, the model and inline form give `/p/x = 9`. The engine omits it with a direct reference or a chain. This holds with both `active: false` and a closed `/g === 1` gate. The model keeps 9 on every recorded input in all six cases.

`compile/buildNodes/utils/references/collectStaticSchemas.ts:50–67` tests only the immediate `allOf` member for a gate, then lines 37–48 enter the target unconditionally. `compile/buildNodes/utils/declarations/readDiscriminatorBranches.ts:100–110` passes all those parts to `compile/buildNodes/utils/declarations/readDiscriminatorBranches/readBranchTag.ts:45–69`, which intersects the tags. The actual declaration collector follows the whole reference chain for conditions (`compile/buildNodes/utils/declarations/utils/collectReferenceGates.ts:37–60`). This contradicts the exclusion of gated conjunctions in `compile/buildNodes/DETAIL.md:75`. The bare-reference gap is already visible in the lower endpoint's source. The change to `statesCondition` also lets a literal `active: true` beside the reference reach this path.

**Repair.** Check the entire reference chain when deciding whether a conjunction member is unconditional. Exclude the whole member if any link states a gate, including any tag beside the reference. Share that check with ordinary declaration collection. Retain the ordinary treatment of a branch's own tag.

## 4. A nullable discriminator rejects its own null value

**Blocks the pull request.** I supplied [four forms](null-tag.jsonl) and traced the code on `269984537`. The coordinator ran the comparison on `f14dffe98`, spelling the tag `kind` instead of `k`. I checked the [saved model answers](null-tag.answers.jsonl). The comparison that causes the defect predates the range. The diff in this file moves the import of `intersectAllowedTypes`.

```js
const p = {type: "object", controls: {discriminator: "kind"},
  properties: {kind: {type: ["number","null"]}},
  oneOf: [{type: "object", properties: {
    kind: {const: null}, x: {type: "number", default: 9}
  }}]}
const schema = {type: "object", properties: {p}}
const initial = {p: {kind: null}}
```

The tag is present and the branch is an object. The model gives `/p/x = 9`, but the engine omits it. Both give 9 when the branch repeats the host's type beside `const: null`, when its tag is `enum: [null,1]`, and when the input and constant are both 1.

`compile/buildNodes/utils/nodeTypes/inferLiteralTypes.ts:81–85` infers only the null type for the null constant. `src/core/engine/foundations/utils/nodeIdentity/foldAllowedTypes.ts:24–32` omits null from a type mask whenever another type is present. This is suitable for grouping nodes by kind. It loses the common value when `compile/buildNodes/utils/declarations/readDiscriminatorBranches.ts:110–112,142–147` compares those masks for reachability. The host mask has only the number bit and the branch mask has only the null bit. The zero intersection makes the gate permanently false (`prepare/utils/buildGraphInput/buildGateCondition.ts:26–31` and `prepare/utils/compileGraph/utils/compileSelectionField/evaluateCondition.ts:18`).

**Repair.** Test whether at least one candidate tag value is admitted by both the host and the branch, including an explicit null. Use `isTagOfTypes` for each applicable constraint. Preserve the mask used for grouping nodes.

## 5. Equal array and object tags receive incompatible order decisions

**Blocks the pull request.** I traced the two different comparisons on `269984537` and supplied [nine controls](deep-tags.jsonl). The coordinator ran them on `f14dffe98`. I used the three equivalent spellings as the control for this group.

Let `D` be an object row with number field `x` defaulting to 1. Let `E` be the same shape inline with default 2. A root object discriminated by `k` has three `anyOf` branches in this order. Each branch declares `k` with the given constant and `r` as an array.

| Branch | Tag | Items |
|---|---|---|
| First | `[1]` | `$ref` to D |
| Second | a separately authored `[1]` | E |
| Third | `[2]` | `$ref` to D |

At `{k:[1],r:[{}]}` the first two branches are open. The later applicable default is 2. The engine gives `/r/0/x = 1` for the shared definition, and 2 after either replacing the third reference with an identical separate definition or writing all three inline. With `{id:1}` and `{id:2}` as tags the results are again 1, 2, 2. With scalar tags 1 and 2 all three results are 2.

`prepare/utils/compileGraph/utils/bindTemplateRoot/utils/createSiteComparer/excludesWay.ts:21–30` uses `includes`, which compares the two arrays by identity. `prepare/utils/compileGraph/utils/bindTemplateRoot/utils/createSiteComparer.ts:78–90` then drops the only ordering relation that would put the first D ahead of E. The fallback follows the last D, even though its tag is closed. At runtime `prepare/utils/compileGraph/utils/compileSelectionField/evaluateCondition.ts:18` uses structural equality, so the two branches do apply together. `prepare/DETAIL.md:65` requires the compiler to preserve possible overlap.

**Repair.** Check tag overlap with the same `isDeepSame` comparison as the evaluator. Keep the scalar, array and object controls.

## 6. Fixed list declarations pay for all pairs and all prefixes

**Blocks the pull request. Executed.** The coordinator's criterion was an extra 50 ms over the object or a regression against `71da364f8` at 100 pieces. The difference against the object is 10.753 ms. The list takes 13.552 ms longer than before. The new total is about 4.2 times the earlier total.

The minimal shape is `{type:"array", allOf:[{items:{type:"number"}}, {items:{type:"number"}}]}`. Repeat the piece N times at distinct authored positions. For the control, use `{type:"object"}` and repeat `{properties:{x:{type:"number"}}}`. Neither form has conditions, recursion, references or initial rows.

| Pieces | `71da364f8` properties, ms | `71da364f8` items, ms | `269984537` properties, ms | `269984537` items, ms |
|---:|---:|---:|---:|---:|
| 30 | 2.045 | 1.372 | 1.766 | 2.820 |
| 100 | 4.504 | 4.253 | 7.052 | 17.805 |
| 300 | 18.406 | 26.659 | 11.071 | 107.882 |
| 1,000 | 117.122 | 88.742 | 42.223 | 932.240 |

[Measurement program](measure.mjs) · [raw samples](measure.log). One Node v26.15.1 process loaded the two archives separately and rejected imports across snapshots. Times include `buildFieldNodeTree` and `mountFieldNode`, excluding schema generation and module loading. After warmup I alternated the order of the four cases. The 30 and 100 rows are medians of 3 and 9 openings respectively. The two larger rows are single observations on the shared machine. At 100 pieces construction alone took 3.786 and 17.285 ms for the two lists.

In `prepare/utils/compileGraph/utils/bindTemplateRoot/utils/listRootSites.ts:60–69` each distinct pair gets a map entry. Lines 79–88 remove one site per pass. Every pass copies the prefix at every remaining position before `every` can stop, copying N(N−1)(N+1)/6 entries in total. `prepare/utils/compileGraph/utils/bindTemplateRoot/utils/listOrderQuestions.ts:25–31` visits all pairs again to discard the fixed order. This happens before the cache lookup and repeat charge in `prepare/utils/compileGraph/utils/openTemplate.ts:35–55`.

**Repair.** When every site has one fixed position and the authored and setting orders both follow that position, keep the existing order and return no order questions. Preserve ties, including a reference and its target. For the variable case, track predecessors once and avoid copying all prefixes on every removal.

## 7. A recursive use gives the depth limit to a finite use of the same list

**Does not block this pull request, per the coordinator. Code reading only.** This requires an active field below depth 512. The following constructs the boundary case with a single numeric row. Leave the recursive list empty. Compare a reference to `L` at `R.list` with a separately written copy there.

```js
const ref = name => ({$ref: "#/$defs/" + name})
const L = {type: "array", items: {type: "number"}}
const R = {type: "object", properties: {
  list: ref("L"), kids: {type: "array", items: ref("R")}
}}
let deep = ref("L"), value = [7]
for (let i = 0; i < 511; i++) {
  deep = {type: "object", properties: {n: deep}}
  value = {n: value}
}
const schema = {type: "object", $defs: {L, R},
  properties: {deep, spare: {type: "array", items: ref("R")}}}
const initial = {deep: value, spare: []}
```

The finite path has its list at depth 512 and its number at 513. With separate item declarations that path has no recursive ancestor and no depth limit. When the references share the same item declaration, the code assigns the numeric row a limit of 512 even on the finite path. The expected consequence is `structureLimit` on that path. This is a reading of the limit check, not a measured outcome for a 513-level load.

`prepare/utils/compileGraph/utils/openTemplate.ts:35–46` records other users of the same template. `prepare/utils/compileGraph/utils/isBelowRecursion.ts:14–22` asks whether **any** enclosing path traverses a cycle. `prepare/utils/compileGraph/utils/compileRoot.ts:66–69` stores that answer on the entire graph. `settle/utils/lifetimes/recordFlip.ts:33–36` and `settle/utils/lifetimes/exceedsDepth.ts:12–19` consult the shared limit. The distinction matters for the isolation rule in `prepare/DETAIL.md:81`.

**Repair.** Identify templates on cycles at compilation. Propagate the limit to descendants through the actual installed parent, including during `settle/utils/instances/installInitial.ts:59` and `settle/wave/utils/revealScope.ts:26`. A template that can occur below a cycle can also have an unrestricted instance.

## 8. Validation can collapse distinct original issues

**Does not block this pull request. Code reading only.** Custom validators may supply any original error (`validate/types/issue.ts:35–36`). The contract in `validate/DETAIL.md:202` keeps issues that differ in any field, including `source`, and reads the original only when the rest matches.

For a root `{type:"number"}` with value 1, let a validator return the following two issues.

```js
const field = Symbol("field")
const issues = [1, 2].map(id => ({
  dataPath: "", keyword: "custom", source: {[field]: id}
}))
```

The originals differ in the value of their own symbol key. The documented rule keeps both. At `validate/utils/route/dropRepeatedIssues.ts:14–19,45–56` the last fingerprint decides equality. The writer enumerates string keys only (`packages/winglet/common-utils/src/utils/object/fingerprint/utils/createSafeWriter.ts:67–74`), so both original objects encode as `{}` and only the first issue survives. Lines 57–65 likewise treat an array hole and an explicit `undefined` alike.

A second consequence is visible with two different messages at the same address. If the first issue has `get source() { throw Error("unavailable") }`, destructuring at line 17 invokes it before comparing messages. `validate/utils/run/runFieldNodeValidation.ts:32–45` then labels the failure `ValidatorThrew`, even though the validator returned its verdict. The API does not constrain original errors to JSON data.

**Repair.** Compare the ordinary issue fields first without reading `source`. Use fingerprints to make candidate groups and keep original errors distinct when equality cannot be established safely. For non-data properties or opaque values, identity is a conservative fallback.

## 9. Routing a validation issue scans the same row declarations in pairs

**Does not block this pull request. Code reading only.** This is a separate cost from opening the list in finding 6. The smallest example with two item declarations and one failing row is as follows.

```js
const schema = {type: "array", allOf: [
  {items: {type: "object", controls: {discriminator: "k"},
    properties: {k: {type: "number"}},
    oneOf: [
      {properties: {k: {const: 1}, x: {type: "number", minimum: 1}}},
      {properties: {k: {const: 2}}}
    ]}},
  {items: {type: "object"}}
]}
const initial = [{k: 1, x: 0}]
const issue = {dataPath: "/0/x", keyword: "minimum",
  schemaPath: "#/allOf/0/items/oneOf/0/properties/x/minimum"}
```

Repeat the last item declaration at fresh positions to reach N pieces. Supply K such rows and one issue per row with the matching row index. Each row has one open way to each of N distinct item declarations. The selected branch should keep the issue. The concern is the work needed to establish that selection.

`validate/utils/route/isOffUnionBranchIssue/isReadingOff.ts:42–47` and `validate/utils/route/isOffUnionBranchIssue/isUnionStepOff.ts:26–31` ask for activity at each row. `validate/utils/route/createUnionBranchActivity.ts:53–75` visits a host once per verdict. At that visit `prepare/utils/attachEngineBinding.ts:43–48` calls `settle/utils/lifetimes/readPlacedContributions.ts:32–47`. It splits candidates and owners again, scans all open runs for every owner address and searches the selections for each contribution. The address filter alone requires at least N² comparisons per row, or K × N² for K hosts, to recover K × N item identities. No timing or wrong result is claimed here.

**Repair.** Group runs by address once per placement and keep their order. At a visit, apply the row's closed ways and build a set for selection membership. Keep that live evidence local to the visit. The adjacent `validate/utils/route/isOffUnionBranchIssue/readBoundFragments.ts:15–24` can also use a set to preserve insertion order while removing duplicate fragments.

## 10. Selecting and merging settings can take quadratic time

**Does not block this pull request. Code reading only.** `compile/effectiveSchema/DETAIL.md:73` says selection and merging take work proportional to the number and size of the contributions. The two smallest contributors in the following row come from the reference and its target.

```js
const x = {type: "number"}
const schema = {type: "array",
  $defs: {R: {type: "object", properties: {x}}},
  items: {$ref: "#/$defs/R", properties: {x}}}
const initial = [{x: 1}]
```

Add `{properties:{x:{type:"number"}}}` pieces to `R.allOf` to reach N declarations of `x`. They all supply settings. Each has constant size. The extra pieces belong to the target's run. The item still has only two root sites, so the cost here does not require N root sites as in finding 6.

`prepare/utils/compileGraph/utils/solveSelectedKinds/listTypeSources.ts:17–24` searches the supplier array for each selected input. The reference and target also give the field a setting order (`prepare/utils/compileGraph/utils/compileSelectionField/bindStandings.ts:22–32`). `prepare/utils/compileGraph/utils/compileSelectionField/readSelectedFacts.ts:34–40` then creates a separate selection list. Reading the effective schema through `reflect/utils/schema/readEffectiveSchema.ts:13–16` reaches `compile/effectiveSchema/utils/merge/mergeSelectedSchema.ts:36–47`, where each entry of the setting order searches the supplier array again. Each full pass over N distinct suppliers takes N(N+1)/2 identity comparisons. This counts comparisons on a fresh selection, without attributing elapsed time or a wrong output to it.

**Repair.** Keep the supplier order and use a set for membership where a scan would search the supplier array repeatedly. In the all-supplier case the setting order needs no filtering.

## 11. The compile contract names an obsolete depth error

**Documentation only. Does not block.** `compile/DETAIL.md:157` names `RECURSIVE_SHAPE_DIVERGED` for deep supplied input. Consider `{type:"array",items:{$ref:"#"}}` and an empty array wrapped in 513 further arrays. For a recursive field that stays live past 512, the executable path is `settle/utils/lifetimes/recordFlip.ts:33–36` or `settle/wave/utils/entry/checkDepth.ts:11–17`, then `settle/collect/utils/collectBudgetReport.ts:19–25` and `reflect/utils/outcome/utils/publishBudgetFailure.ts:22–46`. It reports `FormErrorCode.BudgetExceeded`, phase `structure`, cause `structureLimit`. In the reviewed source the old code occurs only in error constants. Closed fields can retain deeper input (`settle/DETAIL.md:124`).

**Repair.** Point the compile paragraph to the settlement rule for active fields and its actual report. Distinguish that limit from compile-time repeat counting.

## Open decision D40 on conditional type evidence

**Deferred by the coordinator. No pull request finding. Code reading only.** The coordinator reports that the model counts a type stated only under a condition and D40 excludes it. Vincent is deciding which rule applies. The decision should cover both spellings in [the six retained cases](closed-untagged.jsonl). This is separate from the discriminator repair in finding 3.

Let `D = {type:"object", controls:{active:false}}`. Give an untyped field `p` the schema `{oneOf:[{$ref:"#/$defs/D"},{type:"number"}]}` and load `{p:3}`. Compare it with the body of D inlined or the same condition beside the reference. In `compile/buildNodes/utils/nodeTypes/inferAllowedTypes.ts:124–137,153–171` the immediate gate excludes the inline branch from inference. The reference itself has no gate there, so the static walk includes the object type and reaches the mixed container rejection. The other three cases replace the object type with string and use `{p:"s"}` to isolate the inferred primitive kinds. I did not run either set.

**After the decision.** Give the branch and its reference chain the same treatment in inference. If the rule excludes conditional types, use the complete gate check there. If it includes them, collect the same type evidence for the inline branch as for the reference.

## Known expansion at one address

**Known to the coordinator. A blocker only if the pending count fails to bound the expansion.** The following five-level, acyclic case was the one small blueprint probe.

```js
const ref = i => ({$ref: "#/$defs/D" + i})
const $defs = {D0: {type: "number", default: 7}}
for (let i = 1; i <= 5; i++)
  $defs["D" + i] = {allOf: [ref(i-1), ref(i-1)]}
const schema = {$defs, ...ref(5)}
```

At `269984537`, `blueprint(schema).root.declarations` had 126 entries, 17 distinct schema paths, and 32 entries for `D0`. Each level doubles the paths to the preceding definition. `compile/buildNodes/utils/declarations/collectDeclarations.ts:65,134,159–174,194–219` expands every path in a slot before `compile/buildNodes/utils/layOutTemplates.ts:55–64` limits the draft used to construct children. `src/core/engine/foundations/utils/repeats/createRepeatCounter.ts:24–32` exempts the first combination. A new declaration anywhere in it suffices.

The coordinator reported that the count author tested a later patch, which accepted depths 5 and 12 and refused 13, 14 and 24 by name. I did not run that patch. The companion walk for tags also needs a bound. Change `D0` to an object and put `controls:{discriminator:"k"}` and `properties:{k:{type:"number"}}` at the root. `compile/buildNodes/utils/declarations/collectDeclarations.ts:140–143` reaches `compile/buildNodes/utils/declarations/readDiscriminatorBranches.ts:78–88` before descending. `compile/buildNodes/utils/references/collectStaticSchemas.ts:30–46,50–67` then expands the same paths independently. That variant is a reading only and went to the count author through the coordinator.

`prepare/DETAIL.md:107` also needs to distinguish the stages. At this revision the blueprint counts the original list (`compile/buildNodes/utils/layOutTemplates.ts:72–88`), the scan counts the edge before `mergeWays` (`prepare/utils/compileGraph/utils/readAdmissionFeatures/scanBindings.ts:68–76`), and `prepare/utils/compileGraph/utils/openTemplate.ts:48–55` counts rebound owners. Align the documented charge with the final guard and count before allocating a path expansion.

## Execution and reading scope

**Executed.** I used isolated Git archives with the checkout's installed dependencies. I compared the four property references on two previous revisions in one process. The construction probe counted one five-level diamond. The list timing comparison ran in a separate process with its own warmup. For the handler defect I opened four depths, each recursive, inline and with a peer, on `269984537`. Only the three forms at depth three went through `71da364f8`, `f14dffe98` and the main checkout's built `tools/model-scenes/answers.mjs --file`. [Generator](tie-forms.mjs) · [engine runner](run-tie.mjs). The traces come from the real callbacks. The model supplied values only. My saved handler answers use `02fae9764`. I did not rerun them after the coordinator announced `5d3326c10`. I did not run test groups or answer tables, build the model, modify the checkout, or test the subsequent repairs.

**Reproduction.** The saved programs expect isolated Git archives beside this report, each with the checkout's installed dependencies linked at its root. The directory names are `copy` for `269984537`, `prior` for `71da364f8`, `step01` for `b3dce63ad`, and `pushed` for `f14dffe98`. Use `node --import tsx` from `packages/canard/schema-form` in the appropriate archive and give the program's absolute path. `run-property-alias.mjs` reads `step01` and `prior`. `measure.mjs` reads `prior` and `copy` and needs `--expose-gc`. `run-tie.mjs` reads the current archive and accepts `ties` for all depths or `tie` for depth three. The programs write their results next to themselves.

**Read.** I followed the product diff, template construction and rebindings, gate and order answers, relative reads, type and setting selection, handler ranking, reports, validator routing, and the input and rollback boundaries. I checked the related module documents. I found no further stopped-input leak in the paths examined. In particular, `settle/operate/utils/discardInput.ts:25–45` restores the prior pending set and marks covered snapshot entries stale. `settle/operate/utils/closeInput.ts:14–19` replaces the work record, including the deep-field list. `settle/wave/utils/observe/observeHandlers/readHandlerRank/readInstalledRanks.ts:16–34` validates both the outer ranks and all selected ways before reusing its per-instance memo. These are code checks and do not establish coverage of every input route.

One distinction matters for that negative result. A selection cache can retain the combination seen by a discarded input. For example, let two independent gates over `g` and `h` add settings to `x`. If the selector first sees both gates open before another field stops the input, `calculate/structures/state/utils/selections/resolveSelection.ts:17–26` has already stored the decision key. `prepare/utils/compileGraph/utils/compileSelectionField/bindSelectionPlan.ts:41–47,80–92` keeps the keys and canonical facts on the compiled plan. Rollback does not evict those entries. These describe the declarations for a combination and contain no input values. I found no evidence of a stale decision reaching the next input. Cache growth depends on the number of distinct combinations visited and was not measured.

The three changed indexes expose 69 names in total. I found product imports or re-exports for all of them with test and benchmark files excluded. The new exports have direct consumers in `prepare/utils/attachEngineBinding.ts:6,47`, `prepare/utils/createCalculator.ts:28,95–96`, `compile/effectiveSchema/utils/merge/mergeSelectedSchema.ts:8,37` and `compile/buildNodes/utils/declarations/recordAlternatives/recordPlace.ts:9–10,33,42`. The other touched module-root implementations have consumers in `compile/compile.ts:7` and `src/core/surface/utils/binding/buildFieldNodeTree.ts:9,43`. I found no orphan among them.
