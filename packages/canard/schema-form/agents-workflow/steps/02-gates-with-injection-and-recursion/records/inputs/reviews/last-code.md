> 대상은 `ae4521e50`입니다. 지적 1은 `492178709`에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Block ae4521e50 for one missing output

Nine of 2,800 numeric-operand forms have one failure. The engine hides a field which the model keeps. It drops the caller’s 4 from the output, although it still holds the original in the inactive list. This meets the lost-value criterion. The rate of 0.64 per 200 does not meet the separate threshold of more than one form in 200. I notified the coordinator, who assigned the repair to the author.

## Finding 1. A reference used both as a field and as a piece can close the field

Load this schema with `{"p":4}`. No later input is needed. See `minimal.answers.jsonl`, row `hidden`.

```json
{
  "type": "object",
  "$defs": {"D": {"controls": {"active": false}}},
  "properties": {"p": {"type": "number", "allOf": [{"$ref": "#/$defs/D"}]}},
  "allOf": [{"controls": {"active": false}, "properties": {"p": {"$ref": "#/$defs/D"}}}]
}
```

The first use of D chooses a piece of p. The second use declares p in a closed piece of the root. Neither condition should close the direct number field. Lean reads `/p = 4` and outputs `{"p":4}`. The engine has no live `/p`, outputs `{}`, and lists `[{"path":"/p","value":4}]` in `inactiveValues`. With D’s condition changed to `../a === 1`, set a from 1 to 2 and back. The engine omits p at 2 and returns 4 at 1. Lean keeps 4 throughout. See `minimal.probe.json` and `minimal.compare.json`.

**Cause and smallest repair.** Paths below start at `src/core/engine/processes/`. The reference walker in `compile/buildNodes/utils/declarations/utils/collectReferenceGates.ts:46–57` marks a gate from a piece with `isFragmentActive`. Under `calculate/processes/prepare/utils/buildGraphInput/`, `collectFieldActives.ts:16–20` collects the schema paths of field conditions across declarations. In `isFieldActive.ts:16` a local occurrence wins field authority by path membership alone. Both uses have the path `#/$defs/D/controls/active`. Consequently `buildGates.ts:43–44` marks the fragment as a condition of the whole field even though it already knows that this occurrence is a fragment. Exclude `isFragmentActive` from the zero-distance field check. Keep the parent’s `controls.fields` check intact. Test the same target as a fragment and a field at the same address, with the latter declaration inside a closed piece. I did not modify the engine.

**Evidence.** All 24 cases sharing the target at both uses failed, with or without a title. All 24 controls using an inline piece or a separate definition with the same content matched. The set crosses `allOf`, `oneOf` and `anyOf` with literal and data-dependent gates (`cases.answers.jsonl`, `cases.compare.json`, `cases.probe.json`). The reduced case needs no open alternative. A third spelling, using the target as a fragment in both declarations, also matches.

**End of step 01.** I removed the tip copy, extracted `b3dce63ad` at the same location, ran `prior.answers.jsonl` and `bit.mts`, then removed the copy and archives. The old engine refused the minimum example and all 48 role comparisons as `ref`. It refused five of the nine original field omissions as `ref` and four as `controls.inject`. There is no old value to compare for these nine. Among all 73 probes there were 64 `ref` and seven `controls.inject` refusals, the invalid untyped q declaration and the nonnumeric formula example below. The last two gave the same results on both commits. See `prior.b3dce63ad.compare.json`.

## What I ran

I extracted the package, root manifest and TypeScript settings from Git and linked the checkout’s dependencies. Only the checkout’s built model tool answered new questions. I ran each comparison from the archived package with `node --import tsx tools/model-scenes/compare.mts` and a separate report. One program ran at a time. There were no timeouts. I ran no Vitest group, build, browser suite or benchmark.

### Random forms and attribution of all 14 initial differences

`generate.mjs` uses a single xorshift32 stream starting at `0x5013aa31`. I counted 2,800 distinct schemas after dropping names, inputs, handler tables and even unused definitions. Each used four to eight features and had five accepted inputs after load. Every host had an untagged alternative, a gate, a default and an explicit `omitEmpty`. Each input was compared for the value of every live address and the whole output. Object key order and non-value channels were checked separately below.

- The primary keyword was `oneOf` in 1,393 forms and `anyOf` in 1,407. The primary branch counts were 955 single, 957 double and 888 triple. The generator also put alternatives inside alternatives and combined them with unconditional and conditional `allOf`, references and sibling settings. In 579 forms the engine saw `if` and the model saw the corresponding positive and negative `active` conditions on the same numeric field. No `if` was submitted in the model schema.
- The forms included 585 tagged objects, 1,268 handler tables, 1,914 reachable formula schemas, 622 self-references, 300 nested lists, 325 tuples with a rest, 562 addresses with two conditional kinds and 530 explicitly nullable number schemas. These counts overlap. Handlers write numbers. No input sets an object.
- The initial `random.compare.json` had 2,786 matches, 14 differences and no refusal. Nine were missing fields in cases 30, 75, 1128, 1832, 1950, 2073, 2183, 2455 and 2794. I changed just the fragment references to an identical copy of the definition in each of those nine and asked Lean again. All nine then matched (`alias-split.answers.jsonl`, `alias-split.compare.json`).
- Cases 1131, 1579, 1602, 2475 and 2497 all read an undeclared `p:null` in a formula. The minimum example is `unknown/false/null` in `reduced.answers.jsonl`. With only `d:{type:"number",controls:{derived:"../p + 1"}}` declared and `{"p":null}` loaded, Lean leaves d empty and JavaScript computes 1. `tools/model-scenes/Answers.lean:271–277` takes a natural number, while `src/core/engine/processes/compile/compileBlueprintExpressions/createDynamicFunction/createDynamicFunction.ts:38–41` evaluates the JavaScript expression. This lies outside the numeric operand requirement. Keep formula operands numeric in the generator. I replaced every possible null p in this family with 7 and obtained 156 fresh answers, keeping every schema and every other input. The same nine missing fields were the only remaining differences (`numeric.answers.jsonl`, `numeric.compare.json`, 2,791 matches, nine differences, zero refusals).
- Preliminary probes included an unsupported handler on a piece (`UNKNOWN_GROUP_KEY`) and untyped controls without a usable kind (`UNKNOWN_JSON_SCHEMA`). The generator puts handlers only on fields in the counted runs. The preliminary probes are outside those totals.

**Check with the cause isolated.** In every affected generator shape I used a separate identical definition for the fragment. I obtained new answers for all 1,262 changed forms, then compared those answers to the original numerical run. Every model reading was identical. With the other 1,538 answers retained, `clean.answers.jsonl` has 2,800 distinct reachable schemas, each with six readings. The engine matched all 2,800 with zero refusals and no throws (`clean.compare.json`). This is a diagnostic control. The original nine failures still block the tip.

A separate set of 512 combinations varied the paths by which a list receives the same definition, including a gate that adds a second use, alternative children, titles and tuples with a rest. All 512 matched on load and five inputs, with no refusals or unexpected exceptions (`multiple.answers.jsonl`, `multiple.compare.json`).

### Written another way

`pairs.mjs`, `run.mts` and `full-event-trace.mts` supplied 820 distinct base schemas in four spellings. I compared a plain reference with a titled reference, with the definitions and recursive levels written out, and with an equivalent condition on a piece instead of the child’s own `active`. I kept both a sole and a double untagged declaration in each form, swapping the keywords. The finite spelling covers every depth reached by the inputs. The child starts active because an initially hidden child and a name in a closed piece deliberately have different ownership rules.

Across 3,280 mounts and 22,960 readings I compared 2,460 pairs. Values, output and source key order, extra keys, active, visible, present, read-only, disabled, required, nullable and misfit flags, effective required and nullable settings, watched and inactive values, retained identity, ordered events and their value payloads and sources, diagnostic codes, ordered reports, arrivals, departures, moves, global validator errors and their routing all agreed except for one expected schema event bit. The run saw 394,312 event deliveries, 3,280 missing-position reports, 127,668 arrivals including mount, 79,540 departures and 68,608 moves. No schema was refused or threw unexpectedly. See `written.json`.

All 820 condition pairs changed the parent’s effective schema only in the piece spelling. A parent declaring `properties.x` keeps that declaration when x’s own gate closes. A parent receiving x only from the conditional piece loses that property. In the first pair at `/r/0/box`, the event mask was 8324 versus 41092. The extra 32768 is `UpdateJsonSchema`. In a second run, `piece.mts` and `trace-piece.mts` checked every differing bit and every corresponding change of `properties.x` in the event payload. All 4,644 extra bits were accounted for, with zero other differences (`piece.json`). This follows `calculate/processes/reflect/utils/events/queueSchemaEvent.ts:19–35`. Preserve this notification. The small example in `bit.mts` loads `{"s":1,"box":{"x":4}}` and sets s to 2 and back to 1. It uses `/s === 1` on the number x or on the piece declaring it. Both versions omit box at 2 and return x at 1. The masks, sources and payloads in `bit.ae4521e50.log` and `bit.b3dce63ad.log` are byte-identical across commits.

### Beside an unrelated declaration or inside a container

I compared each of 600 distinct forms alone against ten placements. The eight siblings were a condition, a reference, a self-reference, a handler, a formula, a virtual group, a list with a default and an untagged alternative. I also placed the form under an object and as a list row. All 6,000 pairs matched in the channels above across 39,600 readings. The run saw 99,000 arrivals, 33,000 departures, 33,000 relocations and 3,300 reports. No refusal or unexpected exception occurred (`beside.json`). For another 100 forms with gates, 900 pairs matched and all 100 virtual-group placements gave the expected `virtualGroup` refusal (`gated.json`).

The comparison projects away the sibling and removes the enclosing data path. Global state, global error and diagnostic bits belong to the actual root, so I separately compared those bits at the real root and the ordered local deliveries at corresponding nodes. Differences in authored schema paths are expected when expanding references. I compared validator data paths, keywords, messages, details, multiplicity and node placement across spellings. The independent validator run below also checks exact schema paths.

### Reached by seven routes and checked by AJV8

I reused `review-reached`’s scripts and fixtures. `augment.mjs` adds an untagged single or double alternative to the row in the first 267 of 800 forms, and an untagged `anyOf` on the validated field for every third validator seed. The path and validation assertions are unchanged.

- Across 1,869 routes and 18,957 inputs after mount the 14,952 common probes agreed. All 267 failed writes rolled back. I observed 147,309 public event deliveries. The independent outcome judge checked 20,826 operations including loads, with 90,142 later arrivals, 68,500 departures, 27,903 moves and 2,670 reports. It found no issue. See `route-results.json` and `outcomes-results.json`.
- For 100 distinct validator schemas with 18 inputs each, both explicit and automatic validation compared 1,900 states per mode. Each mode returned 16,098 raw errors and showed exactly the expected 10,998. The check covered 4,650 departures and 3,975 arrivals per mode. All 600 delayed explicit requests and 500 delayed automatic requests preserved the latest result. The latter caused zero extra error events. See `validation-results.json`, `validation-resultsauto.json` and `races.json`.

### Short repeat on a later archive

Run from the package directory of a fresh archive with the checkout’s dependencies linked. Set `REVIEW` to this report’s directory. Keep the answer files unchanged. The three sample runs write new JSON reports. For the route and validator samples, save the original output files first if comparing their totals. The numeric run includes all nine original failures.

```sh
node --import tsx tools/model-scenes/compare.mts "$REVIEW/cases.answers.jsonl" --report "$REVIEW/cases.repeat.json"
node --import tsx tools/model-scenes/compare.mts "$REVIEW/numeric.answers.jsonl" --report "$REVIEW/numeric.repeat.json"
node --import tsx "$REVIEW/run.mts" written 60 0 written-repeat
node --import tsx "$REVIEW/run.mts" beside 40 0 beside-repeat
node --import tsx "$REVIEW/run.mts" gated 20 0 gated-repeat
node --import tsx "$REVIEW/routes.mts" 30
node --import tsx "$REVIEW/outcomes.mts" 30
node --import tsx "$REVIEW/validation.mts" 12
node --import tsx "$REVIEW/validation.mts" 12 auto
node --import tsx "$REVIEW/races.mts"
```

## What I read

I read the step 02 pass conditions and design section 9, the end-of-pass report and marks, the behavioral decisions, the prepare and settle contracts, the step 02 and 03 defect and carry-over lists, and the specified exclusions from the structure review. I traced gate binding, supplier selection, schema and validation delivery, and the model adapter. Source locations explain the observed failures. I did not verify repair code, prove a work bound, measure retained memory or run the project-wide pass criteria.
