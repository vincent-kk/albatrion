# The nesting rule: result of Vincent's discussion (12-12, session "ruleer")

This answers `nesting-rule.handoff.md`. Vincent discussed the rule in the session "ruleer" and ordered this result to be sent to the engine-rebuild session. Nothing in this file was run: every value marked "derived" is derived by hand from the rule text; values marked "run" come from the runs already recorded in `S/definer-points/REPORT.md` and `S/nesting-review/REPORT.md`.

The agreed rule text is in `nesting-rule.consensus-text.md` (same directory), section "2. 완전한 수정 규칙 — 30줄", lines 01 to 30, in Korean, verbatim from the reviewer that wrote it. This file states the decisions, the one amendment to that text, and what is left to the engine session.

## 1. The decision in three sentences

1. SELECT (one field, one single-valued setting, several active declarations): compare the declarations' schema paths from the ROOT, step by step, with the rank vectors the model already has (property/tuple/items 0, `allOf` 1, `then`/`else` 2, `oneOf` 3, `anyOf` 4; inside one keyword the later entry is stronger; a path that is a prefix of another is weaker). This is the row "Declaration order" as it stood before 12-12 17:4x, unchanged.
2. FILL (values): supplied data is protected first; then defaults fill from the outermost container inward, each only what is still empty. This is the row "Initial containers" as it stood before 12-12 17:4x, unchanged.
3. DEPART: the field's own departure setting first; only when the field has no own setting at all, the nearest leaving ancestor's setting and the portion of its replacement. This is the row "Departure", unchanged.

So the tentative nesting rule of 12-12 17:4x to 17:5x (the row "The nesting rule" in decisions.md, and `nesting-rule.md`) is WITHDRAWN as a whole. The two rows it claimed to replace stand again.

## 2. Answers to the handoff's five questions

| Question | Decision | Vincent's words in the discussion | Against today's engine |
|---|---|---|---|
| Q1 nested default values | Outside first. A default never overwrites; it fills what is empty, and the outer place fills first. | He required the three schemas of section 4 to give the author's expected values: "제안한 스키마 모두 기대한 동작이 나와줘야해". | Same (run: CA/GB, PEN×12/PAD×12, LHR→CDG). |
| Q2 fragments at different levels | The fragment attached to the OUTER schema wins. | After the design argument of section 3: "흠. 좋아." | Same. |
| Q3 kinds on one schema | `allOf` < `then`/`else` < `oneOf` < `anyOf`, kept. It is documented as a fixed tie-break, not as rarity or specificity. | "그래 유지하자." (He first asked for `oneOf` strongest as a "rarity" order and withdrew it after the review.) | Same. |
| Q4 a field's plain declaration never beats an active fragment | Yes, stated as the rule. It is the purpose of fragments. | "프로퍼티에 직접 적은 설정을 조각이 이기게 하는게 원래 목적이 맞아. 그래야 특정 조건이 만족되었을때, 설정값과 fallback 을 만들 수 있을거같아서." | Same. |
| Q5 development warning on a collision | Not added. | "넣지 않아요" | Same. |

One decision is NEW policy (not in the handoff):

- **A `$ref` with sibling keywords.** When the referencing site and the reference target state the same plain single-valued setting for the same field, the referencing site's sibling declaration wins, whatever the order of the keys in the schema object. Example: `$defs.toggle = {type:'string', default:'TARGET'}` and `mode = {$ref:'#/$defs/toggle', default:'SITE'}` give 'SITE'; `shipping = {$ref:'#/$defs/address', properties:{country:{default:'CA'}}}` over a target `country.default: 'US'` gives 'CA'. It does not apply to a fragment inside the target (that competes by SELECT and beats the site's plain declaration) and it does not apply to accumulating keys. Vincent: "아 어 이건 괜찮네. 이걸로 하자." What today's engine gives here is NOT KNOWN: nobody ran it. If today gives the target's value, this is a product change, and Vincent is to be told its cost before it is built. This is line 11 of the consensus text.

Two points Vincent did not decide by a sentence of his own; state them as such in decisions.md:

- **Load against an ordinary operation.** The consensus text (lines 18 to 24) keeps the model's difference: a load or reset fills the inside of an accepted container from the container's default, outside first; an ordinary operation gives a newly appeared field its own default only when that field itself is empty, so `push({})` skips the item's object default and fills the empty children from their own defaults (run: initial rows `{A,1}`, `{B,1}`, pushed row `{P,7}`). All three reviewers recommended keeping it. Vincent saw it listed as kept and then ordered this result to be sent; he was not asked about it separately.
- **Virtual groups.** Line 13 of the consensus text (a group's declaration for a member ranks above the member's own and below the owner's fragments) follows MODEL.md. Vincent's decision of 12-12 16:4x (the row "Virtual group") refuses `default`, `derived`, `injectTo`, `inactiveValue` and `unsetOnInactive` on a group when the form is built, so line 13 has nothing left to order for those keys. AMENDMENT: strike line 13 from the adopted text; the row "Virtual group" governs, and MODEL.md's group-default passages are the ones that are behind. This amendment is the discussion session's reading of his earlier decision, reported to him as such; he did not object.

## 3. Why outer wins (the argument Vincent accepted)

- A fragment kind carries validation meaning (`oneOf` asserts exactly one match), so kind must not be the lever an author pulls to win across levels; kind decides only between fragments attached to the same schema.
- With outer-wins every outcome can be written without new syntax: the composing author sees the whole form and removes their own line to yield. With nearer-wins a form owner cannot impose a root policy over a module's own fragment without editing the module (the review's INEXPRESSIBLE scene L).
- JSON Schema leaves the choice among multiple annotation values to the application and, in its own example, calls the referencing site's value "more specific" than the reusable schema's (2020-12 Core, "Distinguishing Among Multiple Values": https://json-schema.org/draft/2020-12/json-schema-core.html#name-distinguishing-among-multip ; read in the discussion).
- It is the direction FILL already has.
- The cost, accepted: a sub-schema cannot override a fragment of an outer schema. This reverses Vincent's word 5 of the handoff ("루트조각을 하위 스키마가 못덮어쓰잖아 … 이건 이상하지 않냐"). The adopted text must present this as a composition policy (paths compared from the root), not as a law of specificity.

## 4. Scenes and their values under the decision

Values are derived by hand from the rule unless marked "run".

| Scene | Value | Today (run) | Note |
|---|---|---|---|
| R: shared address by `$ref`, `country` default 'US'; root default presets CA and GB | CA, GB | CA, GB | FILL |
| A: array default rows PEN, PAD; `items.default {qty:12}`; field defaults 'NEW', 1 | PEN×12, PAD×12 | same | FILL |
| T: tuple default `['LHR']`; position defaults JFK, CDG | LHR → CDG | same | FILL |
| H: outer default 'due' against the field's own 'net30' | due | due | FILL; the author's expectation (net30) is not met, accepted |
| Parent's branch selected by a discriminator gives `delivery` default 'express'; the field's own default is 'standard' | express | this exact schema was not run; in the run D2 (the parent's `allOf` part against the child's own) the fragment wins | SELECT |
| L: root `then` 'hold'; the module's own `allOf` 'air'; the field's own 'ground' | hold | hold | SELECT, outer fragment |
| X: the field's own `allOf` 'textarea'; a root `allOf` 'text' for that field | text | text | SELECT, outer fragment; expectation (textarea) not met, accepted |
| D3: root `allOf` part, the parent's `allOf` part, the child's own | the root's part | the root's part | SELECT |
| U: same schema, `anyOf` 'promo' and `oneOf` 'express', both selected by the discriminator | promo | promo | SELECT, kind order |
| P: the field's own 'fr'; a root `allOf` entry 'en' | en | en | SELECT; accepted as the purpose of fragments |
| J: the field's own `derived` ×2; a root `then` gives ×5 | ×5 while the condition holds | 8 → 20 | SELECT; accepted |
| M: two `allOf` entries state the same key | the later entry | same | document that reordering changes the result |
| C: parent's `controls.fields` 'USD' + readOnly; the field's own 'EUR' | EUR, locked | same | the owner's setting binds at the owner's path |
| The same `controls.fields` written inside a root `then` | USD | not run | it binds at the fragment's path |
| E, F: departure replacement; form-wide clear | as decided 12-12 | same | DEPART |

A correction made during the discussion, to be kept in the adopted text (lines 02 and 03): a plain `anyOf` or `oneOf` (no explicit condition, no discriminator) does not select by a validation match; it contributes settings only as the sole selected shape at that address. Contributions selected by an explicit condition or a discriminator all take part, and among them the later entry wins. So every "chosen branch" above means a branch selected by a condition or a discriminator.

## 5. What the engine session is asked to do

1. Record the decision in decisions.md: withdraw the row "The nesting rule" (12-12 17:4x) and state that "Initial containers", "Declaration order" and "Departure" stand; add the new `$ref` sibling policy; state the two points of section 2 that Vincent did not decide by his own sentence exactly as that section words them.
2. Run the nine checks in `nesting-rule.consensus-text.md`, section "4. 엔진 팀의 실행 확인 목록" (each has a schema and the two possible values), EXCEPT G6: under the row "Virtual group" a group `default` is a build-time refusal, so check the refusal instead of a value. Report to Vincent, before building anything, every check where today's engine differs from the adopted text; the `$ref` sibling checks G2-a and G2-b are the ones expected to matter.
3. Bring MODEL.md's virtual-group passages in line with the row "Virtual group".
4. In the consumer documents: say that the kind order is a fixed tie-break and not specificity; say that reordering `allOf` entries changes the result when two entries state the same key; say that an ancestor's active fragment outranks a field's own declaration and fragments while the parent's `controls.fields` is weaker than the field's own; say that a load fills an accepted empty object from the container's default while `push({})` does not take the item's object default.
5. Not known yet, to be measured by the engine session: how many repository tests and judge scenes change. The expectation that the number is small (the decision is today's order plus the `$ref` policy) is an estimate, not a result.

## 6. How the text was reached

Reviewed by three parties besides Vincent, none of which ran the engine: the discussion session (Claude), a Codex worker (gpt-6-astra, high effort; two rounds; it wrote the 30 lines and read MODEL.md and decisions.md), and a Cursor worker (two rounds; it read MODEL.md only, re-derived the ten listed results to the same values, named six gaps after round 1 and judged all six closed after round 2: "30줄을 쓴 그대로 채택"). The first Codex review had argued for "nearer fragment wins with an explicit force mark" and for diagnosing kind collisions; in the consensus round it agreed to outer-wins and the fixed kind order under the stated conditions (no new syntax, 1.0.0 compatibility, no warning).
