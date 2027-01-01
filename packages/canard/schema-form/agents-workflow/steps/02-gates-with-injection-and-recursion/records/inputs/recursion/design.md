> `2e1809b57`에서 시험한 설계입니다. 커밋 1에서 8은 그대로 만들었고, 9(같은 조건을 뿌리 아래에서도 합치기)는 `7bd393ef1`에서 했습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# A region and the place that uses it: the result of the trial

The rule of `regions.md` holds after three additions. With them no compiled template looks for a condition outside itself. Base is `2e1809b57`; the trial is `out/rule-14.patch` (the values, tables and graphs below were judged on `out/rule-12.patch`; the 338 named forms, `load`, `leaf-write`, the stops and the validation on later states of it), a prototype, not a diff to merge. Nothing is committed.

## The rule in its final words

1. **What is decided at an address belongs to the place that uses it**: which declarations apply there, which type stands there, its flags. A region begins below its property. Its first coordinate only stands for that property.
2. **A template (a region, or the row of a list) asks its place yes-or-no questions about its own root, and nothing else about the outside.** It never says by which condition.
   - Does declaration k apply here?
   - Does the condition that the property states itself hold? (Regions only.)
   - Does declaration i come after declaration j? Asked only where conditions decide it.
3. **The place answers from its own graph.** Several ways to one declaration are one answer: any of them holds. An undecided outside is an answer that does not hold. What stands above the root of the place is already a question of the place, so no one looks further than one template.
4. **One registry for the form, for regions and rows.** The key holds the kind, the accepted types, whether the place chooses among declarations, the declarations of the root and how they stand to each other (order, precedence across `$ref`), which declarations share an answer, and two facts per answer: whether `active`s of fields alone can give it, and whether a tag is among its conditions. It holds no condition, no distance and no number that grows.

### What `regions.md` did not foresee, with the form that shows it

| Addition | Smallest form | Without it |
| --- | --- | --- |
| The address belongs to the place | `witness.answers.jsonl` | 8 of 24 forms wrong |
| The property's own condition is a question apart | `aimed/v10/ring under two places` in `region.answers.jsonl` | a tag's field is absent instead of unset |
| Which declaration comes last | `allOf: [if a: $ref D, $ref E, if b: $ref D]`: `orders/bare around a ring/10` in `out/orders.answers.jsonl` | default 1 for 2 |

"Applies" is therefore not enough by itself: one declaration can stand before and after another one, under different conditions.

## Who answers, written out

| Form | What the template asks | Who answers |
| --- | --- | --- |
| (a) `box.e = $ref A` under `active`, `top = $ref A`; `A.next` has its own `active` | `/box/e/next`: does `A.next` apply, does its `active` hold. `/top/next`: only the second | The root graph: the condition of `box`; `./v === 1` of that `A`. One level down the region answers the same two questions for the next one, from the two answers it got and its own `v` |
| (a) `e` and `f` under opposite conditions | the same two questions, one graph | the root graph, a different decision for each |
| (b) a tuple of k positions of `N` | nothing | nobody: a row is its declaration and its position |
| (c) k lists of `N`, each with an `active` | the row of list i: does `items` of list i apply | the graph that holds the list: the list's decision, together with its own answer |
| (d) `N` has a fragment `./v === 1` that holds `in.next = $ref N` | `next`: does it apply, though the condition stands two levels up | the graph that holds both; one level down the condition stands at the region's root, reads `v` inside, and is joined with the answer from outside |

Run on the trial, all of these forms equal the model; `2e1809b57` throws on both forms of (a). Graphs, the root included: (a) 3 and 2; (b) 6, 10, 18 for k = 2, 4, 8; (c) 3, 5, 9 (`2e1809b57`: 5 and 65 for k = 2 and 4, out of memory at 8); (d) 3.

## Judged

One version of the trial, everything in this table run anew with it:

| Forms | Result |
| --- | --- |
| `random` of the values review, 3,036 | 3,035 equal; `gated/60058` is the twelve levels the model prints |
| `region` 76, `witness` 24, `suppliers` 3, `kinds` 200, the row winner | all equal |
| The 3,895 of the design | 3,890 equal; the 5 others (`once-shared-3`, four `plain-null`) differ the same way on `2e1809b57` |
| My 1,121 distinct random forms, 3,864 readings, two to four uses | 1,110 equal, 10 refused as on `2e1809b57`, 1 (`regions/204`) an authored type error on both |
| Both answer tables, forms without recursion included | 35,124 forms, no verdict differs from `2e1809b57` (32,215 equal, the same 24 different, the rest refused by the same name) |
| `gatedRecursions` against the same form built anew, 200 forms, 1,191 inputs | 197 hold; 102 failed on `2e1809b57`. (b) and (c) of your message are gone. The 3 others name one thing: the table of blueprint nodes grew while the comparison settled again. `2e1809b57` has no such line; I decide it in commit 2 |

Graphs for k = 2, 4, 8: k conditional lists 3, 5, 9; k pieces with an object each 3, 5, 9; one definition used k times 2, 2, 2. n definitions that hold each other: lists 4, 8, 16; tuples 7, 15, 31; properties 4, 14, 58; properties and lists 9, 27, 83; properties and tuples 13, 39, 107. No family has more graphs than places of use (n definitions with n children each have n²), and none grows with the paths. One tuple of k takes 2k + 1 without a condition, because its first use goes by the name of the outer place.

| Calls | `2e1809b57` | Trial |
| --- | --- | --- |
| One row more under k branches, k = 4, 8, 16 | 17,856 / 76,188 / 668,244 | 11,756 / 19,156 / 45,092 |
| `leaf-write` at 64, 256 | 1,634 / 1,634 | 1,565 / 1,565 |
| `load` at 64, 256 | 61,160 / 254,942 | 61,071 / 253,893 |

## What goes

- **Finding a condition of another template**: `bindGateRead`, `GateBinding`, `GateChain`, `describeGate`, `graph.gateBindings`, `graph.siteGates`, `connectGates` with `gatesAt` and `findSuppliers`, `matchesGateChain`, `gateSuppliers`, `readSuppliedDecision` and its branches in `readConsumed`, `readRecursiveConsumed`, `readShownFact` and `readExternalTargets`. In the judged version `bindGateRead`, and a row that reads a condition of its parent directly, throw. No form of the table above reached either.
- **Finding a template**: `readAncestorTemplate`, `itemKey`, `regionsByBinding`.
- **Changing an occurrence into a region's root**: `switchRegion` with its ten journaled columns and `readInstanceRank`'s half in it. Three journaled columns stay.
- The line for the cache key of `resolveSelection.ts` is not needed: an answer has one supplier.

## What stays, and what is new

- **New**: `bindOutside` (writes the root in its own terms), `bindPlaces` (binds the answers of a place), `connectAnswers` (17 lines, hands each answer over at installation), the columns `contentTemplate`, `contentLocal` and `contentMap` (template, coordinate and instance of what lies below an address; the same as those of the address, except at a recursive property that opened). A choice made once when the property opens, not at every read.
- **Values above the root** (`../x`) stay the recursive reads of today, resolved at the real ancestor.
- **Two readers still look behind an answer**, at the conditions the place bound for it: the first reading of loaded data and the names an object reserves. Both must tell the `active` of a field from the condition of a fragment. They follow the place, they search nothing.
- **Readers**: `readers.md` lists which readers of the three columns mean the address and which mean what lies below it.

## Needed from the other branches

- **`compile/buildNodes`**: `BlueprintNode.rebind(declarations)`, which builds the children of a template from declarations with other conditions. Children inherit the conditions of their parent, so without it the conditions return one level down. The nodes and fragments it makes are ordinary members of the published blueprint, with ids of the same count: the records of the tree carry them, and the validation looks both up by id. Its key needs order and precedence as a relation; `describeInputOrder.ts` should serve.
- **`readAdmissionFeatures`**: the trial visits each binding once. With the walk of `2e1809b57`, `gated/30246` takes 27 seconds to compile there, and the trial did not end within 8, most of it in that walk. With the short walk it takes 2.
- **`explode-trial.diff` has a defect**: with it applied, the two `overlay-*-child-1` forms differed and a deferred expression was not compiled ("No compiled expression at …"). Both ended when I took it out. I have not checked `b11d57c78`.

## What the validation needs (found after the first version of this page, run)

The answer tables compare values only. The validation tests on the trial showed what they cannot see.

- **A defect of `2e1809b57`**: below a condition, a recursive form shows the errors of branches it did not select. `next` as a list of the definition with an `active`, or `next` inside a branch, with a tag that picks the branch: `/u/next/0/value` keeps the `minLength` of the other branch at every level. The forms are in `out/route-base-copy.txt`; without a condition the same form is right.
- **Cause**: a fragment that is made after the blueprint was published is not linked to the fragment around it (`createDeclaration.ts`, `!context.isPublished`), and `readRouteIndex` keeps its index of parents for good.
- **Repair on the trial**: a fragment names its parent (`parentId`), and `isBelowOffBranch` follows that. All rows of the probe agree with both validators I tried (`ajv6`, `ajv8`).
- **An answer is no evidence.** `prepareDeclarationEvidence` binds a condition to its host by a fixed distance. A condition around a template has none, and the record at the place already holds the evidence. So the validation passes over it. With the distances of today a deeper level points to the wrong host.

This is a commit of its own, before the region asks its place.

## Not solved, or worse

- **`load` and `leaf-write` are below their limits** since the three columns: 61,071 / 253,893 (limit 61,160 / 254,942) and 1,565 / 1,565 (limit 1,634).
- **Three shapes of the second review**, calls of the compiler. `bindGateRead` is gone from all of them, but only the first gets cheaper:

| Shape | `2e1809b57` | Trial |
| --- | --- | --- |
| Pieces in pieces, 2, 8, 32 | 3,071 / 24,267 / 644,011 | 3,474 / 20,659 / 276,959 |
| A tag whose kinds share the child, object, 2, 4, 8 | 5,926 / 26,301 / 196,367 | 7,184 / 33,454 / 264,342 |
| The same with a list | 4,953 / 16,085 / 79,869 | 6,033 / 19,620 / 95,806 |
| A fragment that names a field k levels down, 2, 8, 32 | 2,654 / 10,712 / 88,304 | 3,067 / 14,147 / 190,947 |

  In the tag forms the conditions themselves grow with the third power (584 for k = 8): each of k kinds holds the definition again, and the same condition is kept once per way to it. The rule merges ways at the root of a template only. Merging them below the root as well is a possible step after this one; I have not tried it.
- **Compile time** is no loss: 151 of my random forms take 1.6 s for 2.8 s, with 910 graphs for 2,477 and 29,214 coordinates for 58,293.

## Order of the commits

Decided by the coordinator on 29 December: build it in this order, on the step branch once it has `3aed1bb9c`, commit 6 of item 6 and the templates (`33d1c641d`).

1. **The address belongs to the place** (the three columns, the readers). Failing first: the 8 forms of `witness`, `gatedRecursions 4` and `18` in the comparison with a form built anew. The fixtures of that comparison learn the columns in the same commit. Before it is reported: `load` and `leaf-write` at or below the list, stopped inputs at every call, 1,000 repetitions.
2. **A fragment names its parent.** Failing first: a tag with a list and with a property, `ajv6` and `ajv8`. Says what a fragment made after publication must name, and whether `3aed1bb9c` shows the defect in a recursion without conditions.
3. **`rebind` in the blueprint**, with its own test. Changes no value.
4. **A region asks its place** (the three questions, one registry). Failing first: finding (a), the two suppliers, `kinds`, the row winner, `orders`. The three questions stay in one commit: with the first alone, forms that are right today become wrong. The third question goes into `DETAIL.md` with its form. Stopped inputs at every call and 1,000 repetitions.
5. **A row asks its place**, in every form. Failing first: graph counts of (b) and (c), one row more under k branches, `out/min.answers.jsonl`.
6. **The search goes**: everything under "What goes", with `listReaderDifferences` following the answers independently.
7. **One answer for the depth limit** below a closed level (`exceedsDepth.ts`).
8. **Documents and names** the review lists, where they still stand; the pinned totals of the workload tests, after the comparison passes.
9. **Equal conditions below the root are merged**: tried for one hour, measured by the table of the three shapes.

Each commit changes the documents first. The forms of the reviews go to `boundary-answers.jsonl` with the commit that makes them right.

## Run, and only read

- **Run**: the numbers of the trial and all verdicts, on my copy, with scripts of my own. For `2e1809b57` I ran the verdicts, the comparison with a form built anew, the graphs of (c) and the compile times. Its calls come from the second review and from `call-counts.tsv` (I count 60,644 / 252,890 for its `load`).
- **Not checked**: undoing. No input was stopped halfway on the trial, and `regionAt` and the handed over answers are new things to undo. No type check, lint or `vitest` ran, and the full test groups have not seen the trial. The first two belong to commits 1 and 3.
- **Read only**: that `connectGates`, `matchesGateChain` and `readSuppliedDecision` can go. They work only on what `bindGateRead` reserves, and I have not deleted them. Also that `describeInputOrder.ts` serves; I read the report of that branch, not its code.
- **A warning from the trial**: at first a row asked its place only in forms that hold a recursion. Applied to every row, the rule gave 3 wrong values in 2,451 forms without one. The cause was a short cut of mine (a field without a selection of its own always kept its name), and a recursion beside the row was enough to show it. The short cut and two tests for "the form holds a recursion" are gone. `out/min.answers.jsonl` has the smallest forms.
