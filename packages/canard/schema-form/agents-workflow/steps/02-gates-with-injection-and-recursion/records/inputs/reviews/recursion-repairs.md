> 대상은 앞부분이 `4c9d1eb1a..c683b607e`, 뒷부분이 `bc0d66025..21e32e6dd`입니다. 지적 1에서 3은 `5e8771308`, 4는 `2bdbd9d0c`, 6은 `3346d9c82`, 7은 `ae4521e50`에서 고쳤습니다. 5는 `prepare`의 계약에 적은 한계이고, 8은 [03으로 넘어온 일](../../../../03-remaining-features/CARRIED-OVER.md#타입-충돌을-언제-다시-알리는지-정합니다)입니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# The answers to the two reviews of item 7: `4c9d1eb1a..c683b607e`

## Verdict

**Blocked at `c683b607e`.** Four findings give a wrong value or another value than the step branch, and one leaves its cost standing. Three of the four come from one commit, `7bd393ef1`, the largest change of the range. It also changes forms that have neither a condition nor a recursion.

| | Finding | Since | Judged by | Repair |
| --- | --- | --- | --- | --- |
| 1 | Branches of `oneOf` or `anyOf` without a tag merge with other ways to the same definition | `7bd393ef1`; partly `4c9d1eb1a` or earlier | step branch `2708be631` | tried |
| 2 | The order of two declarations is asked and not used where every declaration always applies | `7bd393ef1` | model | tried |
| 3 | The first rank of a merged declaration is lost: order of keys, type of a field in conflict, `isNullable` | `7bd393ef1` | the same levels written out, step branch | none tried |
| 4 | A written value is lost where a number or a list becomes a recursion in the same input | `4c9d1eb1a` or earlier | model | tried |
| 5 | With something written beside the reference, one row still costs far more than what changes | known to the commit, not to the documents | calls | none tried |

The two places the coordinator named (the count of the loop report, the question of a row below a list with its own `active`) are left out as asked.

| Answer | Holds? |
| --- | --- |
| `eaeeb4e9a` handler of the last declaration | Repairs its cause. Finding 2 brings a wrong handler back by another way. |
| `330a2a3bd` attribution | Holds. In the 700 pairs, 942 attributions of calculated fields differ from the step branch, all from none to `automatic`. |
| `c0070d49d` flags | Holds in all pairs. |
| `7fe60cb2c`, `f02a2a0b6` order of keys | `f02a2a0b6` holds. `7fe60cb2c` held until `7bd393ef1`: finding 3. |
| `7bd393ef1` one condition per host | The conditions hold: 830 of 859 forms equal the model, 28 are refused as `array`, and the one that differs is finding 4. The merge of declarations that came with it does not hold: findings 1, 2, 3 and 5. |
| `33cbb651b`, `95ee04858` depth | Hold, with one edge below. |
| `8909c29d0` compile time | Holds: 842 compiled results are identical. |
| `c78eed71d` four rules | Three are seen when broken in another way, the fourth break changes no value. |
| `3e3a614d2` comparison | Slightly weaker in one point, below. |

Paths below start at `packages/canard/schema-form/src/core/engine/processes/calculate/processes/`; `P/` is `prepare/utils/compileGraph/utils/`.

## Blocking

### 1. Branches without a tag merge (run)

```json
{"type": "object", "properties": {"a": {"type": "number"}},
 "$defs": {"D": {"type": "object", "properties": {"x": {"type": "number", "default": 2}, "y": {"type": "number"}}}},
 "oneOf": [{"properties": {"p": {"type": "array", "items": {"$ref": "#/$defs/D"}}}},
           {"properties": {"p": {"type": "array", "items": {"$ref": "#/$defs/D"}}}}]}
```

Load `{"a": 1, "p": [{"y": 1}]}`. `2708be631` and `7fe60cb2c` give `p = [{"y": 1}]`; `7bd393ef1` and `c683b607e` give `p = [{"x": 2, "y": 1}]`. With a title beside both references, with inline branches or with two equal definitions the reviewed code still gives `[{"y": 1}]`, so one schema has two answers. A formula and `visible: false` on `x` behave the same way.

The other direction loses a value: `p` is a list of `B`, `B = {$ref: D}`, `D.y` has the default 3, and two `anyOf` branches bring a list of `$ref D`. Overwriting with `{"p": [{}]}` gives `y = 3` on the step branch and nothing now.

**Extent.** 600 forms without a condition around a declaration and without a recursion ([plain.jsonl](plain.jsonl)), against `2708be631`: 129 differ in values, flags, required marks or misfit reports. 44 of them differ at `4c9d1eb1a` already, where the definition of the list itself merges (`p = $ref R`, `R` a list of `$ref D`); 85 are new with `7bd393ef1`. The field schemas (`jsonSchema`, `isNullable`, misfits) differ in 197 forms, 96 of them at `4c9d1eb1a` already ([plain-schemas.txt](plain-schemas.txt)). The model refuses `oneOf` without a tag, so no answer table can show this.

**Cause.** `P/selectFacets.ts:15-22` gives an alternative its settings only when it is the sole declaration, and a conjunction always. `P/bindTemplateRoot/utils/listRootWays.ts:38` and `:60` make one declaration of all ways to one address, and the context of its last way decides for all.

**Repair, tried** ([repair-alternatives.diff](repair-alternatives.diff)): a conjunction and an alternative never become one declaration, and neither do two alternatives unless a tag chooses between them. Two stand for any number, so a recursion inside branches does not grow. With it no form of the 600 differs in values, flags or reports, the field schemas differ in 14 (`isNullable` in the three I looked at, finding 3), and the answers of the model stay equal. I did not measure its cost.

**Also changed.** Two `allOf` pieces that bring one definition list its fragments once in the `jsonSchema` of a row, where they were listed twice. It says the same, but it is visible; decide it on purpose.

### 2. The order across a tag is not used (run, against the model)

`allOf` brings `p` as a list of `$ref D` and then as a list of `$ref E`; branch 0 of the tag `kind` brings the list of `$ref D` again. `D.x` has the default 2, `E.x` the default 3. Overwrite with `kind` 1 and `p: [{"y": 1}]`: the model gives `x = 3`, the engine 2. With handlers on `y`, the one of D runs where that of E should: `/out` is 11 for 21. Three of 132 forms differ ([order-across-a-tag.answers.jsonl](order-across-a-tag.answers.jsonl)); all 132 are equal at `7fe60cb2c`.

**Cause.** The row asks its place for the order and gets the right answer. `P/compileSelectionField/bindSelectionPlan.ts:59` takes a field as fixed when none of its declarations has a condition, and then never reads that answer. Since the merge, D applies always and only its order changes.

**Repair, tried** ([repair-order.diff](repair-order.diff)): the field is conditional also when the place decides an order. All 132 are equal.

### 3. The first rank of a merged declaration is lost (run)

Rows brought by `allOf: [D, E, D with a title, D]`, without a condition. D declares `y, x, n`, E declares `x, y, n`, and `n` refers to its own definition. Load `p: [{"x": 1, "y": 2, "n": {"x": 1, "y": 2, "n": {"x": 3, "y": 4}}}]`:

- written out: `[{"y":2,"x":1,"n":{"y":2,"x":1,"n":{"y":4,"x":3}}}]`
- recursion: `[{"y":2,"x":1,"n":{"x":1,"y":2,"n":{"x":3,"y":4}}}]`

Four of 528 orders differ ([key-order.jsonl](key-order.jsonl)); the two I replayed are right at `7fe60cb2c`. Three of the 950 random pairs differ in the same way (`twin/179`, `twin/545`, `twin/5187`).

**The same loss in other facts.** In `twin/746`, with its levels written out, a field that D declares as an object and E as a list is an object on the step branch and a list now, and the conflict is reported at `#/$defs/D` instead of `#/$defs/E/properties/n`. The `isNullable` differences left by the repair of finding 1 look alike; I have not traced them.

**Cause (read).** `P/bindTemplateRoot.ts:58` and `:90` take the first way by rank. Below a merged declaration the rank is that of its last way, so one level further down "first" is wrong.

**Repair, not tried.** A root declaration carries its first and its last rank; the layout, the type and the names go by the first, the settings by the last.

### 4. A written value is lost where a field becomes a recursion (run, against the model)

```json
{"type": "object", "properties": {"b": {"type": "number"}},
 "allOf": [{"controls": {"active": "./b === 1"}, "properties": {"p": {"$ref": "#/$defs/D"}}},
           {"controls": {"active": "./b !== 1"}, "properties": {"p": {"$ref": "#/$defs/E"}}}],
 "$defs": {"D": {"type": "object", "properties": {"x": {"type": "number"}, "g": {"type": "number"}, "n": {"$ref": "#/$defs/D", "controls": {"active": "../g === 1"}}}},
           "E": {"type": "object", "properties": {"g": {"type": "number"}, "n": {"type": "number"}}}}}
```

Load `{"b": 0, "p": {"g": 1}}`, merge `{"b": 1, "p": {"n": {"g": 2, "x": 7}}}`. The model gives `p = {"g": 1, "n": {"x": 7, "g": 2}}`, the engine `p = {"g": 1}`. 24 of 96 forms differ ([lost-value.answers.jsonl](lost-value.answers.jsonl)): `n` was a number or a list, and the value comes with the input that opens the recursion. The same levels written out are right in all 96. It is older than this range; the earlier reviews missed it.

**Cause.** `settle/utils/install/installValue/installAlternateLayouts.ts:46` hands the portions of a value to the children of the other layouts of an address. A recursive property that has not opened has no children yet.

**Repair, tried** ([repair-lost-value.diff](repair-lost-value.diff)): open it before the portions are handed out. All 96 and the random forms are equal. I did not stop inputs on it.

### 5. A row with something beside the reference (run)

Calls for one row more; the number of changed occurrences is the same at every k:

| k | 2 | 4 | 8 | 16 |
| --- | --- | --- | --- | --- |
| pieces, bare references | 4,411 | 5,253 | 7,441 | 13,833 |
| pieces, `title` beside each reference | 4,467 | 6,603 | 16,779 | 78,219 |
| the latter at `4c9d1eb1a` | 4,767 | 9,711 | 41,175 | not run |

From k = 8 to 16, `matchesGate` grows from 2,691 to 16,491 calls, close to the third power. The answers of the k references each go through k lists.

**Is the reason for the exception right? Yes.** I removed the exception and asked the model about 420 forms with a default beside a reference: 120 went wrong, and 8 more of the 859 random forms. With the exception all 420 are equal ([beside-a-reference.answers.jsonl](beside-a-reference.answers.jsonl)).

**Does a document say so? No.** `prepare/DETAIL.md` says that one definition is one condition, not that a target stays with its reference where something is written beside it. Only the comment of `listBareReferences.ts` does. The nine test files I ran (62 tests) also pass without the exception.

**Smallest repair.** Either share the answers there too, or write the limit and this table into `KNOWN-DEFECTS.md`. In both cases the rule goes into `DETAIL.md` and some of the 420 forms into the table.

## Not blocking

1. **511 levels opened by their own condition are refused (run).** With `next` under `../v === 1 && /on === 1`, 511 levels load, but closing and opening them again ends in `structureLimit`. The deepest `null` is read as absent for a moment, and its children count past the limit. `4c9d1eb1a` does the same. A fragment opens 511 levels when the data was loaded closed.
2. **Opening 510 such levels takes 6 to 7 seconds**, as at `4c9d1eb1a`. The second review names the growth.
3. **The comparison of `3e3a614d2` no longer names one thing (run).** A node added to the table of the blueprint that no list of children holds is taken over silently between two inputs. It is still named after the last call, and a replaced node is named always. Repair: take over only nodes that a list of children reaches.
4. **Hidden values, named apart for item 8.** In `twin/479` and `twin/528` a field that one declaration makes a list and another a recursion keeps data the engine lists as hidden when written out and not below the recursion. This is a missing entry, not only an order. `4c9d1eb1a` differs there too.
5. **`Object.keys(schema).length === 1`** in `listBareReferences.ts` changed nothing when I loosened it alone; the test for `referencePriority` already covers it in the 1,279 forms I tried.

## What ran

| Set | Forms | Result on `c683b607e` |
| --- | ---: | --- |
| Two to four ways to one definition, five or six inputs each, against the model ([ways.answers.jsonl](ways.answers.jsonl)) | 859 | 830 equal, 28 refused as `array`, 1 is finding 4 |
| Recursion against the levels written out, same engine | 700 | 660 equal, 33 refused alike, 3 without an end at the load, 2 order of keys, 2 hidden values |
| The same with `if`, `then`, `else` | 250 | 242 equal, 5 refused alike, 2 without an end, 1 order of keys |
| The 700 written out on the step branch | 700 | beyond the above: attributions, `twin/746`, 3 event payloads that differ only by schema news |
| A declaration and a tag branch, against the model | 132 | 3 are finding 2 |
| A field that becomes a recursion, against the model | 96 | 24 are finding 4 |
| Small chains that open, against the model | 38 | all equal |
| No condition, no recursion, against the step branch | 600 | 129 are finding 1 |

- **The 859 forms** have distinct schemas, 5,046 inputs, and 833 have handlers. The model cannot answer `if`, so a negated condition is covered by the pairs only.
- **Channels of the pairs**: values, flags, sources, events with attribution, reports, misfits, order of keys, arrivals, departures and hidden values. In 104 of the 700 and 28 of the 250 the comparison stops before an input that has no end. The pairs ran with a depth limit of 40 to keep such inputs short.
- **Depth**: 428 cases at 510 to 514 levels as a property, and at depths 507 to 513 in lists. Open always, by a condition, a fragment, two pieces or a tag; reached by a load, a write, a merge, an opening condition, a handler, one level at a time or a push; alone and, except for the own condition and the two pieces, beside another recursion. No refused input left a trace, and no field past 512 showed.
- **Blueprint**: 842 forms compiled just before and at `8909c29d0`, the whole result compared, sharing included.
- **Compile time at 2, 4, 8, 16 pieces**: one piece by name 46, 84, 392, 6,646 ms; pieces with names of their own 7, 61, 636, 12,193 ms. Conditions grow in step with k; the time still does not.
- **Broken rules**: ten breaks against nine test files, 62 tests. Seven are seen, and one changes nothing (point 5 above). Registering a reader of the whole level at the parent is not seen and changes no value in 135 forms. The missing exception of finding 5 is not seen and does change values.
- **Stops**: 3,909 over six forms, with 654 chains of three discarded inputs; no trace. One column my script named, `solvedTwin`, is a cache that a discard empties.
- **Plain cost**: 200 fields load in 29,249 calls (step branch 29,251), and a leaf costs 189 (190). A list of 200 rows costs 934, 2,402 and 1,857 calls for a leaf, a row more and a row less (934, 2,414, 1,853).
- **Pieces and kinds at k = 2, 4, 8, 16**: one row less 805 to 1,645; a piece that begins 4,441 to 9,089; with k kinds of a tag, one row more 3,979, 4,745, 6,709, 12,365 and another kind 952 to 1,288.

## Only read, and not checked

- Read: the two reviews, the design, every diff of product code, and the cause of finding 3.
- Not run: the full test groups, lint and the type check.
- The tried repairs were checked by values and channels only, not by stops, cost or our tests.
- The field schemas were compared for the 600 plain forms only.
- Identity of objects was left out of the pairs, because written-out levels number them differently.

## How it ran

The harness of the second review (`bundle.mjs`, `lib.ts`, `cost.ts`, `stops.ts`) was copied and extended; the generators in `scripts/` are mine. Forms were answered with the built model of the main checkout, one by one through its `ModelWorker`, because `answers.mjs --file` fails a whole file on one form without an answer. Besides the one copy of the engine I unpacked the `src` folders of `2708be631`, `4c9d1eb1a`, `7fe60cb2c`, `7bd393ef1` and `8909c29d0` for the comparisons. All of them are deleted, so the scripts need new copies to run again.

---

# Part 2: the repairs `bc0d66025..21e32e6dd`

## Verdict

**Blocked at `21e32e6dd` by one wrong value below a recursion.** Findings 1 to 4 of part 1 are repaired, finding 5 is now a stated limit with its cost, and `21e32e6dd` changes nothing that can be seen. The new forms aimed at `5e8771308` found finding 6. A one-line repair, tried, makes all 705 answers of the model equal. It also settles a question about handlers that is older than this item (7).

| | Finding | Since | Judged by | Repair |
| --- | --- | --- | --- | --- |
| 6 | **Blocks.** With an alternative between two ways of one definition, the first declaration wins over a later one below a recursion | wrong before `5e8771308` too, which repaired only the first level | model, levels written out, a reference with something beside it | tried |
| 7 | Question: the handler of an alternative nothing chooses runs, although the alternative gives no setting | `2708be631` or earlier | model | the same line, tried |
| 8 | Question for step 03: is a type conflict that still stands reported again? | between `7fe60cb2c` and `bc0d66025` | `2708be631`, other spellings | none; the coordinator takes it to step 03 |

| Commit | Holds? |
| --- | --- |
| `2bdbd9d0c` the written value | Yes. All 96 forms and their 96 written-out twins equal the model. |
| `5e8771308` what each way says | Yes for findings 1, 2 and 3 of part 1. Finding 6 is left. |
| `6b7cb1f66` the loop report | Its test passes and I read the change. I drew no new loops for it. |
| `21e32e6dd` rows below a condition | Yes. 1,547 lists are the same in every channel before and after it. |
| `bc0d66025` types in a template made again | Its test passes. I drew no forms for it alone. |

## 6. An alternative between two ways of one definition (run, blocks)

```json
{"type": "object", "properties": {"b": {"type": "number"}},
 "allOf": [{"properties": {"p": {"type": "array", "items": {"$ref": "#/$defs/D"}}}},
           {"properties": {"p": {"type": "array", "items": {"$ref": "#/$defs/E"}}}},
           {"anyOf": [{"properties": {"p": {"type": "array", "items": {"$ref": "#/$defs/D"}}}}]},
           {"controls": {"active": "./b === 1"}, "properties": {"p": {"type": "array", "items": {"$ref": "#/$defs/D"}}}}],
 "$defs": {"D": {"type": "object", "properties": {"g": {"type": "number"}, "y": {"type": "number", "default": 11}, "n": {"$ref": "#/$defs/D", "controls": {"active": "../g === 1"}}}},
           "E": {"type": "object", "properties": {"g": {"type": "number"}, "y": {"type": "number", "default": 51}, "n": {"$ref": "#/$defs/E", "controls": {"active": "../g === 1"}}}}}}
```

Load `{"b": 0}`, merge `{"p": [{"g": 1, "n": {"g": 0}}]}`:

| | `/p/0/y` | `/p/0/n/y` |
| --- | ---: | ---: |
| model, levels written out, something beside each reference | 51 | 51 |
| `21e32e6dd` | 51 | **11** |
| `bc0d66025` | 11 | 11 |

(The model answered this shape with the defaults 10 and 50.) A formula goes wrong in the same way. A branch of a tag that is not chosen can stand in the place of the closed piece.

**Extent.** 5,412 small forms: two or three definitions, three or four ways, each always on, under a condition, or an alternative. 6 differ, all in the pattern `A, B, alternative A, A under a closed condition`. Conjunctions alone never differ. In the 700 forms asked of the model, 20 defaults and formulas differ.

**Cause (traced by a run).** `calculate/structures/state/utils/selections/readSelectedRules.ts:29`. The order at the place is right: D, E, the alternative D. Then `orderReferenceSettings` gets all selected declarations, also those that give no setting, and groups them by `holder`. Below the recursion the conjunction D and the alternative D have one holder, `#/$defs/D/properties/n`. The merged conjunction carries the rank of its last way, the closed piece, so it counts as later than the alternative and takes its slot behind E. The documentation of `orderReferenceSettings` asks for "eligible declarations"; `bindFieldRules.ts:47` and `compileItemTemplate.ts:36` pass only the facets.

**Repair, tried.** Pass only the facets.

- [repair-alternative-slot-and-handler.diff](repair-alternative-slot-and-handler.diff) changes one line and settles 7 as well. All 700 and 5 forms below equal the model, and so do the five recorded sets of part 1 (28 forms stay refused as `array`). Six narrow test files, 35 tests, pass with it.
- [repair-alternative-slot.diff](repair-alternative-slot.diff) leaves the handler as it is, if 7 is decided the other way. All 5,412 small forms are equal with it, 150 narrow tests pass, and of 1,339 drawn forms only the wrong one changes.

I did not run the full test groups, stops or cost on either.

## 7. The handler of an alternative (run, a question)

`{"properties": {"y": number, "out": number}, "anyOf": [{"properties": {"y": number}}]}` with a handler on the `y` of the `anyOf` that writes its value plus 1 to `/out`. Load `/out` = 0, set `y` to 5. The engine gives `/out` = 6, the model 0. With a handler on the first `y` too, which writes its value plus 100, the model gives 105 and the engine 6.

`2708be631` and `bc0d66025` do the same as `21e32e6dd`, so no repair of this range brought it. The model answers alternatives without a tag only since its base `1aaa9fca9`. `prepare/DETAIL.md:103` says that such a branch gives settings only as the sole declaration; it does not name handlers. 4 of 5 small forms ([alternative-handlers.answers.jsonl](alternative-handlers.answers.jsonl)) and 91 of the 700 differ for this reason alone.

## 8. A type conflict that still stands (run, for step 03)

`p` is a list, `allOf: [$ref D, $ref E when b is 1, $ref E when d is 1]`, `D.k` an array and `E.k` an object. Load b = d = 0 and one row, then merge in turn `d: 1`, `b: 1`, `d: 0`, and `d: 1, b: 0`:

| Spelling | `21e32e6dd` | `2708be631`, `7fe60cb2c` |
| --- | --- | --- |
| rows, bare references | throws, quiet, quiet, quiet | throws every time |
| rows, a title beside each reference; E written in place | throws every time | throws every time |
| `p` a field instead of a list | throws every time | throws every time |
| rows, bare, in the order E, D, E | throws every time | throws every time |

The same definition goes on by another way, so the selection stays and the field is no candidate. `collectOutcome.ts:59-61` reports a conflict for every candidate, whether it is new or not; `isNew` is computed there and nobody reads it. The value and the shown type are equal in all spellings. No document decides whether a standing conflict is told again.

Related: in 4 drawn forms the same reports come in another order. I compared two of them with `bc0d66025`: `5e8771308` changed the order in one.

## Not blocking

- **Order of keys in the source of a container.** In 6 of 378 lists that stay shown, the kept source has its keys in another order than without the condition. The values are equal. `6b7cb1f66` does the same in the forms of this kind I compared.
- **Breaks the narrow tests do not see.** Two change values in my forms: joining an alternative and a conjunction (119 of 589 forms), and letting no answer of the place count in `inheritsSelectedGate.ts` (8 of 1,325). One changes nothing I could find: leaving `isImplied` out of the key in `bindTemplateRoot.ts` (1,256 forms). I did not run `referenceSpellings.workload.test.ts` or the answer table on the breaks; they may see the first two.

## What ran

| Set | Forms | Result on `21e32e6dd` |
| --- | ---: | --- |
| Recorded answers of the model, part 1 | 1,641 | 1,613 equal, 28 refused as `array` |
| Recursion against the levels written out, part 1 | 950 | 905 equal, 38 refused alike, 5 without an end at the load, 2 hidden values (named in part 1) |
| Order of keys | 528 | all equal |
| No condition, no recursion, against `2708be631` | 600 | equal but for attribution (all from none to `automatic`); 21 schemas list a repeated fragment once |
| Alternatives without a tag, against `2708be631` | 9 | all equal |
| New: a definition three to five times, two in turn, an alternative at the root, below, in rows, elsewhere; bare against something beside | 2,800 | 2,319 open: 2,308 equal, 1 is finding 6, 10 differ in reports of conflicts alone (6 in which, 4 in their order; I shrank 6 of the 10) |
| New: the same without formulas and handlers, against copies of every use | 900 | 723 open, all equal |
| New: with formulas and handlers, against copies of every use | 600 | 468 open, 457 equal; 11 differ, see below |
| New: the 2,800 where `2708be631` opens them (1,900 compared) | 339 | 338 equal, 1 is finding 8 |
| New: small forms in every order | 5,412 | 6 are finding 6 |
| New: neighbours of finding 6, against the model ([alternative-between.answers.jsonl](alternative-between.answers.jsonl)) | 700 | 20 are finding 6, 91 finding 7 |
| New: lists with a condition of their own, against `6b7cb1f66` | 1,900 | 1,547 open, all equal in every channel; 353 refused for my tag inside an `allOf` |
| New: the same against `2708be631` where that opens | 417 | equal but for attribution |
| New: lists that stay shown, against the list without the condition | 450 | 384 open, 378 equal, 6 order of keys |

- **The 11 forms with formulas and handlers.** I shrank 7. In all 7 the reason is that a copy is another declaration: when it takes over, a formula is calculated again over a value the user wrote, or handlers run in another order. `2708be631` opens 6 of the 7 with the shared definition and gives the value of the new engine.
- **The condition on a fragment around the list** is no reference: a fragment and a condition of the field read loaded data differently by design, so I dropped that comparison.
- **Stops**: 1,582 over the six forms of part 1 with fewer stops for each input, and 1,120 over two new forms (three ways with alternatives; a gated list hidden, written, shown and given by a handler). No trace; the one line it prints is the cache named in part 1.
- **Depth**: 544 cases, none bad. The limits are those of part 1, the refusal of 511 levels included.
- **Cost, k = 2, 4, 8, 16**: one row more 4,424, 5,276, 7,484, 13,916 calls (part 1: 4,411 to 13,833); with a title 4,481, 6,631, 16,835, 78,331. With an alternative in the definition one row more costs 4,168, 4,900, 6,364, 9,292 and a piece that begins 5,120 to 7,401, where `bc0d66025` needs 3,772 to 6,376 and 2,886 to 2,998: more, but in step with k. 200 plain fields load in 29,249 calls and a leaf costs 189, as before.
- **Narrow tests** of the repairs: 13 files, 85 tests pass.

## Only read, and not checked

- Read: the diffs of product code of the four commits; I skimmed `bc0d66025` and `640c2a403`.
- Not run: the full test groups, the workload tests, lint, the type check, and the comparison of blueprints of part 1.
- The cost of a gated list that the message of `21e32e6dd` states was not measured again.

## How it ran

`repeat.mjs`, `beside-all.mjs`, `gated-lists.mjs`, `three.mjs` and `neighbours.mjs` in `scripts/` draw the new forms, `twins2.py` compares them and `shrink3.mjs` makes them small. The model was asked for finding 6 and later only, after the coordinator said that it works again. The copies of the engine are deleted.
