> 대상은 `1228fe9d4`입니다. 막는 지적 가운데 2, 3, 5는 `954ed510f`, 4는 `370a65000`, 35는 `ee6efaa1b`, 1과 36은 `b50a38715`에서 고쳤습니다. 그 밖에 6은 `c004171b6`, 8은 `0e59230f4`, 9는 `b22b3140b`, 12는 `4632fc1a7`, 16은 `dc3a8f94e`, 30은 `b4b6d94c5`, 37은 `8bbfd7ecb`, 38은 `4b669288b`에서 고쳤습니다. 나머지는 04단계가 봅니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Step 02 structural review at `1228fe9d4`

## Blocking findings

I reproduced four groups of failures affecting observable results or report delivery in the archived engine. The controls below reverse mutually exclusive declarations, remove an unused recursive edge, change an inactive option or shorten the repeated structure. No new model answer was used for those comparisons.

| Reproduce | Consequence | Owner |
|---|---|---|
| Read a second layout from a repeated row, item 2 | A number disappears, a condition closes and a watch misses a write. Both lists and objects fail. | `prepare` and runtime address resolution |
| Climb from a repeated row to the root context, item 3 | The outer row sees an absent value. A context change never reaches its watch. | `prepare` and runtime address resolution |
| Resolve a decimal key shared by an object and an array, item 5 | Either the candidate order or a hidden branch’s trim option suppresses the result. | Position binding and publication |
| Sort failures four levels down a recursive property, item 4 | An exception replaces the ordered reports. | `settle/collect` |

Two additional explicit contract checks fail in engine state. An ended row retains a detached object (item 35) and a blank formula subscribes to a watch (item 36). Both are blocking under the stated contract criterion. I observed no wrong published value from those two checks. Items 1 and 11 are named refusals. The coordinator treats named refusals and the blueprint boundary in item 37 as nonblocking.

**On hold** — six `oneOf`/`anyOf` injection cases without a discriminator.

## How to read the evidence

The scope is `b3dce63ad..1228fe9d4` under `packages/canard/schema-form/src/core`. Lines point to the latter tree. Unchanged helpers are cited where the changed code relies on them. A reproduction at the tip does not date the introduction of a defect. The following path prefixes keep the tables readable.

| Prefix | Directory |
|---|---|
| E | `engine` below `src/core` |
| B | `E/processes/compile` |
| K | `E/processes/calculate` |
| A | `K/processes/prepare` |
| P | `A/utils/compileGraph/utils` |
| S | `K/processes/settle` |
| W | `S/wave/utils` |
| R | `K/structures/state/utils` |

The 40 findings are numbered across six sections. High confidence means a reproduced result or a directly traceable call, write or import. Medium means a proposed split, a maintenance risk, or a negative search with stated scope. The example forms in risk entries are regression tests to keep the two policies aligned. The reproduced entries distinguish incorrect values, state, metadata and named refusals. Item 35 covers the second answer to what an ended row still owns. Item 36 covers the second answer to when a watch subscribes.

## 1. One question answered more than once

### 1. Which formula can write a container? High, reproduced, named refusal

`P/bindValueRules.ts:23–31` takes the last setting. `P/compileItemTemplate.ts:30–41` also checks the last eligible setting when no gates can change it. `P/compileSelectionField/bindSelectionRules.ts:15–18` rejects **any** candidate writer, even under a fixed conjunction. `P/needsSelection.ts:26–29` sends the following metadata-only addition through selection. `P/compileSelectionField/isFixedConjunction.ts:10–16` already recognizes the fixed case.

```json
{"name":"container-allOf","schema":{"type":"object","$defs":{"t":{"type":"array","items":{"type":"number"},"controls":{"derived":"/s"}}},"properties":{"s":{"type":"number"},"c":{"$ref":"#/$defs/t","controls":{"derived":""},"allOf":[{"title":"a"}]}}},"initial":{"s":1,"c":[4]},"steps":[{"set":["s",2]}]}
```

The recorded model keeps `c=[4]` on both steps. The engine refuses `derivedContainer`. Removing only `allOf` matches, as do the paired item and leaf controls. See `blank.jsonl`, `blank-answers.jsonl` and `blank-report.json` beside this report. A title can therefore change admission. Use the **last effective formula** in reference-priority order over eligible facets wherever the order is fixed. A winning blank disables its predecessor. Keep a conservative test for possible winners where gates or placement can change the order. Reuse this predicate for item roots and the watch decision in item 36.

### 2. Which layout supplies the next name or index? High, reproduced, blocking

`P/resolveRead.ts:66–78` uses the layout returned by `P/resolveRead/utils/readLayoutStep.ts:11–18`, which searches the other types at the address. `P/resolveRead/utils/resolveRelativeCells.ts:43–58` keeps only the child and checks the first type for an array or region. Direct descent in `R/address/readOccurrenceBinding.ts:34–51` then takes the first child at each step. It cannot recover an object child of a later type either. This breaks `A/DETAIL.md:9,19–23` and the common visible read in `S/wave/DETAIL.md:94` and the position contract in `S/DETAIL.md:154`. A fix confined to the array branch leaves the object case.

The following small form also reproduces item 3. Here and below, `n` is a numeric schema. Mount with the given value and context, replace `r` with `[7]` and then set the context to `{step:8}`.

```js
const n = { type: 'number' }
const rows = { type: 'array', items: { $ref: '#/$defs/K' } }
const K = { type: 'object', properties: {
  d: { ...n, controls: { derived: '../../../r/0 + 1' } },
  x: { ...n, controls: { active: '../../../r/0 === 3' } },
  w: { ...n, controls: { derived: '8', watch: ['../../../r/0'] } },
  c: { ...n, controls: { derived: '((../../../@) || { step: 0 }).step' } },
  cw: { ...n, controls: { derived: '2', watch: ['../../../@'] } },
  rows
} }
const schema = { type: 'object', properties: { k: n, rows }, $defs: { K }, allOf: [
  { controls: { active: './k === 0' }, properties: { r: n } },
  { controls: { active: './k === 1' }, properties: { r: { type: 'array', items: n } } }
] }
const value = { k: 1, r: [3], rows: [{ w: 99, x: 1, cw: 88 }] }
const context = { step: 7 }
```

| Only change | Mount `d,x,w` | After replacing `r` | `c` on mount → context change | `cw` after context change |
|---|---|---|---|---|
| As printed | absent, absent, 99 | absent, absent, 99 | 0 → 0 | 88 |
| Reverse `allOf` | 4, 1, 99 | 8, absent, 8 | 0 → 0 | 88 |
| Omit `K.properties.rows`, either order | 4, 1, 99 | 8, absent, 8 | 7 → 8 | 2 |

I repeated the matrix with `r:{type:'object',properties:{a:n}}` in the second fragment, `r:{a:3}` in the input, `../../../r/a` in the three reads and a write of `7` to `r/a`. All four permutations gave the same pattern. A single `d` suffices for the numeric failure.

Give fixed and repeated descent one step resolver that retains the supplying layout and distinguishes a field, a position cell and a missing suffix. On a repeated route that can switch layouts, resolve from the actual origin using a corrected version of `S/utils/positions/walkCell.ts:29–39` (item 5). Test both candidate orders for object and list, on mount and change. `P/bindExpression.ts:31`, `P/bindWatchReads.ts:21` and `P/compileSelectionField/bindConditionReads.ts:24` already share `resolveArgument`. Fix the common route there.

### 3. Does a relative `@` end at the form root? High, reproduced, blocking

`A/utils/buildGraphInput/readExpressionReads.ts:30–33,47–50` leaves a nonleading operator for resolution. `P/resolveRead.ts:62–65` answers it at the root for a fixed climb. Lines 54–55 switch to recursive binding before that decision. Neither `P/resolveRead/utils/resolveRelativeCells.ts:43–58` nor `R/address/readOccurrenceBinding.ts:21–38` resolves that operator against the actual destination. The context is read as an absent key. This breaks `A/DETAIL.md:15,19`. The test at `S/wave/__tests__/reservedNames.test.ts:102–154` covers fixed hosts.

Use item 2 with just `c` and `rows` under `K`, and context `{step:7}`. With `{rows:[{rows:[{}]}]}` both levels gave 0. Only the inner row should give 0. Resolve the operator **after** counting parents per occurrence. Return the root context coordinate as both supplier and subscription anchor when the climb reaches the root, and absence otherwise. Keep literal `%40` distinct. Test `cw` as well as `c` across a context replacement.

### 4. Does a template root represent a row or the interior of a property? High, reproduced, blocking

`S/collect/utils/collectOutcome/orderGateReports/readHolder.ts:27–40` compares the graph with `state.template[at]`. A recursive property can hold its own graph in a distinct instance. `W/observe/observeHandlers/readHandlerRank/findPlacedInstance.ts:26–28` and `R/address/readRegion.ts:14–15` distinguish the maps. In the failing run occurrence 29 had the same template on both sides and different maps. Sorting treated it as a row at position −1. `K/structures/graph/utils/ranks/climbRank.ts:40–44` supplied an absent edge to `A/utils/buildGraphInput/placeRank.ts:14`. The destructure of `authored` threw a `TypeError` instead of delivering reports as required by `S/collect/DETAIL.md:13`.

```js
const obj = properties => ({ type: 'object', properties })
const ref = { $ref: '#/$defs/N' }
const s = { ...n, controls: { visible: '#/go === 1 ? JSON.parse("{") : true' } }
const N = obj({ more: n, s, next: { ...ref, controls: { active: '../more === 1' } }, f: s })
const schema = { ...obj({ go: n, z: ref, m: s }), $defs: { N } }
const build = i => i > 1 ? { more: 1, next: build(i - 1) } : { more: 0 }
const value = { go: 0, z: build(4) }
```

Write `go=1`. Depths 2 and 3 deliver reports. Depth 4 throws. Multiple intentional failures are necessary to reach `S/collect/utils/collectOutcome/orderGateReports.ts:46–53`. Carry the current instance map on the rank walk and share a map-based holder test with handler ordering. Raise the expansion depth in `S/collect/__tests__/reportOrder.test.ts:33` and extend the case at lines 101–112 to the first graph that holds its own instance, and compare the order with a finite expansion. I found no equivalent use of graph identity to distinguish rows and properties in `prepare`. `P/openTemplate.ts:32–50` preserves the region flag and `P/resolveRead/utils/indexParents.ts:17–25` indexes the two kinds separately.

### 5. Is `0` an object key or a list position? High, reproduced, blocking

`P/resolveRead/utils/readLayoutStep.ts:12–17` checks every named child before any list. `S/utils/positions/walkCell.ts:29–39` instead follows the first layout offering a step. `A/utils/finalize/utils/markTrimmedPositions.ts:17–27` marks an address if **any** candidate may trim. `W/publish/readCell.ts:15–22` then uses `W/publish/readCell/isTrimmed.ts:19–23`, which treats any non-array output as a missing list position. These are three different decisions about one visible read (`S/wave/DETAIL.md:94`, `S/DETAIL.md:154`). This is a value error in a form with no recursion.

```js
const K = { type: 'object', properties: { k: n }, allOf: [
  { controls: { active: './k === 0' }, properties: {
    r: { type: 'object', properties: { '0': n } }
  } },
  { controls: { active: './k === 1' }, properties: {
    r: { type: 'array', items: n, options: { omitTrailingEmpty: true } }
  } }
] }
const schema = { type: 'object', properties: {
  rows: { type: 'array', items: K },
  d: { ...n, controls: { derived: '/rows/0/r/0 + 1' } }
} }
```

Mount each input and replace the visible 3 with 7. The engine published the replacement on every run.

| Input and route | `d` at mount and after the write |
|---|---|
| `{rows:[{k:0,r:{"0":3}}]}` | Absent twice in either order. Set only the inactive array's `omitTrailingEmpty` to false and it becomes 4 → 8. |
| `{rows:[{k:1,r:[3]}]}` | Absent twice with the object declared first, 4 → 8 with the array first. Both trim settings give the same contrast. |
| Use `K` itself as root, add `d` with `/r/0 + 1`, mount `{k:1,r:[3]}` | Absent twice for all four combinations of order and trimming. No position cell was allocated. |

Keep the compiled alternatives when both a named child and a row fit. Choose the visible route at execution and use it for subscription rebinding (`S/utils/positions/flushRebinds.ts:27`) and value lookup. Check the trim boundary only for an actual list route. Retain the existing missing-field fallback. Test both shapes, both orders and both trim settings with direct and cell-based paths.

### 6. Which address did the handler write? High, reproduced metadata difference only

`W/request/followInjectionPath.ts:35–55` descends through the first declaration. `W/request/followInjectionPath/readInjectionStep.ts:21–37` and `W/request/readInjectionInput/readInjectionInputKeys.ts:19–41` separately select a region, prefix and item. `W/install/proposeWave.ts:37–50` converts the address to names, `W/install/proposal/stepInto.ts:39–64` routes them by the held container and `W/install/proposal/makeContainer.ts:32–50` chooses the shape of a new one. The recorded touch then uses the earlier validation path.

Use item 2's two gates, change the array item to `{type:'object',properties:{a:n}}` and add `go` with `inject: v => v === 1 ? {'/r/0/a':7} : undefined`. Mount `{k:1,go:0,r:[{a:3}]}` and write `go=1`. The value became 7 in both orders. The touch was `["r","0","a"]` with the number first and `["r",0,"a"]` with the array first. With object key `"0"` both orders used a string. `S/utils/touches/appendInjectionTouches.ts:19–22` formats paths and `K/processes/reflect/utils/outcome/utils/stageRefreshMember.ts:36–37` also formats the relevant writes. I found no value or refresh failure. A future consumer that distinguishes moves by numeric position would get different answers. Choose the corresponding live layout for the declared step and record the coordinate actually applied. Keep future addresses and validation against the wave's starting layout possible. The copy loop can reuse the declared-step lookup while retaining its own enumeration and array-length checks.

### 7. Who owns a hidden name and what value must it keep? High for the duplicate, medium for risk

`S/utils/install/takesProposal.ts:17–29` excludes a held extra key with no live twin. `W/install/protectValue/protectRecord.ts:66–75` tests the same exception by enumerating own keys and finding a live child. `R/readings/ownsName.ts:20–24` checks own presence before `R/readings/isExtraKey.ts:22–26` reads `record[key]`. `takesProposal` calls the latter directly on an arbitrary declared name. `S/utils/install/divideRecord.ts:30–40` likewise checks `source[name]` before deciding whether to clear a hidden field. The relevant own-key requirement is `S/DETAIL.md:167`. Thus absence of an own name and absence of a value can be confused, especially for a name inherited from a prototype.

Keep the snapshot test in `S/utils/install/wasFieldName.ts:12–14` and the additional current test in `W/entry/isReservedInStep.ts:13–14`. They ask about different times. Share the held-record exception with an own-key check, accepting the held record explicitly. Example from `held.jsonl` — open `b` with `b.h={x:1}` while `h` is inactive, inject `/b/h/y=5` and then activate `h`. All four scalar/object and whole/child controls matched. A prototype-name variant was unsupported by the scene tool and supplies no result.

Another part of the same retention decision is repeated at `S/operate/utils/writes/changesNothing.ts:25–28` and `W/install/installProposal/isKept.ts:13–14`. Both require equal own value and no unread portions. A caller replacing a nonempty array must still consider new rows. The handler has its own connected, live and uncut guards at `W/install/installProposal/installField.ts:35–41`. Share the equal-and-readable test and leave those lifetime checks with the callers. Use a hidden row reappearing under a value-equal replacement to test the distinction.

### 8. Which declaration supplies settings? High for the duplicate

`E/structures/blueprint/utils/declarations/selectFacetDeclarations.ts:18–26` and `P/selectFacets.ts:15–22` separately count structural declarations excluding admission copies and apply the sole-shape exception. `K/structures/contract/utils/declarations/readOwnDeclarations.ts:13–15` removes nonlocal hosts before the blueprint count. The graph version applies its host test after counting. `P/compileSelectionField/readSelectedFacts.ts:37–45` asks again whether anything declares a shape. A discriminator input with an admission copy, one real field and a control addressed from its parent exercises the distinction. A new declaration role could let an input widen types and also supply a default. Define eligibility and the real-shape count once on normalized role, host and context facts. Keep the separate question of which edge supplies the address when all real branches are closed.

### 9. Who wins each single setting? High for the duplicate

`P/bindFieldRules.ts:47–58`, `P/bindValueRules.ts:23–29` and `P/bindProjectionOptions.ts:16–25` reduce an ordered fixed list. `R/selections/readSelectedRules.ts:29–40` separately reduces the selected list, including its own test for a blank formula. A shared array definition with `omitTrailingEmpty:true`, an overriding use with `false` and a watch supplied by a third fragment must behave the same when a metadata-only conjunction introduces a selection. An edit that treats `false` as missing in just one reducer would change output length. Keep `orderReferenceSettings` and share the last-present provider for each setting. Resolve paths and attach flags in the respective callers. Preserve independent formula and watch providers.

### 10. Which open way is last? Medium, risk only

`R/selections/comesLast.ts:17–22` reduces only ways whose conditions hold. `W/observe/observeHandlers/readHandlerRank/listOpenWays.ts:24–32` filters but seeds the reduction with `each[0]` even if closed. `R/selections/compareWays.ts:21–25` can reverse static positions using a parent answer. For a definition reached twice around another definition, close the first route, open the second and reverse the enclosing order through a condition. A closed route could still compete for handler rank. I did not prove this ordering combination reachable. Share the reduction over open ways and apply any necessary no-way fallback only after the reduction. Check both selector and handler order on that form.

### 11. Which edge may be compiled here? High, reproduced, named refusal

`P/readBindingFeature.ts:15–21` and `P/compileSelectionField/collectSelectionRows.ts:35–42` separately exempt property shells from the recursive-edge refusal and check each contribution. The fixed route at `P/compileField.ts:88–96` passes `opensSourceRoutes` to `P/readKindBits.ts:19–25`. Selection at `collectSelectionRows.ts:51–54` uses the default, including on a fixed conjunction. I mounted `{go:1,m:[2]}` with `go` a number carrying an idle handler and `m:{type:['object','array'],properties:{a:n},items:n}`. Adding only `allOf:[{title:'a'}]` to `m` changed success into the named `array` refusal. Delegate the common edge checks to `readBindingFeature`. Make the fixed-layout restriction an explicit decision at the type check, retaining the current admission boundary until that case is specified.

### 12. Which rows changed visibility at the trimmed end? High for the duplicate

`E/foundations/utils/projection/omitTrailingEmptyArray.ts:14–15` and `S/utils/outputs/readFormerEnd.ts:17–25` implement the same null-or-empty stopping rule, the latter over an overlay of previous places. `W/observe/observeHandlers/observeEnd.ts:23–34` and `S/commit/utils/listTrimmedItems.ts:26–36` then calculate the same bounded interval independently. With an empty row carrying a handler followed by a value, clear the last value and enable or disable trimming in the same input. Changing one endpoint rule can make a handler see a row the consumer no longer sees. Share the trailing-value predicate and the interval calculation. Keep the historical overlay, the untrimmed `Infinity` sentinel and each consumer's separate notification work.

## 2. Dead or misleading code

The caller evidence here covers product TypeScript under the archived package's `src`. I checked named imports, direct calls and object destructuring. Verification fixtures do not establish a production caller.

**13. `OperationScope.isWrite` is write-only. High.** The entire product search for `isWrite` gives `K/structures/state/types/operationScope.ts:15`, `S/operate/utils/mountState.ts:54`, `S/operate/utils/runOperation.ts:73,99,102,142` and `S/collect/utils/composeDiscardedOutcome.ts:38,48,50,62`. No reader consumes the scope property. The discarded path uses its own local for touches and emission. A new operation would have to set a classification that controls nothing. Delete the property, the three assignments to returned scopes and the accumulator in `runOperation`. Keep the discarded path's local.

**14. Handler report metadata suggests an ordering that no caller uses. High.** `K/structures/state/types/injectionState.ts:26–32,77` and `W/request/invokeFixedHandler.ts:33–40` carry `source.rank` and `source.path` into each write. No consumer reads or destructures either on the source. `W/observe/observeHandlers/orderFirings.ts:20–32` uses the firing's rank and path earlier. `S/collect/utils/collectOutcome/orderGateReports.ts:46–55` reconstructs both from the placed declaration. The failure map stores `rule` in `W/request/reportEntry.ts:26–31`, checks only `known.place` and yields only owner and report at `S/collect/utils/collectInjectionReports.ts:16`. A maintainer fixing item 4 could change these stored values with no effect. Drop the two source fields and the stored failure rule. Keep the rule used to form the key and the firing data.

**15. The alternate layout argument is never passed. High.** `S/utils/install/listFields.ts:8–17` offers a third argument and converts the default local back through the instance map. All six calls use `(state,id)` — `W/install/protectValue/protectRecord.ts:55` and `W/entry/grantField.ts:92`, `W/entry/keepPortion.ts:25`, `W/entry/keepPortion/divideKept.ts:29`, `W/entry/takePortions.ts:30`, `W/entry/proposeRows.ts:40`. The signature implies that callers can choose the layout in this function. Remove the argument and use the supplied occurrence for its content map and local. Keep the region lookup.

**16. Two misleading descriptions of template roots. High.** `P/compileField.ts:43–47` says a template root always has the empty key. Its special case at `P/compileField.ts:103–108` and `P/compileSelectionField/addTwin.ts:24–30` for `parent < 0` in a property region cannot fire. Only `P/compileRoot.ts:55` and `P/compileItemTemplate.ts:42–50` pass −1. `P/compileTemplates.ts:22–26` diverts regions to `P/compilePropertyRegion.ts:35–60`, which creates the named root itself. Its callback at `P/compileChildren.ts:58–64` passes a real parent, and `P/compileSelectionField.ts:27–29` forwards that parent. Simplify both key tests to `parent < 0`. Correct the array-only description of `compileTemplates.ts:9–14` as well. `P/resolveRead/utils/climbUnits.ts:3–5,16–19` describes leaving through an array, while `P/openTemplate.ts:45–51` sets `unit.array` to the property's parent for a region. The two callers are `P/resolveRead.ts:52` and `P/resolveArgument/bindKeyRead.ts:31`. A change based on those comments can insert an extra ancestor into exactly the reads in items 2 and 3. Name the field for the enclosing parent coordinate and document the row and region cases. The root unit uses −1 at `P/compileRoot.ts:38–40`.

**Scope of the caller search.** Step 02 `DESIGN.md:123` leaves two deliberate test interfaces open. `S/operate/utils/mountState.ts:35–40` and `S/operate/utils/openForm.ts:26–30` pass no instrument. `K/__tests__/captureForm.identity.test.ts:219–234` supplies one. `K/processes/translate/utils/inputs/settleFieldNodeValue.ts:31–44`, `K/processes/translate/utils/inputs/settleFieldNodeItems.ts:41–47` and `K/processes/translate/utils/inputs/settleFieldNodeSubtreeReset.ts:17–19` pass numeric references. `S/operate/utils/readTarget.ts:23–32` also resolves segments for fixtures such as `S/operate/utils/__tests__/hiddenListEdits.test.ts:83,117` and the probes here. These are used verification paths. Keep those callers visible when deciding their eventual location.

## 3. Placement and exports

**17. Two consumers bypass a declared entry point. High.** `A/utils/buildGraphInput/buildEdge.ts:4,10,74` and `B/buildNodes/utils/children/rebindNode.ts:6–7,56` import the internal `copyDeclarationEvidence` file across the blueprint boundary. `E/structures/blueprint/DETAIL.md:27–31` disallows that import. `E/structures/blueprint/index.ts:4` already exports it, used by `B/buildNodes/utils/declarations/copyBlueprintDeclarations.ts:2,20`. Both offending files already import types or functions through that entry point. Add this name to those imports so a move of the evidence store stays local. This is a placement finding, separate from the four direct reads in item 37.

**18. Paths hide which callers own three groups of helpers. High.**

- `P/compileSelectionField/reachExternal.ts:10–16` has one outside caller, `P/resolveRead/utils/bindOuterRead.ts:2,11`. Selection never calls it. `P/resolveArgument/bindKeyRead.ts:8–9` also reaches below `resolveRead` for `bindOuterRead` and `climbUnits`, which `P/resolveRead.ts:14,16` imports. Keep the external chain under its actual binder and place the two shared operations with argument resolution. The missing-key fallback and the ordinary descent then share the same climb boundary.
- `W/install/proposal/makeContainer.ts:9,48–50` reaches into `W/request/followInjectionPath/readInjectionStep.ts:15`. That helper, `W/request/followInjectionPath.ts:10` and `W/request/invokeFixedHandler/expandVirtualWrite.ts:9` take their coordinate type from `W/request/readInjectionInput/readInjectionInputKeys.ts:5`. Put the declared-step lookup with the other address operations owned by the wave and move the coordinate type to the wave's types. A change to the validation walk should be visible to the proposal reader.
- `W/observe/observeHandlers/readHandlerRank/findPlacedInstance.ts:10,26` exports both a rank search and the holder test used by `readInstalledRanks.ts:7,17` in that directory. Item 4 supplies a second owner for the test. Put the map-aware test in `S/utils` so collect and wave can use it without a sibling-internal import. Keep the rank search in wave.

**19. Internal exports without importers. High.** `S/utils/install/shiftTemplates/takePortion.ts:21,37,53,56` exports both the recursive field helper and `takeRow`. Only `takeRow` is imported, at `S/utils/install/shiftTemplates.ts:14,33`. Rename the file for `takeRow` and make `takePortion` private. The package-wide symbol search also found only same-file type uses for `GateWays` (`A/types/compileUnit.ts:29,77`), `ChosenWays` (`A/types/templatePlace.ts:68,84`), `ContributionBinding` (`A/utils/buildGraphInput/buildContribution.ts:22,50`), `BoundTemplate` (`P/bindTemplateRoot.ts:23,45`), `OpenedTemplate` (`P/openTemplate.ts:11,29`), `DeclarationPlace` (`P/findRootSite.ts:9,28`) and `HeldPlace` (`S/collect/utils/collectOutcome/orderGateReports/readHolder.ts:10,25`). Remove those export modifiers to keep their shapes local. I would keep the mutually dependent pair in `R/readings/readKeptValue.ts:16–34` together. `S/operate/utils/verbs/readVerbItem.ts:16` needs the row's own value while `S/collect/utils/inactive/updateOwnerEntries/readBlock.ts:5` needs the field portion.

I found no unused **changed module entry-point** name or organ importing its owner's direct child in the resolved product import edges. Neither statement covers dynamic lookup. The two blueprint imports in item 17 cross a separate module boundary.

## 4. Ten functions to split first

The ranking reflects how many decisions a reader must keep in mind to change one rule. Confidence is high for the control flow and effects in each row, medium for the proposed seam. Keep the named coordination function in each case. Place extracted helpers beneath the unit they serve.

| No. | Function and lines | What makes the next change risky | Smallest useful split |
|---|---|---|---|
| 20 | `P/bindTemplateRoot.ts:41–113` | While constructing the cache key, a nested map allocates questions, picks first and last ways for different purposes and populates the rebind table. A key simplification can silently change what gets rebound. | Produce the bound declarations and their normalized descriptors in one pass. Derive the key from those descriptors and layout order without adding questions or mutating bindings. |
| 21 | `W/install/proposal/stepInto.ts:32–115` | A lookup can replace the node's edit, open a closed property and decide field versus container ownership. Missing row, whole value and an existing edit all terminate differently. | Separate deciding the current container and layout from opening a property and recording its named or row edit. Retain distinct missing and whole results. |
| 22 | `W/entry/grantField.ts:38–94` | It consumes a parked write before choosing the readable value, classifies a default, journals it, and divides hidden portions. Changing precedence can clear hidden children or propose rows twice. | Have the value decision return the chosen value, claim and default outcome. Apply the journal and object/list effects once after that decision. |
| 23 | `P/resolveRead.ts:36–90` | It selects an origin, crosses units, detects context, chooses a layout, allocates a cell and binds an external. Early returns skip later address semantics in items 2, 3 and 5. | Separate the origin and typed descent decision from allocating cells and external bindings. Use that decision for fixed and repeated reads. |
| 24 | `S/operate/utils/runOperation.ts:58–153` | Each input updates a different subset of flags and lifetime lists. First arrival, unchanged input and later relocation share the same variables. | Return the effects of dispatch at lines 75–104 as one result. Keep lifetime reconciliation and construction of the operation scope in the caller, using the original operation number. |
| 25 | `S/operate/utils/inputs/merge/collectMergeWrites.ts:37–106` | One key can generate both a visible write and several hidden writes. Whether a patch overlays a record or recurses depends on which layout owns the key. | Resolve a key to an extra, a live field or a virtual group before collecting its shown and alternate portions. Keep the missing-container replacement at the outer level. |
| 26 | `S/collect/utils/inactive/readInactiveWork.ts:20–49` | Despite the read-like name, this function schedules paths for arrivals, reorders, flips, hidden writes and relocations. Each source has different lifetime evidence. | Split candidate and relocation paths from hidden-source and flip paths. Name the eligibility test for each stream, including when an ended occurrence is excluded. |
| 27 | `S/collect/utils/collectOutcome.ts:46–95` | Building a result also updates the reading cache, compares prior lifetimes, attributes sources and orders conflicts. A late change to the cache update can alter the report's declaration. | Capture previous and current reading together, classify changes from that pair, then update the cache in one named operation before ranking reports. |
| 28 | `S/commit/utils/rebuildOutputs.ts:23–71` | The three results of `repairOutput` interact with identity reuse, private solved values and journaled publication. Solved state must be synchronized even on a publication early exit. | Extract the decision to keep or replace a repaired output and the update of the reader's private copy. Leave the publication comparison, trim notices and journal together, in that order. |
| 29 | `B/effectiveSchema/utils/apply/applySchemaContribution.ts:62–114` | A keyword dispatch also deduplicates required names, appends conjunctions, records ownership and handles presentation collisions. A new list-valued keyword can unintentionally share caller arrays. | Extract the required-name union and owned-array assignment used by `required` and `allOf`. Keep their different ordering and duplicate policies explicit. |

## 5. Conditions that save work

I used `K/structures/graph/utils/hasHandlers.ts:3–12` as the standard. It names the reason, incremental call counts and comparison. `S/operate/utils/writes/beginOperation.ts:16`, `W/install/installRequests.ts:15` and `S/commit/utils/rebuildOutputs.ts:48–56` are its three consumers. The last also controls retention of a private solved copy. Step 02 `DESIGN.md:132` covers all three. The idle-handler comparison is in `E/__tests__/unanswered-areas/unrelatedDeclarations.workload.test.ts:26–27,51–60`.

The counts below are from existing records. I ran no benchmark. “No paired test found” means the searched tests do not force the conservative path on the same input and compare the resulting behavior. It leaves ordinary behavior and workload coverage intact. Several local checks have evidence in `step-02-one-pass-end/report.md` from an earlier revision. That experiment switched nine marks together.

**30. Restarting admission by identity. High for the second walk, medium for missing evidence.** `P/readAdmissionFeatures.ts:10–12` first tries edge identity. `P/readAdmissionFeatures/walkBindings.ts:34–45,50–66` restarts by key on a reference or cycle. A late reference can revisit nearly the entire declaration tree. `A/utils/compileGraph.ts:11–12` still calls `compileRoot` once. `A/DETAIL.md:83` describes a single preliminary walk. Say that there can be two scans, record visits for a flat form and a late reference, and compare admission and graph against the always-keyed walk. If one traversal is contractual, use the keyed walk from the start. This is a scan-count discrepancy, with no observed double compilation.

**31. Ancestor searches. Medium.** `P/compileRoot/bindCoordinates.ts:10–11` and `P/bindInjectionDeclarations.ts:41,55` set `hasDefaultAround` and `hasHandlerAround`. `W/entry/readEntryDefault.ts:18–24` and `S/utils/cells/markChanged.ts:18` skip climbs. `A/DETAIL.md:69` names the optimization and gives 1,184 extra calls at 64 rows. `step-02-one-pass-end/marks.md:34–35` separates the older root-wide measurements, +1,184/+6,696 for defaults and +320/+1,280 for container handlers on load. Those numbers describe different marks. A missing descendant template can silently suppress a fallback or handler. Record each present mark's own count and add an independent all-templates-on comparison with nested rows and shared regions. The earlier mutation and combined comparison give useful partial coverage.

Two nearer caches skip the same kind of upward traversal. I found no paired forced walk or retained individual counts for either.

- `S/utils/install/createContainers.ts:15–34` and `W/install/installFormula.ts:24–26` reuse `containersAt` until source or input revision changes (`S/utils/cells/markSource.ts:14–17`, `S/operate/utils/writes/beginOperation.ts:15`). `S/DETAIL.md:125` names the stale-parent failure. Count parent visits and compare an always-recheck run after changing an outer object to null, writing below it and discarding an input.
- `A/utils/finalize/utils/markProduced.ts:18–43` limits the containers considered by `S/utils/outputs/isOutputRead.ts:17–35`, which also memoizes ancestor results per pass. If a supplier is omitted, a new reader can see stale output. Separately compare all containers eligible and ancestor memoization disabled. Count reader checks for first entry and rebind beneath a shared region. See item 39 for the lifetime of this cache.

**32. Lists whose end can hide a handler. Medium.** `P/bindInjectionDeclarations/markHidingLists.ts:10–24` filters to trimmable lists with a row handler. `S/utils/outputs/noteUnseen.ts:32` and `W/structure/selection/updateSelectedEnd.ts:16` skip observation elsewhere. `S/wave/__tests__/waitingHandlers.test.ts:374,398,453` and the earlier removal experiment cover loss of notifications. I found no current count or forced comparison with all list ends tracked. Record end observations saved and compare calls, order and writes with the same selection toggles and a discarded edit. An index incomplete only for a tuple prefix can otherwise leave the last handler stale.

**33. Comparing only possible layout changes. Medium.** `A/utils/finalize/utils/listLayoutChoices.ts:15–25` filters coordinates. `S/utils/instances/recordArrivals.ts:19–23` can skip recording shifted occupants and `W/entry/firstReading/hasSameLayout.ts:35–45` checks only those coordinates. `S/wave/DETAIL.md:102` explains the skip. I found no count or paired full-layout comparison. A newly introduced layout source could be missing from the filter, making an arriving row see the wrong first value. Count occupant records and comparisons saved. Force recording and compare all relevant field and selection coordinates for front insertion, tuple promotion and opening a nested property.

The related position notification rule at `S/utils/positions/notifyItems.ts:22–39` walks the smaller of the edited interval and the watched keys, then skips unchanged row ids. `S/utils/positions/flushRebinds/utils/applyWatchChanges.ts:22` names the empty-bucket shortcut. The loop bounds lookups by `min(to−from, watch.size)`. I found no retained comparison with all watched positions checked or saved-lookup measurement using `watchLookups`. Force the full check for sparse and dense watches across front edits and same-size replacements. An overbroad skip leaves a cell subscribed to the old row.

**34. Blueprint shortcuts and expression copying. Medium.** Two stages need separate evidence.

- `B/compile.ts:53–57,84–86,119`, `B/buildNodes/utils/declarations/collectDeclarations.ts:137–140` and `B/buildNodes/utils/nodeTypes/resolveNodeTypes.ts:30` use `hasChildTargets`, `hasExpressions`, `hasWatch` and `isBranchless`. Step 02 `DESIGN.md:136` explicitly leaves the counts open. `B/__tests__/blueprint.child-targets-differential.test.ts:24,37–38` forces the first. `E/__tests__/blueprint.branchless-differential.test.ts:27–29,53–56` and `E/__tests__/blueprint.branchless-differential.scaling.test.ts:49–51,76–90` force the other three together. Record each saved pass or visit count and link the tests from the decisions. Force each flag separately so a missed watch cannot be hidden by also forcing expression compilation.
- `B/compileBlueprintExpressions/compileBlueprintExpressions.ts:67,89` and `B/compileBlueprintExpressions/utils/mayWriteArguments.ts:38–46` let `A/utils/buildGraphInput/buildExpression.ts:23–25` skip `A/utils/buildGraphInput/buildExpression/lendArguments.ts:19–22`. The cost argument and limits are in `B/compileBlueprintExpressions/DETAIL.md:37–39`. Its `__tests__/mayWriteArguments.test.ts:22–60` tests classification and `A/utils/__tests__/buildExpression.test.ts:8–25` checks reference handling. I found no count or comparison of **read-only** evaluations with mandatory copies. Record list elements copied for a length reader per row and compare values and retained inputs for the same safe expressions. Maintain the documented callback caveat.

`opensSourceRoutes` changes admission, `depthLimit` changes acceptance, and dynamic placement resolves ranks unknown at compile time. They cannot be switched on indiscriminately as equivalent performance paths. The `trims` bit in item 5 is also semantically consequential in this revision.

## 6. Contracts, prevented failures and overlapping documents

The value and report violations are shown with their competing implementations in items 2–5. In particular `S/DETAIL.md:154` promises the visible value at a position reached through the actual ancestor, and `S/collect/DETAIL.md:13` promises declaration order equivalent to expansion. In the latter case even the ordered list is lost. The named refusals in items 1 and 11 are scope differences. Item 30 covers the preliminary walk. The following entries finish the contract comparison.

### 35. An ended row retains an unplaced object. High, reproduced, blocking contract

`S/DETAIL.md:172` explicitly rules out retaining any caller value in a freed row until reuse. `S/utils/install/shiftTemplates.ts:33–51` transfers a tuple row to a different template. `S/utils/install/placePortion.ts:46–58,80–82` stores the portion without a destination in `unplaced`. `S/utils/instances/retireItem.ts:46–51` marks the id ended. `S/operate/utils/operate.ts:82–83` calls `S/operate/utils/releaseEnded.ts:11–23` after collection. That loop clears the other value columns and omits `unplaced`. The reuse initializer at `S/utils/instances/instantiate/utils/initializeOccurrences.ts:81` clears it too late for a list that stays empty.

Start with `S/utils/__tests__/takePortion.test.ts:11–45`. The list `l` has a prefix object declaring `o.p` and a tail object declaring only `k`. Load `{l:[{o:{p:1,z:2}}]}`, insert `{}` at index 0, then replace `l` with `[]`. After the third operation the free range beginning at 9 had size 2 and `state.unplaced[9].fields.get('o').own` was still `{z:2}`. Clear `state.unplaced[id]` in `releaseEnded`. Extend the free-column assertion in `S/operate/utils/__tests__/endedLifetimes.test.ts:158–195` with this prefix-to-tail transition. It already lists the column but its homogeneous rows never fill it. Check the same release after an error following close (`S/operate/utils/discardInput.ts:27`).

### 36. An observable blank still installs a watch edge. High, reproduced, blocking contract

`A/DETAIL.md:99–105` separates remembering the formula declaration from subscribing when it can write. `A/utils/buildGraphInput/readControlFacets.ts:59–69` represents the blank by an object so it can be remembered. `P/bindFieldRules.ts:53–58` tests writability. `P/compileSelectionField/bindContributions.ts:22–37` checks whether that object exists and `P/compileSelectionField/bindSelectionRules.ts:19–33` installs the watch in the candidate reads.

Compile `{type:'object',properties:{s:n,b:{...n,controls:{derived:'',watch:['/s']},allOf:[{title:'a'}]}}}`. I observed `graph.key=['','s','b','@']`, `graph.reads[2]=[1]` and `graph.selections.get(2).initial.isDerived=false`. The reverse index can schedule an unwritable formula every time `s` changes. Keep the blank's identity and public watch values. Test for a possible effective writer before binding computational watch reads, using item 1's fixed-case decision. Extend `E/__tests__/blankFormulaEffects.test.ts:13–43` with the selected route and assert the absence of the read edge as well as the public value.

### 37. Four graph compiler files inspect the blueprint. High, nonblocking by direction

`A/DETAIL.md:13` reserves dereferencing `authored` for the adapter, reflection and supplied functions. This boundary is broken. The next change to authored gate filtering or rank representation must currently change both sides. The smallest additions to `buildGraphInput` are these.

| Graph consumer | Fact or operation to supply |
|---|---|
| `P/bindTemplateRoot.ts:57–63,77–81` | Supply normalized retained own gates with stable identities, authored path and polarity. Use the existing `A/utils/buildGraphInput/readRank.ts:7–8` for rank depth and suffix. |
| `P/bindTemplateRoot/utils/listRootWays.ts:82–87` | Pass down the existing rank reader to compare depths when splitting a bare reference and its overlay. No new order array is needed. |
| `P/bindTemplateRoot/utils/listBareReferences.ts:20–35` | Compute a bare-reference flag in `A/utils/buildGraphInput/buildContribution.ts:59–72` when the only schema key is `$ref`. Keep the existing exclusion for an address with a ranked use. |
| `P/bindTemplateRoot/utils/createOwnQuestions.ts:35–46,73–77` | Let `A/utils/buildGraphInput/buildGates.ts:29–50,58–60` filter unconditional gates once and associate each retained gate with its normalized input. Pass answer replacements by that identity. Let `A/utils/buildGraphInput/buildEdge.ts:62–90` reconstruct authored gates in `rebind`. |

This removes the positional join between two separately filtered lists. A literal unconditional `active:true` before a negated own condition under a recursive property is a useful control. Preserve layout identity and the separate edge and node copies in `rebind`. If the document enumerates adapter callbacks, include `orderHandlerNames`, consumed at `P/bindInjectionDeclarations.ts:29,62`.

### 38. Gate sharing is described in two incompatible ways. High, stale description

`A/DETAIL.md:25,95` make the prerequisite list, distance and polarity part of decision identity. Line 73 describes the current rule. `P/compileSelectionField/getGateRegistry.ts:13–17` chooses a host slot. `P/compileSelectionField/nameGate.ts:9–12` uses kind and authored path or the question index. `P/compileSelectionField/bindGateOccurrence.ts:43–57` collects ways separately and `P/compileSelectionField/bindGateWays.ts:17–28,39–42` joins alternative prerequisite lists. Restoring the older key would duplicate a condition reached by two open paths. Keep line 73 as the definition. Retain the distance and polarity requirements for resolving the host and binding each way. I found no evidence that closing one way suppresses a condition still reachable by another.

### 39. Descriptions of routing, request timing and cache lifetime have drifted. High, stale descriptions

- `S/wave/DETAIL.md:116,135` distinguishes forms with and without conditions when describing record splitting. `S/utils/instances/installInitial/installInitialContents.ts:32–53` queues a particular receiving selection or supplied conditional child. `S/utils/install/receiveObject.ts:29–41` can also enqueue a receiver. `W/entry/divideLoaded.ts:29–42` decides whole versus divided storage. A condition in a sibling cannot classify this record. Describe the local receipt and `ownRecords` invariant. Preserve the reason for setting the marker on a new record.
- `S/DETAIL.md:107,158` frames direct gates and reference compilation around whole-form checks and condition-free forms. `A/utils/compileGraph.ts:11–12` has one compiler. `P/compileField.ts:64–94` selects locally and `P/isReferenceEdge.ts:18–33` checks the ancestry of the unit. Refer to the local shell rule and the two intentional admission exceptions in `A/DETAIL.md:29,83`. The named `ref` fallback still exists.
- `S/DETAIL.md:127,129` attributes an end check to every derived request and the overlong test to `installRequests`. `W/install/installRequests.ts:15–18` checks ended ids only on the direct path. `W/install/proposeWave.ts:33–45` first folds requests into one proposal before any installation. `W/install/installFormula.ts:22–23` tests the overlong list. Describe the two times when a request is consumed. I found no example of an ended id writing after reuse. A blanket check in the proposal could wrongly suppress a write valid when it was observed.
- `S/DETAIL.md:159,200` says commit builds remaining outputs and only `drainOutputs` shares ancestor results. `W/publish/drainOutputs.ts:17–23` does share them, but so do `W/observe/observeHandlers.ts:31–34` with `W/observe/publishUnseen.ts:21–22`, `W/settleWaves.ts:49` and `S/commit/utils/rebuildOutputs.ts:28,48–50`. Handler observation can publish a container before commit. State the useful invariant that each map lasts for one pass with stable registrations. I saw no map reused after a registration change.
- `S/DETAIL.md:194` points unsupported shapes to `refuseUnsupported`. Its only product callers in settle are index checks at `S/operate/utils/inputs/insertItem.ts:44` and `S/operate/utils/inputs/removeItem.ts:26`. `A/utils/createCalculator.ts:54` returns a named unsupported result for graph admission. Separate the two failure channels so a maintainer does not add a runtime exception for an unsupported declaration.

### 40. Repeated rules have multiple maintenance sites. High for overlap, medium for the choice of owner

These passages repeat the same decision across documents. Keep the rationale at the implementing boundary and link from the other document. Preserve the additional facts listed here.

| Repeated decision | Locations | Keep |
|---|---|---|
| First observation of a formula with a supplied value records arguments without executing it. Throwing rules retry on the next input. | `S/DETAIL.md:131,164` and `S/wave/DETAIL.md:36` | Wave owns observation and retries. Settle keeps the ended-row exclusion and failure defaults. |
| Unknown object keys survive, absent list positions report a failure, other entries still apply and cyclic returns fail as a whole. | `S/DETAIL.md:69–73` and `S/wave/DETAIL.md:32` | Wave owns validation versus application. Settle keeps the one-report-per-callback ordering. |
| A repeating template and its descendants are limited to 512 active levels from the root. | `A/DETAIL.md:65`, `S/DETAIL.md:122` and `S/wave/DETAIL.md:154` | Prepare owns identifying repetition. Settle owns the limit and discard rule. Wave can link to the limit and retain its live-field count. |
| Declaration failures and conflicts are delivered in authored order. | `S/DETAIL.md:29` and `S/collect/DETAIL.md:13` | Collect owns ordering, including the expanded-reference example. Settle keeps candidate selection. |
| The recursive property stays in the enclosing graph and its children live in the region. | `A/DETAIL.md:39,45–53`, `S/DETAIL.md:11–15` and `S/wave/DETAIL.md:11` | Prepare owns template identity. Settle owns the two maps. Wave keeps the opening and snapshot timing. |
| An address continues across a change of visible type. | `S/DETAIL.md:27` and `S/wave/DETAIL.md:147` | Wave owns continuity of stored portions and observation. Settle keeps publication consequences. |

## Coverage and limits

I used a single archive of `1228fe9d4` with the checkout's dependency link. I read the requested repository and package guidance, the project rules, the step README and design section 9, the one-pass report and the relevant earlier measurement table. I reviewed the four present `DETAIL.md` files including the stated failure examples. There is no `S/commit/DETAIL.md` at this revision. I used `S/commit/INTENT.md:13–24` and the commit obligations in `S/DETAIL.md:51,159–172`. I found no further specific counterexample to the stated prevented failures in the inspected paths. A stale explanation is identified separately from a reproduced violation.

The range contained 584 surviving changed paths and 43 deletions after excluding tests. I surveyed those paths and used a syntax-tree search of 1,798 TypeScript and TSX files under the archived package’s `src`, excluding double-underscore directories, for static imports, exports, calls, assignments and branching. I traced the implicated functions and checked callers and relevant tests by text search. I did not read all changed files line by line, all deleted predecessors, every test or benchmark, generated output, dependency internals, other packages, the later item 7 changes or the main checkout's working sources. The structure scan does not establish full type resolution or absence of cycles.

For direct checks I used `compileForm` and `createEngineState` from `S/operate/utils/__tests__/fixtures/createEngineState.ts:12–28` and `operate` from `S/operate/utils/operate.ts:42–46` in a single Node process per small probe. The observations refer to `state.published[0]`, reports, touches, or the named internal columns. The schema snippets show the inputs to those checks. They do not require building the model. The two archived comparison reports cited above cover the five served formula controls, one named refusal and four held-value controls. I did not rerun the model after the hold, change product files, run a suite, reproduce timing counts or assess the pending patch.
