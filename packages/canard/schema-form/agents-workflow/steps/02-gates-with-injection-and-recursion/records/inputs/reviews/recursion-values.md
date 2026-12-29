> 대상은 `0e155e769`입니다. 지적 1은 `eaeeb4e9a`, 지적 2는 `330a2a3bd`에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Blocked at `0e155e769`

**Two causes need repair.** An injection returns 11 where the model returns 22 in 24 of 96 directed declaration-order cases. An event names the caller as the writer of a calculated field in 68 of 625 nonrecursive controls. The 2,600 distinct random forms all agree with the model. The directed counts describe deliberately chosen cases and do not estimate the frequency in random forms.

The comparison uses `9b9cdd7d0` itself. Paths below start at `packages/canard/schema-form/src/core/engine/processes/calculate/`.

## 1. The winner of two handlers on one field ignores the order at the place

**Run.** The first reading of `order/true/false/true/common/0` in [handler-order.answers.jsonl](handler-order.answers.jsonl) suffices. The root has numeric `a`, `b`, `s` and `out`. Its `allOf` applies A when `./a === 1`, then B unconditionally, then A when `./b === 1`. A and B declare the same list `p` with items referencing D and E respectively. Each of D and E declares numbers `g` and `x`, and `n` referring to itself under `../g === 1`. D.x writes 11 to `/out` and E.x writes 22.

Load `{"a":1,"b":0,"s":1,"p":[{"g":1,"n":{"g":0}}]}`. The model gives `/out = 22`. The candidate gives `/out = 11`. The baseline refuses all 24 forms by name, `ref`. The coordinator requested no further reduction.

All 24 differences have this cause. Four start at load, four after input 1, four after input 3 and twelve after input 4. In [the callback trace](selection.jsonl), the selected declarations for every live `x` end in E at the first difference. Only D fires in 20 cases. In four the change of winner triggers no callback and 11 remains. The tests with defaults, formulas and separate handler fields in the same matrix agree.

**Read.** The place gives the correct order. `processes/prepare/utils/compileGraph/utils/bindInjectionDeclarations.ts:35–51` fixes a rule list at compilation. `processes/settle/utils/selections/findAppliedHandler.ts:14–16` scans that list backwards and uses the selected declarations only for membership. It discards the order that `readSelectedFacts.ts:32–36` preserved. Both `readSelectedHandler.ts:17` and `updateSelectedHandler.ts:22–23` use that decision. This explains both the wrong call and the missed change of winner.

**Proposed repair, untried.** Choose the last eligible handler in the current selection's order in `findAppliedHandler`, retaining the existing reference-setting precedence among suppliers of the same holder. Keep the fixed list for fields without a selection. Use the same choice when comparing the old and new handlers.

## 2. A formula in a conditional list receives caller attribution

**Run.** A small case is `finite/bare/false/true/field/back` in [probes.jsonl](probes.jsonl). Root numbers `g` and `k` stand beside lists `rows` and `more`, each with items referencing D. Only `more` has `active: "/g === 0"`. D declares numeric `x` and numeric `z` derived from `/k`. Load `{"g":1,"k":14,"rows":[{"x":1},{"x":2}],"more":[{"x":3}]}`, set `g` to 0 and set `k` to 2.

Both deliver 14 → 2 at `/more/0/z`. Event option `source` is `automatic` on the baseline and `callerReplace` on the candidate. In `finite/1` a merge yields `callerPartial` on the candidate. All 68 full comparisons differed only in events.

**Cause and tested repair.** `processes/settle/collect/utils/collectOutcome.ts:86` in `attributeSource` asks the fixed template whether the field is derived. Ask `readSelection(state, id)` first. When a selection exists, use its `derived` binding. Fall back to `readFacts(...).isDerived` only without a selection. Changing only this decision and its import in the throwaway copy restored exact baseline traces for **68 of 68**, including identities, event order, options and reports. [Trial result](trial-result.json) and [trial script](trial.mjs). No other difference remained in this group.

## Other observations

- **Schema sharing across different nodes.** In `nullable/basic/row/load`, `r` is a list of D. D accepts object or null and declares numeric `x` and `n` referencing D. Load `{"r":[{"x":1,"n":null}]}`. The `jsonSchema` objects of `/r/0` and `/r/0/n` are identical by reference on the baseline and distinct on the candidate. The same cross-node sharing difference, including the schema's type array, accounts for the 100 additional nullable traces. After assigning schema and type-array identities per node, all other observations agree. Cross-node sharing is outside the identity guarantee. In the candidate, writing an unchanged leaf after each load and each step of these forms and the small case preserved node, schema, value and output references and revision on all 13,905 node observations across 701 frames. [Results](references.json). Object counts by row are outside this review.
- **Baseline exception during row movement.** In 125 additional recursive controls only the baseline throws `No parent record or child entry for an arriving lifetime at /rows/1/kids/0`. In `move/true/false/false/false` a list has a prefix item referencing D with an extra declaration of numeric `x`, then ordinary D items. D contains `x` and a list `kids` of D. Inserting `{}` at position 0 of `[{"kids":[{}]}]` moves a nested item across the prefix boundary. The baseline stops at `processes/reflect/utils/outcome/utils/bindLifetimeRecord.ts:41`. The candidate completes the move. The 125 are excluded from the 500 completed comparisons and kept in [channels.json](channels.json).

## What ran

| Independent set | Forms | Result |
| --- | ---: | --- |
| [Random](random.answers.jsonl), load plus five inputs | 2,600 | 13,000 inputs, all readings equal, no refusal or discard |
| [Directed](directed.answers.jsonl), 1,458 inputs | 259 | 235 equal, 24 in finding 1, no refusal or discard |
| [Renamed numeric keys](renamed.answers.jsonl), 24 inputs | 6 | All equal after restoring the numeric keys |
| Recursion without conditions, completed on both revisions | 500 | All channels equal, 21,883 events |
| Conditions without recursion | 625 | 557 equal, 68 in finding 2, 25,224 events |
| Additional nullable recursions | 100 | Cross-node schema sharing only |
| Additional recursive tuple moves | 125 | Baseline exception only |

[Generator](generator.mjs) uses one xorshift32 stream seeded at `0x725a23c1`, with shifts 13, 17 and 5. It checked all 102,719 states for repetition and rejected duplicate schemas before counting. All 2,600 schemas and all 2,600 complete records excluding the name and answers are distinct. Each of ten families contributes 260 cases. Every definition D refers to itself. Conditions and defaults combine with reference settings, omission, tuples with rest, property and list recursion, a second definition in a ring entered at both definitions, tagged branches, competing declarations, multiple places, or nullable objects. 2,064 forms have numeric handlers, 1,023 both inside and outside D, and 1,291 have formulas. Conditions read the local object, ancestors, root or a sibling place.

Directed coverage includes 16 condition changes with concurrent writes, four whole-object histories, four histories of three closing and reopening cycles, eight moves across tuple positions, three direct handler paths, 128 combinations of nulls, additional keys, gates and writes, and 96 declaration-order cases. A property and a row share a definition under the same parent. Whole objects enter through merge or overwrite. The six numeric-key forms include `0` and an undeclared numeric key. The model driver rejects numeric object keys at parsing (`tools/model-scenes/Answers.lean:42`). [The translation](numeric.mjs) prefixes numeric keys with `key` and reverses that rename in the model's fields and output before replaying the original forms. These six are an indirect comparison.

The built checkout's `answers.mjs --file` answered the forms. The archived package's `node --import tsx tools/model-scenes/compare.mts` judged live field values and complete outputs. [The channel recorder](observe.mts) replayed [1,350 distinct controls](extended.jsonl) from the two Git archives in succession. It used stable per-form object numbers, subscriptions on every observed node, all 18 event revisions, event payloads and options, flags, errors, diagnostics, reports and their delivery order. [Baseline](base.all.jsonl) and [candidate](candidate.all.jsonl) hold counts and per-channel digests. Full traces for the first differing groups and directed controls are compressed as `*.details.jsonl.gz`. Decompress them before running `audit.mjs` or `difference.mjs`. The 24-case handler file is a subset of the directed set.

## Read only and limits

I read the region design, the two earlier reviews, the preparation contract, behavior decisions and relevant selection, publication and event code. I did not rerun their tables or test groups, build Lean, benchmark work, test interruption recovery or apply a product fix. The known tag-handler, list-name, validation-duplication and inferred-kind issues are outside this review. The engine copy and archives were removed.
