> 대상은 `4f0195264`, `4e0f58c2e`, `3a2b21885`입니다. 막은 처리기의 순서는 `862843f15`와 `7d00abad2`에서 고쳤습니다. 이어지는 타입 충돌은 `6d7b96f20`에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Hold the push of 3a2b21885

**The handler order can change a saved value.** In [one row on load](witness.answers.jsonl) the model and the pushed engine return `/out = 9`. Both `654f290fb` and `3a2b21885` return `12`. The change starts at `0e155e769`, before the three commits under review. Retest this row and the [opening and closing cases](dynamic.answers.jsonl) after the repair. The seven cases of a standing type conflict below belong to the open question in step 03.

**The three commits fix the targeted selection error.** All [1,000 new direct model forms](core.answers.jsonl) match at all 4,270 readings. The prior engine misses 430 forms. I found no form in the comparisons below that matched the model on `654f290fb` and failed on `3a2b21885`. The pushed engine refuses the recursive forms in the main set by name. I kept the mixed-keyword controls apart. The coordinator owns the earlier review files.

## Ran — the push blocker

### Rule 8. A closed declaration moves another handler

The smallest case reached is `bare/no-out` in [the reductions](smallest.answers.jsonl). Here is its complete input. The test fixture binds the numbered writes at the two schema pointers. The [typed witness](witness.answers.jsonl) also declares `out` and the types of `m` and its items. Both fail identically.

```json
{
  "name": "bare/no-out",
  "schema": {
    "type": "object",
    "$defs": {
      "D": {"allOf": [
        {"properties": {"m": {"items": {}}}, "controls": {"active": false}}
      ]}
    },
    "allOf": [
      {"$ref": "#/$defs/D"},
      {
        "$ref": "#/$defs/D",
        "properties": {"m": {"items": {"properties": {"y": {"type": "number"}}}}},
        "allOf": [
          {"properties": {"m": {"items": {"properties": {"z": {"type": "number"}}}}}}
        ]
      }
    ]
  },
  "initial": {"m": [{}]},
  "steps": [],
  "inject": {
    "#/allOf/1/allOf/0/properties/m/items/properties/z": [{"write": {"/out": 9}}],
    "#/allOf/1/properties/m/items/properties/y": [{"write": {"/out": 12}}]
  }
}
```

| Side | Writes on load | Final `/out` | Wrong among 36 reductions |
| --- | --- | ---: | ---: |
| Model | Final value observed | 9 | — |
| [Pushed 71da364f8](smallest.pushed.json) | 12, 9 | 9 | 0 |
| [Parent 8a56a2e8f](smallest.before-step.json) | 12, 9 | 9 | 0 |
| [0e155e769](smallest.at-step.json) | 9, 12 | 12 | 10 |
| [Prior 654f290fb](smallest.prior.json) | 9, 12 | 12 | 10 |
| [New 3a2b21885](smallest.new.json) | 9, 12 | 12 | 10 |

`0e155e769` (“let a template ask its place which declarations apply”) is an ancestor of the prior version and is absent from the pushed one. I ran both sides of that commit. Removing the first reference, writing that occurrence out, erasing `m` in the closed piece or making that piece active restores `9`. Closing the first reference as well still gives `12`. The ten failures are the two first-reference states multiplied by five variants of the declared types and output.

**Observed cause.** [The rank trace](ranks.new.json) for `bare/typed` shows the same template prefix `[1,1,1,0,0,0,0,0]` twice. The way through D has reference depths `[0,1,0,0,0]` and the local piece has `[0,0,0,0,0]`. The first prefix is installed as `[1,0,1,0,0,0,0,0]`. The other stays where it is. Handler y keeps `[1,1,0,0,0,0,0,0]`. Handler z starts at `[1,1,1,0,0,0,0,0,0,0]` and `readHandlerRank` returns `[1,0,1,0,0,0,0,0,0,0]`. Thus z has already moved ahead of y when the comparator first sees it.

**Source explanation.** `bindPlacedRanks.ts` keeps template rank prefixes without an owner discriminator. `listOpenWays.ts` supplies the first way for a site whose ways are all closed. That fallback is safe for the site's own inactive handlers. `readInstalledRanks.ts` supplies both mappings to `rebaseRank.ts`, which accepts the first longest matching prefix. Here it assigns the inactive site's prefix to a live handler of a different declaration. A repair needs to distinguish the two roots before ordering any equal ranks. The reference depths used by `findStanding` already distinguish them. [Trace program](ranks.mts).

**A gate can flip the result.** In `transition/row/0` and `transition/tuple/0`, set D's guard to `/b === 1` and overwrite both fields as `b` goes through 0, 1, 0, 1. The model and pushed version give 9, 9, 9, 9. Prior and new give 12, 9, 12, 9. Starting at 1 reverses that sequence. The plain property control gives 9 throughout. [Inputs and readings](dynamic.answers.jsonl) and [call sequences by version](conflict-audit.json).

**Where it appeared.** In [current.answers.jsonl](current.answers.jsonl), `row/handler/overlap/DED/chain/1/` and its tuple and recursive counterparts have the same wrong final writer at load. The same three fail with `ctrl/`, using ordinary conditions instead of the tag. Pushed gives 9 on both row and tuple spellings and refuses the recursive ones as `ref`. The reduced case needs neither a tag nor a chain. In [200 controls with one writer field](solo.answers.jsonl), new matches all 200, prior misses 102, pushed matches 134 and refuses 66. The winner for a single setting and the order of two live handlers are separate questions.

## Ran — model values

[Counts by file](checks.json) give forms that matched every reading. `ref` is a named refusal. Any balance after matches and refusals is a difference unless the row says construction failed. The rows are comparisons, some of them controls for the same inputs. Do not sum them as distinct schemas.

| Family | Forms | Pushed | Prior | New |
| --- | ---: | ---: | ---: | ---: |
| Direct pairs and triples | 1,000 | 671 + 329 ref | 570 | 1,000 |
| Same authored condition, opposite polarities | 72 | 48 + 24 ref | 52 | 72 |
| Overlapping enums in `anyOf` | 72 | 48 + 24 ref | 28 | 69 |
| Missing member guard, no throw observed | 72 | 48 + 24 ref | 24 | 72 |
| Direct model spellings of those three rows | 216 | 144 + 72 ref | 104 | 213 |
| One template sought at two places | 60 | 40 + 20 ref | 60 | 60 |
| Discriminator on an `allOf` member, construction failed | 36 | 0 | 0 | 0 |
| Mixed-keyword controls V1–V8 | 8 | 8 | 2 | 2 |
| **First comparison file** | **1,536** | **1,007 + 493 ref** | **840** | **1,488** |
| Actually throwing condition | 72 | 48 + 24 ref | 24 | 72 |
| Nested lists and tuples, including reduced parent declarations | 700 | 700 | 700 | 700 |
| Single writer field | 200 | 134 + 66 ref | 98 | 200 |
| Change the gate of the reduced witness | 6 | 6 | 2 | 2 |
| Let a conflict end and begin again | 21 | 21 | 21 | 21 |

[First file](current.answers.jsonl) and results for [pushed](current.pushed.json), [prior](current.prior.json), [new](current.new.json). The 648 newly matching forms with respect to prior include the 430 direct repairs. [Focused file](focused.answers.jsonl) contains 72 actual throws, 40 nested checks also counted in the 700, and 36 reductions. [Pushed](focused.pushed.json), [prior](focused.prior.json), [new](focused.new.json). [Further comparisons](more.answers.jsonl) include 700 nested forms, 200 single writers and six gate transitions. [Pushed](more.pushed.json), [prior](more.prior.json), [new](more.new.json).

### Rules 3–5. Cases the three commits repair

In `row/default/pair-TA/DD/single/0/` there are two paths to D through `p`. D supplies default 2 at `m[].z` and a piece gated by `b = 1` supplies 6 there. The first reference supplies 11 beside it. The second, gated by `a = 1`, supplies y. Load with `a = b = 0` and `p.m = [{}]`. The closed later path must leave the first reference's setting in effect. The prior engine lets the target take precedence. Each row below is in [the 1,000 direct cases](core.answers.jsonl) with only the setting family changed.

| Setting and observation | Model, pushed and new | Prior | Prior misses across the family |
| --- | --- | --- | ---: |
| `default` at `/p/m/0/z` | 11 | 2 | 109 |
| Numeric formula there, `v = 1` | 12 | 3 | 118 |
| Handler result at `/out` | 11 | 2 | 111 |
| `omitEmpty` on the empty string | `{"z":""}` in output | `{}` | 92 |

The 430 misses split into 153 rows, 152 tuple positions and 125 recursive properties. Of these, 282 first differ on load and 148 after a write. By setting the suite contains 259 defaults, 258 formulas, 258 handlers and 225 output options. For each family the reference and a piece of its target both supply settings.

### Controls that need a separate interpretation

- `row/default/sameTag/DD/single/0/` is the first of 36 attempted pairs of discriminator groups under separate `allOf` members. All three engines reject construction with `UNKNOWN_GROUP_KEY at #/allOf/0/controls/discriminator`. These cases establish no relation. The admitted same-name cases use different objects or a row and its outer object. There are 40 `twins` and 45 `outside` forms in the 1,000.
- [The throwing forms](fault.answers.jsonl) use `#/a === 1 ? JSON.parse("{") : false` on the engine. Each of prior and new reported `SCHEMA_FORM_ERROR.EXPRESSION_THREW` 252 times. The sequences, including paths, were equal on all 72 forms. The first probe, `/missing.length > 0`, produced no exception. Only the second probe counts as a throw.
- The control cases V1–V5 expect an object at `/p`, V6 expects `"t"`. On load prior and new have no value there. V7 and V8 match. These exercise the separate rule about chosen and open branches in one keyword. The coordinator reports V1–V6 repaired on `8b5a8f5b8`. I did not run that merge.

## Ran — channels at equal values

[The recorder](public.mts) subscribes to existing nodes before mount and newly encountered nodes after each input. It gives each node and each observed object a stable serial number per run. I compared node paths and order, node and value identities, values, output, source, inactive entries, flags, watched values, handler calls, report fields and subscriber deliveries including order, mask, source and payload. This measures public deliveries to those subscribers. A node created and removed within one input cannot be subscribed to by this method. [Capture](capture.mts), [independent comparison](audit.mjs) and [counts](audit.json).

- For the 570 main forms with equal values at every address and output on every input, all 2,454 readings agree on object key order, identities, reports, calls and non-schema deliveries. Eight forms differ in the shown setting and schema event payload. Four also differ in the schema event mask. In `rec/omit/pair-TN/ED/chain/0/` the last overwrite changes the shown `omitEmpty` at `/p/m/z` from prior's true to new's false. This is the known field-schema work.
- Of the other 536 forms in the first file, 276 have equal values throughout and 36 fail to construct on both sides. Among the 276, four have shown-setting payload changes and two of those have mask changes. Removing only `UpdateJsonSchema` (32768) and its payload leaves identical events. [First channel comparison](current.channels.new.json).
- All 24 equal-value throwing forms have equal traces. All 36 reductions agree between prior and new, including the ten wrong outcomes. In the further file, 804 of 906 forms have equal values. In 504 of those, event differences are confined to the order of members of the shown schema payload. No output or value key order changed. The other 21 changed traces are the type conflicts below. [Focused channels](focused.channels.new.json) and [further channels](more.channels.new.json).

### Rule 10. The first type in a conflict

In `stack/row/row/before/type/TST/0`, declarations of p come from T, S and another T gated by `a = 1`. At `r[].x[]`, T supplies E (string) then D (number), S supplies D. With `a = 0` and `b = 1` the first type is string. Both types apply and the value is absent throughout. Prior initially shows number, reports the conflict against E and replaces the node on later changes. New and pushed show string and report against D. Opening the last T preserves the node. This accounts for the disappearance of the child event with mask 128 on the enclosing list.

I asked the model again for the [21 fully written forms](written.answers.jsonl) and compared them to [their reference forms](conflict.answers.jsonl). The first type and node lifetimes agree with the written versions in all 21 on new and pushed. Prior differs on all 21. Fourteen now also agree on conflict frequency and non-schema event masks. For the other seven, only the standing-conflict distinction below remains. The expanded paths naturally name the local copies of D and E. [Comparison with paths and event masks](conflict-audit.json).

### Open question of step 03 — when to report a standing conflict again

[The seven forms and their written versions](standing-conflicts.answers.jsonl) are paired by name. Each column shows one digit per input, `1` for a `SHARED_NODE_CONFLICT` report and `0` for none. Inputs are load, `a = 1`, `v = 7`, `a = 0`, `b = 2`, `b = 1`. All have the same continuing string/number conflict at `/p/r/0/x/0`. The written forms on all three engines agree with pushed.

| Form | Pushed and written out | Prior and new |
| --- | --- | --- |
| `stack/row/row/triple/type/TST/0` | 110111 | 100011 |
| `stack/row/tuple/triple/type/TST/0` | 110111 | 100011 |
| `stack/tuple/row/triple/type/TST/0` | 110111 | 100011 |
| `stack/tuple/tuple/triple/type/TST/0` | 110111 | 100011 |
| `stack/row/row/triple/type/TST/0/thin-S` | 110111 | 100011 |
| `stack/row/row/triple/type/TST/0/thin-T` | 110111 | 100011 |
| `stack/row/row/triple/type/TST/0/thin-ST` | 110111 | 100011 |

Opening and closing the last T changes only the way to the same two declarations. The written form adds or removes a copy. The root masks also differ on inputs 1–3. On inputs 4 and 5 prior changes type and replaces the node. New and pushed keep string and the same node. See step 02 `records/inputs/reviews/recursion-repairs.md` section 8 and `records/inputs/recursion/report.md` line 65. The coordinator keeps the repeat-report question in step 03.

**A conflict that genuinely returns.** In [21 controls](renew.answers.jsonl), D remains active and E applies only at `b = 1`. The input begins with `b = 1`, then sets b to 2, toggles a, and sets b to 1, 2 and 1. The required report sequence `100101` occurred on all 21 forms on all three engines, with 63 reports apiece. New and pushed agree on the first type, node identity sequence, conflict code and both paths at every input. No return of the conflict was silent. [Direct check](renew-audit.json) and [new against prior](renew.channels.new.json).

## Ran — fixed relations and shared templates

I found **no coexisting pair whose order changed outside its stored alternatives** in the bounded checks. A different assumption about which way can stand first does fail. It did not yield a wrong value here.

### Which omissions the main probes exercise

[The compilation probe](relations.mts) inspected 2,033 template placements in the [1,000 direct cases](relations-core.answers.json). Among non-bare site pairs, 27,770 had one relation, 3,488 had multiple relations and 1,465 had none. In a separate traversal over their way pairs, 5,065 were excluded and another 25,782 passed over. These are visits, including repeated sites. They show that both filters were exercised. Checking the stored plan against the compiler's own list tests encoding only.

### The last way in the list can stand first

I also checked the inherited order independently of the filters. [The check](standing.mjs) covers 100 nested row forms and 300 variants with a thinner parent. For each of the 400 layouts I enumerated `a` in {0,1} and `b` in {1,2,3}. I ordered the live ways by the position of the selected parent way and then their own position, retaining the first occurrence as well as the last when a site has a second declaration. These grids have no tied ranks among the compared live roots. The check counts theoretical combinations separately from the input histories submitted to the model.

[Results](standing.json) show 14,420 coexisting pair observations. Across 4,140 site pairs, 3,340 showed one order and 800 showed both. Every observed authored order was allowed by the stored plan. In 760 selections the last listed way nevertheless stood first among two or more live ways.

For `stack/row/row/before/value/STS/0` in [the nested cases](nested.answers.jsonl), p gets S, T, then S if `a = 1`. Inside the row, S contributes D and T contributes E then D, with the latter gated by `b = 1`. At `a = 0, b = 1` the first-position copy of S is off. The final D in the compiled list has position 7 under parent 0 and the other live D has position 5 under parent 1. Thus (0,7) precedes (1,5). The last way really is first. The comment on `listStands` in `listSiteRelations.ts` needs a stronger argument for removing it. Here the retained ways already cover both relevant orders, so the removal does not fix the relation incorrectly. The test found no resulting value failure.

### Two different places do reuse one template

In [the placement cases](places.answers.jsonl), `places/row/independent/0/default` has `left.kind` choosing D at 1 and E at 2. On the right, D applies when `kind !== 3` and E when `kind !== 1`. At 2 both apply on the right. The two sites are mutually exclusive on the left. [The compiled records](relations-suite.answers-places-same-nested.json) show parent unit 0, place ids 6 and 10 and the same child unit 1. Left has no coexisting relation, right has `(-1,-1,0)` in authored, setting and reference order. Both store an empty question list. It means the implicit list order when both apply. The left side never needs to choose between the two. At 2 the selected z is 5 at each place. At 3 only the right still supplies p.

Eight reuses in that scan had different raw relation lists, covering the row and tuple variants of this example in both construction orders with a default or formula. I found no shared template that needed two incompatible decisions on a live pair. All 60 placement cases, including reversed construction order, match on new and prior. Pushed matches the 40 row and tuple cases and refuses the 20 recursive ones.

## Read separately from the measurements

- `4f0195264` distinguishes the prefix of a recursive field's own gates in `createOwnQuestions.ts`. Two paths to F now have different names when one passes E first. An extra prerequisite must be retained even if the surrounding list is identical.
- In `4e0f58c2e`, `findStanding.ts` lifts a child through its actual hosts before it finds the longest root rank. `findRoot.ts` then checks reference counts at each level. This matters when a reference and its target both put the same property first. `rebaseStanding.ts` changes the outer prefix and preserves the reference counts below the input.
- In `3a2b21885`, `listSiteRelations.ts` removes impossible co-occurrences. `excludesWay.ts` only compares positive tag conditions at the same climb distance, group and property, and it tests for an empty intersection. Two overlapping enums, or a tag on a row and a tag on the outer object, do not imply exclusion. A hidden field alone proves no exclusion. The polarity test uses the authored gate path and climb, so two separate expressions with complementary text are conservative.
- `isPassed.ts` first requires every gate name of a replacement way to be in the pair's combined prerequisites. It then requires that way to win under **every** listed relation of its enclosing sites. Retaining an extra relation can cost a question. Dropping a real one would change the winner. A single relation in `bindSelectionPlan.ts` can be fixed even when the place stores it. A list with several relations makes the selection conditional.
- `bindTemplateRoot.ts` includes layout and ordered relation records in its key. `listOrderQuestions.ts` omits both a pair that never coexists and the simple fixed case in which both orders already say “before”. `listRelations.ts` interprets the omission as list order. Those two situations can safely reuse a template only because the first pair is never compared there. The key retains reversed order, a tie, and a change decided by a question. The place supplies its own gate lists.
- The argument for `listStands` needs to show that the retained ways cover the relations of the last one whenever the parent order can reverse. The independent check above found a case that invalidates the simpler argument in the comment.

## Scope and reproducibility

I reviewed the messages for `4f0195264`, `4e0f58c2e` and `3a2b21885`, the source diff from `654f290fb` and the two generators. The answer table in the diff adds 826 rows. I inspected the generated table in aggregate. I ran no Vitest groups. Each engine came from its own Git archive, with the checkout's dependency directory linked at the root. I ran one heavy process at a time. “New” denotes `3a2b21885`, “prior” denotes `654f290fb`, and “pushed” denotes `71da364f8`.

The coordinator took over the earlier review files. I stopped the broad model requery before it wrote an answer file. The scope here is the new relation probes. The eight mixed-group witnesses from the model commit are a separate control.

I used the model at `02fae9764` through the main checkout's built `tools/model-scenes/answers.mjs --file` with absolute file paths. For engine verdicts I used the package's `node --import tsx tools/model-scenes/compare.mts <answers> --report <file>`. The judge compares live addresses, their own values and the full output at each input. It returns the first difference per case. It treats named admission refusals separately from unexpected construction failures. The channels check additionally compares the same authored schema across versions, including key order.

### How the added forms distinguish the cases

[The generator](generate.mjs) enumerates the two-way grid before the triples. [The selection](plan.mjs) uses no random draws. A means a equals 1 and B means b equals 1. All 25 ordered pairs drawn from always, A, the complement of A, B, and A with B run in a row, a tuple slot and a nullable recursive property. Each pair has two paths to D, or a path through E to D and a direct path to D. Each has a default, numeric formula, numeric handler or output option. This accounts for 600 of the 1,000 distinct schemas and handler tables. The 1,000 remain distinct after recursive sorting of object keys in the schemas and handler tables. There are 288 further pairs under shared prerequisites, both orders, constant or enumerated tag values, a hidden tag, two objects with the same tag name and inner versus outer row tags. The remaining 112 have three ways. The total by placement is 341 rows, 330 tuple slots and 329 recursive properties.

For a condition and its actual negation, I supplied the model with complementary numeric `active` expressions and gave the engine `then` and `else` of the same test. Two independent active expressions test values but cannot exercise the check for opposite polarity of one authored condition. A group with overlapping labels is outside the Lean adapter's contract. For `anyOf` with labels [1,2] and [2,3], the guard spellings `kind !== 3` and `kind !== 1` cover the sampled domain {1,2,3}. A throwing guard has no Lean equivalent for the report. Its value control stays false on the tested inputs. Only the engine traces establish diagnostics. The extra forms extend coverage beyond the 1,000 direct model forms.
