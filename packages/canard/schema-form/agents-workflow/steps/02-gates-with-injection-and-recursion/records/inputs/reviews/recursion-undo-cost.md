> 대상은 `7e0b725d0..4c9d1eb1a`입니다. 막는 지적 1은 `7bd393ef1`, 2와 3은 `c78eed71d`, 막지 않는 지적 2와 3은 `b3dd3f560`에서 고쳤습니다. 참조 옆에 설정을 적은 정의의 비용은 남았고 [prepare의 계약](../../../../../../src/core/engine/processes/calculate/processes/prepare/DETAIL.md)에 한계로 적혀 있습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Item 7 anew, conditions beside a definition that refers to itself: structure, undoing and cost

Reviewed: `7e0b725d0..4c9d1eb1a`. Paths start at `packages/canard/schema-form/src/core/engine/processes/calculate/`; `P/` is `processes/prepare/utils/compileGraph/utils/`, `S/` is `processes/settle/`. Everything marked (run) ran in a copy of `4c9d1eb1a`; everything marked (read) did not.

## Verdict

**It does not pass. Two findings block, and one test is red.**

1. The work of one row, or of one level that opens, grows with the third power of the pieces that bring the recursion, while the same fields change.
2. Five rules of the new code can be broken without a test that sees it. One of them gives wrong values.

Undoing passes, and the structure holds: a template asks its place, and nothing searches any more.

| Point | Result |
| --- | --- |
| Structure | Every reader of a decided fact asks the place, except the known `attributeSource`. No function searches for a condition outside its template. Leftovers and stale documents below. |
| Undoing | Passes: 11 forms, 23,984 stops, 4,013 chains of three discarded inputs, 9 times 1,000 turns on the engine and 7 times on the public tree, 17 runs of two forms on one blueprint. No trace, and no table that keeps growing. |
| Cost | Depth, rows and places of use add nothing in kind to the same form written out without `$ref`. Pieces do: finding 1. |
| Tests | 12 of 17 broken rules are seen, 5 are not: finding 2. One pinned expectation is stale: finding 3. |

## Blocking

### 1. One row costs the third power of the pieces that bring the recursion (run)

Smallest form: `N = {v: number, allOf: k pieces, each {controls: {active: '/ci === 1'}, properties: {next: {$ref: N}}}}`, `top` is `N`. One piece applies.

| k | 2 | 4 | 8 | 16 |
| --- | --- | --- | --- | --- |
| conditions in the template of `next` | 8 | 64 | 512 | 4,096 |
| the same for k kinds of a tag that share the child | 8 | 64 | 512 | 4,096 |
| `next` and `rows` in each piece, one row more: calls (11 occurrences change) | 4,961 | 9,817 | 41,369 | 271,129 |
| one row less: calls (11 change) | 951 | 2,293 | 11,937 | 85,945 |
| the only piece begins: calls (15 change) | 4,807 | 8,609 | 29,629 | 164,309 |
| two levels written out without `$ref`, one row more (7 change) | 1,566 | 2,012 | 3,744 | not run |

A tree of blocks with eight kinds has this shape. Two causes:

- **An answer gets several numbers.** `P/compileSelectionField/readGateNumber.ts:19` puts the prerequisites into the number of every condition, answers included. A template holds each answer once (`getAnswerGate`), whatever stands around the declaration that needs it. So `#answer/1` below answer 0 and below answer 3 get two numbers, and every condition that needs `#answer/1` is bound twice, at the same host with the same bound prerequisites (`node out/new-dump.cjs 2`: conditions 7 and 12).
  Smallest repair: leave the prerequisites out of the number of an answer (`evidence/one-number-per-answer.diff`, two lines). Tried: 6, 16, 64 and 256 conditions; the piece that begins costs 61,484 calls at k = 16; 3,160 of 3,161 recorded model answers are equal, and the other one is `gated/60058`, which the design names as equal up to the twelve levels the model prints. The author's tests did not run with it.
- **One declaration that comes in k ways is contributed k times below the root.** With the first repair, the template of a row still binds 4,352 conditions at k = 16, and one row more costs 31,065 calls at k = 8 and 182,809 at k = 16. This is commit 9 of the design, "equal conditions below the root are merged", which is not in the range.

No document of the repository names either. If the second part is left for later, it belongs into `KNOWN-DEFECTS.md` with this table.

### 2. Five rules whose break no test sees (run)

Each rule was broken alone. The tests: 305 beside the new code and the 114 of `boundaryAnswers.workload.test.ts`, for the first rule also 915 of `wave/`, `settle/utils/`, the recursive readings and `modelAnswers.workload.test.ts`. The full groups did not run.

| Broken rule | Place | Does a value change? |
| --- | --- | --- |
| A rule below a recursive property that reads the property as a whole is registered at the property | `S/utils/instances/expandPropertyRegion.ts:34-35` | **Yes: 54 of my 135 forms** |
| The key tells whether `active`s of fields alone can answer | `P/bindTemplateRoot.ts:104` | in none of 4,219 forms |
| The key tells whether a tag is among the conditions | `P/bindTemplateRoot.ts:105` | in none |
| The key tells whether the place chooses among declarations | `P/compilePropertyRegion.ts:36` | in none |
| An implied condition is dropped only with its polarity | `P/bindTemplateRoot/bindPlaceAnswers/dropImplied.ts:41-42` | in none |

- **The first one.** `N = {v: number, w: {type: number, default: 1, active: '((../) || {}).v === 1'}, next: {$ref: N, active: '../v > 0'}}`, `top` is `N`. Load `{"on":0}`, merge `{"top":{"v":1}}`, merge `{"top":{"next":{"v":1}}}`. The reviewed code gives `/top/next/w` = 1, the broken one no value. The model has no formula that reads an object, so its tables cannot see this. Repair: this form as a behavior test (`scripts/whole.ts` has it with 134 others).
- **The other four.** I judged 3,161 recorded answers, 878 of the author's own forms (855 equal, 18 different and 5 refused before and after each break; the differences I looked at are forms in an older spelling of the tool or the list names below) and 180 made for this: two places that bring one definition by a field's `active`, a fragment, its negation, two ways, both signs, and a tag, in rows and in a recursion (`scripts/shared-forms.mjs`). Nothing changed. Either a form is missing or the fact is not needed. `DETAIL.md` (`template-place`) states the first three as contract, so each needs a form that fails without it, or has to go. A fact in the key that nothing needs builds templates twice.

### 3. `boundaryAnswers.workload.test.ts` is red at `4c9d1eb1a` (run)

"settles the forms of tagged as the model answers" expects `refused: {ref: 4}` (lines 82-84). All 16 forms settle and equal the model. The line came with `4a77cca9c` and was not taken out when the merge brought both branches together. Repair: remove the entry `tagged`. Until then the test hides other breaks: five of my broken rules looked caught by it at first.

## Not blocking

1. **Three paragraphs describe the search that is gone (read).** The next change would follow them.
   - `processes/prepare/DETAIL.md:25`: a condition across a recursion keeps "its key, the reading place and the distance to climb". The same document says under `template-place` that a template looks for no condition outside.
   - `steps/02-gates-with-injection-and-recursion/ALGORITHMS.md:108`: conditions of the shell and the first place are matched, others are found by climbing to the first ancestor whose prerequisites agree, and several suppliers are all subscribed. Lines 110 and 112 give the old keys of regions and rows. Line 100 says that conditions together with handlers are refused with `controls.inject`; the reviewed code opens them (scene 8 of the stops runs such a form).
   - `steps/03-remaining-features/KNOWN-DEFECTS.md:20`: `readAncestorTemplate` and the factorial number of graphs. The function does not exist any more, and the design measured 4, 8 and 16 graphs.
2. **Ten journaled columns have no writer (read).** `template`, `local`, `instanceMap`, `rank`, `selectionAt`, `placeChild`, `installValue`, `readAccepted`, `acceptAt`, `formulaAt` in `structures/state/constants/journaledColumns.ts:5-14`. Only `switchRegion` wrote them. They tell a reader that a place can change its template. Repair: remove them.
3. **`structures/state/utils/address/readChildPosition.ts:16-17` cannot be reached.** Its comment says that an opened property "is the first coordinate of that region", the opposite of `settle/DETAIL.md`. An error put in front of the branch was reached by none of 907 and 305 tests, nor by the inputs of my 11 forms (run). Repair: `return state.local[at]`, and the comment.
4. **A closed level is still judged by its way of being closed (run, `scripts/limit.ts`).** Data of 601 levels: below `next: {$ref, active: '/on === 1'}` with `on` 0 the load ends with `structureLimit`; the same data below a fragment loads. 500 open levels followed by 100 closed ones: refused with an own `active`, loaded with a fragment. The cause is `S/utils/install/exceedsDepth.ts:38`, which reads `plan.loading` of the template. The changeset speaks of a closed fragment only, so the words hold. It is commit 7 of the design.
5. **`compileUnit.ts`, `array`, says "the array occurrence in the enclosing graph" (read).** For a region it is the parent of the property (`openTemplate.ts:48`), and `inheritsSelectedGate.ts` and `isReferenceEdge.ts` climb by it.
6. **`readRecursiveConsumed.ts` still repeats the rule of `readConsumed.ts` (read)**, finding 3 of the first review.
7. **`compileSelectionField/bindSelectionPlan.ts` reaches into `bindTemplateRoot/utils/findRootSite` (read).** Two functions use that helper, so its path tells its reach wrongly.
8. **`isTagged` of an answer is true when one of several ways has a tag (read), where the same address without a template needs every way to have one** (`createAnswerGate.ts:26`, `bindSelectionPlan.ts:42`). I found no form that shows it: 48 forms with a tag, a fragment and both equal the model (`scripts/tagged-forms.mjs`).

## Structure: the readers

The list with file and line is in `readers.md` beside this file. In short:

- **One way for the decision in effect**: `readSelection` for declarations, types, defaults, output lists, formulas, flags and handlers; `matchesGate` for conditions; `compareWays` for the order.
- **One way for a decision read otherwise**: `readPlaceAnswer`, for the first reading of loaded data and for the names an object reserves. Both follow the conditions the place wrote down.
- **Asks a template**: `attributeSource` (`collectOutcome.ts:86`, known, in repair). `exceedsDepth.ts:38` reads the loading layout (finding 4 above). `readInjectionStep.ts` and `readInjectionInputKeys.ts` take the first declaration of a name where nothing is installed; that is older than the range.
- **Marks over the whole form** that are left: `hasRecursiveLayout` (five places), `hasRecursiveReads` (`notifyItems.ts:25`), `hasPlacedRanks`, `admission.recursiveProperties`. None decides which declaration applies.

## Undoing (run)

Each input was stopped at evenly spread calls of the calculation. After each stop the whole captured form was compared with a copy taken before it, and every registration of a reader was worked out again from the mounted instances. Every sixth stop was the first of three discarded inputs, of which the last was a different input; then four good inputs were compared with a form built anew.

| Form | Stops | Chains |
| --- | --- | --- |
| two recursions open in one input, the second has no end | 961 | 162 |
| two recursions open, the first has no end | 641 | 108 |
| two recursions open, the second passes the field limit | 543 | 92 |
| a region closes under two answers, through a value, `null`, a row and a condition | 3,805 | 635 |
| rows with open levels go, come and move, in a tuple with a rest | 3,358 | 560 |
| the place decides the order of two declarations | 2,938 | 490 |
| a tag at every level | 2,883 | 482 |
| formulas and conditions that throw while levels open | 2,756 | 462 |
| handlers open, close and throw | 2,980 | 499 |
| a handler without an end below the second recursion | 180 | 32 |
| resets, context, lists of lists | 2,939 | 491 |

- **1,000 turns with a changing depth, nine ways.** No list, map, set or column of the form or its compiled graph is larger in the last 36 turns than in turns 164 to 200, and the values equal those of a form that got the last 72 turns alone. Published data is left out of the sizes, because its depth changes.
- **The blueprint** (asked for later). Seven ways of 1,000 turns on the public tree, with a validation every 25th turn: the numbers of nodes and fragments are the same at turn 0 and 999, and no list, map or set reachable from the root is larger in turns 775 to 1,000 than in turns 200 to 425. The 200 `gatedRecursions` with their inputs 40 times over: 62, 105 and 186 gain one node, once, in the first cycle. Of 3,036 random forms with their inputs 5 times over, 33 grow after they were built, and none after the second cycle. A place is built late; nothing leaks.
- **One blueprint, two forms at the same time.** Eleven forms in turns, the second stopped up to three times at each input. In six more runs the second form takes whole inputs inside a formula, a condition or a handler of the first, with and without inputs that throw. Outcomes, columns and registrations equal those of each form alone.
- **A rule below a recursive property that reads the property as a whole**: 135 forms with 1,890 inputs equal the same levels written out.

## Cost (run)

Calls of the calculation for one input. "Written out" is the same form without `$ref`, on the same engine.

| Input | Sizes | Recursion | Written out |
| --- | --- | --- | --- |
| rows, load | 64 / 256 / 1,000 rows | 211,820 / 846,316 / 3,307,138 | 216,663 / 865,460 / 3,381,111 |
| rows, a leaf | the same | 802 / 1,570 / 4,546 | 787 / 1,555 / 4,531 |
| rows, one more at the end | the same | 4,220 / 6,716 / 16,388 | 4,261 / 6,757 / 16,429 |
| rows, one less at the end | the same | 1,499 / 3,995 / 13,667 | 1,541 / 4,037 / 13,709 |
| rows, one more in front | the same | 48,092 / 177,071 / 676,950 | 52,085 / 192,773 / 738,041 |
| rows, one less in front | the same | 42,966 / 171,927 / 671,880 | 46,845 / 187,518 / 732,855 |
| depth, load, own `active` | 16 / 32 / 64 / 128 levels | 13,641 / 27,330 / 57,014 / 125,718 | 9,731 / 18,804 / 36,952 / 73,368 |
| depth, load, fragment | the same | 29,822 / 88,190 / 292,366 / 1,050,916 | 17,192 / 45,228 / 135,955 / 455,114 |
| depth, the deepest leaf | the same | 1,606 / 3,230 / 7,246 / 18,350 | 1,154 / 2,098 / 3,986 / 7,762 |
| depth, the root closes, own `active` | the same | 8,760 / 18,979 / 44,851 / 118,099 | 5,167 / 11,586 / 29,090 / 82,530 |
| depth, the root opens, own `active` | the same | 28,872 / 105,082 / 530,607 / 3,391,561 | 16,932 / 68,191 / 372,751 / 2,477,935 |
| depth, the root opens, fragment | the same | 33,651 / 118,180 / 571,073 / 3,529,994 | 31,702 / 131,294 / 714,920 / 4,681,802 |

- **Places of use** (2, 4, 8, each under its own condition): a leaf 556 calls, one place that closes 2,552 to 2,556, one row more 4,204, at every number. With 64 levels in each place a leaf stays at 7,246.
- **Handlers at every level** add no growth of their own.
- **Grows faster than the change, and does so written out too**: opening a closed chain at its top (third power of the depth), loading levels under fragments (square), a row in front of others (all rows). None is new. The brief's rule, that the work follows the fields that change, does not hold for these three.
- **Grows a little faster than written out**: `readChildPosition` for the order of the changed fields walks to the root for each (170 / 594 / 2,210 / 8,514 calls at 16 to 128 levels for one leaf, the square of the depth), as in a recursion without conditions; `appliesFromAbove` follows the answers to the root for each name of a loading level (242,066 of 1,050,916 calls at 128 levels). Its memory of answers ends with one name; sharing it over one reading, as `readPlaceAnswer` does, would end the square.
- 500 levels under fragments load in 0.7 s with the counters on.

## Our tests (run)

17 rules broken, one at a time, in `scripts/mutants.mjs`.

- **Seen beside the new code (10)**: the subscription of an answer when a row ends; the order of two declarations; several ways to one declaration; the own condition of a property; the first reading behind an answer; the names an answer reserves; the journal of `contentMap`; the end of a region with its row; an undecided answer; the evidence of a copied declaration.
- **Seen only by the answer table (2)**: the last way of a handler that does not apply; the answers of a tuple position. Both are values, so `TESTPOLICY.md` asks for a small form in a behavior test.
- **Not seen (5)**: finding 2.

## Not checked

- The full test groups, lint and the type check. The unchanged copy passed the 357 tests beside the new code, and five tests of `referenceRecursion.test.ts` fail as `failing-tests.tsv` lists them.
- Values beyond the forms named here; the other reviewer has them. For rules that read a whole object, the model has no formula, so those forms were compared with written-out ones.
- The 13 count scenarios above their row, which are in repair.
- Stops at every call: I took up to 420 evenly spread calls per input, fewer where an input runs to a limit.
- Memory.
- Two of the author's 24 forms in `list-name-write.answers.jsonl` (`A/recursive/a name/one row`) differ: `/p0/next` is an empty list in the model and has no value here. The values review calls this issue known; I did not look for its cause.
