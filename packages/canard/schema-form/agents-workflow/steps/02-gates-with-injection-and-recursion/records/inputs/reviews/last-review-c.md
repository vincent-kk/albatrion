> 대상은 작성한 사람과 합친 사람만 보았던 커밋이며 `a4ee96d39`에서 보았습니다. 지적 1은 `8ea1b8e8e`, 2는 `4f82286f5`, 3과 4는 `3b522a820`, 0과 -0은 `a2579d6b6`에서 고쳤고, 5와 시험이 없던 줄은 `66a824c71`이 시험으로 붙들었습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Last review of step 02, part c: the repairs of the last night

**Result.** No wrong value, no lost error and no crash without a code, so no letter went out. Two findings are about what a list shows of a row that is not there. One is a limit that does not hold. One is a cost of that limit. Four rules can be taken out without a failing test although each changes a result.

Everything stands on a4ee96d39. "Run" means that I ran it there in a bundle of the source, "read" that I read it in the code. `N` is `{ type: 'number' }`. The programs are in probes/; `b.sh` makes the bundle from a copy of the package in `tree/`.

## Findings

### 1. The next row shows `properties` where the row can be no object (run; a188450db, 1237889d2)

`{ g: N, p: { type: 'array', items: { type: ['object','null'], properties: { a: N }, allOf: [{ type: 'null', controls: { active: '/g === 1' } }] } } }` with `{ g: 1, p: [] }`, then `push(null)`:

| Who shows it | Settings without the pieces |
| --- | --- |
| `items` of the list | `{ type: ['null'], properties: { a } }` |
| `jsonSchema` of the row | `{ type: ['null'] }` |

- The same with `['number','null']` or `number` in the piece, with a field of the row in place of the row, in a tuple, and with the `properties` in a piece. With `number` the list shows `{ type: 'number', properties: { a } }`.
- Without a condition on the type both are right.
- DETAIL.md of `reflect` says that a field which takes no object shows no `properties`, and that this holds for an object to which the applying types leave `null` alone. a188450db repaired the node and the handler.
- **Cause (read).** `readOwnSchema` leaves `properties` out by the kinds. `createSiteSelector` attaches the fields of the object without asking the kinds, and `showFields` writes the keyword again.

### 2. The next row shows a field that only some rows have (run; older, d1954f3537; not repaired by 015206be2)

`items: { type: 'object', properties: { r: N, b: N }, allOf: [{ properties: { b: { controls: { active: '/g === 1' } } }, controls: { active: './r === 1' } }] }` with `g` 0:

| | Fields |
| --- | --- |
| `items` of the empty list | `r`, `b` |
| a row with `r: 1` | `r` |
| a row with `r: 2` | `r`, `b` |

- The same where a tag chooses the piece, in a tuple, for a field that is an object, and where the `active` of `b` asks the row (`'../r !== 1'`).
- With the same `active` in a piece without a condition, `items` is right and leaves `b` out.
- DETAIL.md of `effectiveSchema` says that a field in the row is shown only where it is certain to be there, and that a field which the value of the row turns on and off has no entry.
- **Cause (read).** `createPresenceReader` asks the `active` of a declaration only where that declaration is selected. A piece that waits for the row is not selected, so its `active` counts as absent instead of open.

### 3. The merged settings of a field are not bounded by twice the limit (run; 17f741f2c)

DETAIL.md of `effectiveSchema` says that a field keeps at least `RECENT_LIMIT` results and never more than twice as many, which is 1,024.

A field with twelve conditions: six add a keyword of their own, and six each take one object out of an `enum` of seven objects. One condition turns per input:

| Inputs | Merged results held by the field |
| --- | --- |
| 1,000 | 1,001 |
| 2,000 | 2,001 |
| 4,095 | 4,096 |

**Cause (read).** `shareResult` bounds the outlines, and under each outline a list of up to `RECENT_LIMIT` results. An outline does not see into the objects of a list, so many results share one. `keepPresentation` is built the same way; I did not run that one. Where only simple values differ, the heap stayed at 13.6 MB over 6,000 inputs.

### 4. One condition over many different rows costs more with the limit (run on a full machine, so only the direction counts; 17f741f2c)

Rows with twelve conditions of their own, every row another combination, and one outside condition that turns a piece of all of them. Later turns, in ms, against the same bundle without a limit:

| Rows | Limit 512 | No limit |
| --- | --- | --- |
| 400 | 11 to 89 | 6 to 71 |
| 900 | 144 to 438 | 14 to 149 |
| 2,000 | 503 to 971 | 55 to 250 |

Each turn needs a second selection for every row, so the limit is passed from 512 different rows on and every turn selects and merges anew. The fields keep their objects when the condition returns. Rows that share a few combinations are not affected.

### 5. Rules that no test I ran holds, though each changes a result (run)

| Rule | Commit | Form that needs it |
| --- | --- | --- |
| A condition that throws is told apart from one that asks the row (`decideOnce` returns null) | 015206be2 | `oneOf: [{ properties: { z: N }, allOf: [{ type: 'null', controls: { active: '(/q).a.b === 1' } }] }]` in `items`: every row has `z`; without the rule `items` leaves it out |
| The history of the error display goes on | 7828a0550 | `s` changes its type in the batch that sets `touched` to false: without the rule the history of the new node is empty |
| A type under the same condition restricts the container (`restricts`, the gates) | 489206173 | `{ enum: [6], allOf: [{ allOf: [{ type: 'object' }, { type: 'number' }], controls: { active } }] }`: opens as a number node; without the rule it is refused with `ALL_OF_TYPE_REDEFINITION` |
| A type inside an open alternative does not (`restricts`, the context) | 489206173 | `{ enum: [6], allOf: [{ oneOf: [{ properties: {} }, { type: 'null' }], controls: { active } }] }`: an object node; without the rule a number node |

A handler that would see a virtual group as a child is not noticed either (`isShown` in the list of `readShownSite`, 9b67209e7 and d5b1dd136).

### 6. Small points

- **0 and -0.** `isSameIssue` takes two issues whose original holds 0 and -0 for the same, so the next verdict keeps the old one. Inside one verdict both stay, because their fingerprints differ (run; e593e87ea). Twenty-one other pairs are told apart in both places: symbol and hidden keys, holes, Map, Set, Date, bytes, private fields, cycles, causes of an error.
- **A type change and a reset in one batch.** Of about 700 random histories five differed from their twins, only in that the new node had no history of the error display. Each had a reset in the same batch. I did not reduce them and do not know whether the screen shows it (run; 7828a0550).

## The changes taken out, one at a time

Thirty changes, 17 test files with 354 tests. Beside the five of finding 5:

- **Noticed (17):** the tuple that stands now, the use that tells a field condition, the rows of a tuple that stay, the covered places, the stale `properties`, the installed selection, the lasting selections, the open batch of a replaced form, what a leaving field holds, the pending error nodes, the errors of the form, the unbound external errors, a literal in place of a structure, the companion of a null piece, the row beside an alternative, the condition of a tag's definition, a leaf that is no container.
- **Noticed as well (2):** no `properties` without an object, and the definition of a null branch that also stands elsewhere.
- **Not noticed, and I have no form that needs them (6):** a joined condition that stays undecided (719 random forms the same without it); the hand-over of `validationTargets`, of `validationPendingTargets` and of `unboundValidationErrors` (about 1,700 random steps each with late verdicts, and one form made for it); `then` and `else` in the copy of a tag, whose tests of `if` pass without that line (three forms of mine as well); a stated type in `findKindSource`, for which I did not look. Either a test is missing or the line is not needed.

## What held

| What was run | Amount | Result |
| --- | --- | --- |
| Fields that change their type against twins that do not: errors, unbound errors, the form's list, state, with batches, resets, `errors` of the form, rows that cross a tuple, late verdicts | 9,771 steps | the same but for the small point above |
| Rows of a plain list against three tuples, 16 operations | 48 | the same |
| Random kinds against the model: literals, structures, types and null pieces, in a field, a row, a recursion and under a condition | 1,011 answered forms | no wrong value; the others are refusals by name |
| Tags and open branches against the model, new seed | 255 | the same |
| Handlers that write below a field whose type turns, against the model | 661 | the same |
| The next row against the row that comes, with closed tuples and conditions that throw | about 6,000 rows | differences only by finding 1 or in a row with a type conflict, as far as I reduced them (13 forms) |
| What a node shows against a handler, against a fresh form with the same value, and with its events | 865 histories | the same; a node that enters a type conflict tells `UpdateJsonSchema` though its settings are equal |
| Development against production, nodes and settings | 700 forms, 143 of them refused in both | the same |

**Question 3.** The kept answers of rows that are not there, the selections and the merged settings gave the same as a fresh form after every input. **Question 4.** `passesGate` is asked by the row and by the next row. `createOwnSelector` and `createPresenceReader` still compare the decision themselves; I found no form where that differs from `passesGate`, so it is a second place and no defect.

## Not checked

- The full test groups, `typecheck`, `lint` and the render tests. The `Form` component was not rendered.
- The call counts that 88eb0a278, 9b67209e7, ef820e233, 424bcd372 and a4ee96d39 name. I read these five; the comparisons above ran with them in place.
- a06f02c2b, 29a44b45e and da84564c9 were not taken out. The comparison of histories covers the last two.
- The boundary table was not run whole: 1,602 forms of the tables about kinds agree, the rest was not reached. Whether another table holds a rule of finding 5 is open.
- 9df71e417 by its test alone.
- The model answers no `if` and left about a third of my random forms without an answer.
- My 17 files ran in one worker without isolation. There `recentSelections` fails now and then with "Expected an engine after its first operation". The project runs with isolation, and there the file passes.
