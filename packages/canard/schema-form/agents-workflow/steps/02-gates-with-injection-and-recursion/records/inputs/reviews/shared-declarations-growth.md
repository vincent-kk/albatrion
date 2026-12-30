> 대상은 `dd62819c8`이고, 뒤의 편지는 `5acd7ee3e`에서 다시 본 것입니다. 지적 1은 `333608226`, 2는 `b52778840`, 3과 4는 `5acd7ee3e`, 5와 6은 `e6de687e1`, 7은 `009bd82a3`에서 고쳤습니다. 편지의 A는 `ad8f34bfc`, B와 C는 `be9e7d6bf`가 답했습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Review of dd62819c83: one declaration for every piece of an address

**Verdict: do not merge dd62819c83.** One value on load is wrong, and eight questions double with every level of definitions, where b49987dcde refused the form. All of it went out by letter with cause and proof (`letter-1.md` to `letter-6.md`); the author has it. The design holds: with the answers kept, no family I tried doubles.

"Run" below means I ran it on a copy of the commit, "read" that I only read the code. The machine was at 100 % (load 31 to 71), one process of mine at a time; times are CPU time where they are not called wall time, so ratios count and not single milliseconds. "Kept" is my copy with `kept-answers.patch`.

## Findings by weight

| | Smallest form | dd62819c83 | Expected | Basis |
| --- | --- | --- | --- | --- |
| **1. Wrong value on load, blocks** | `p: {active: ../c !== 1, allOf: [$ref F, {active: ./x === undefined, t: default 1}], oneOf: [{active: ./t === 1, $ref F}]}`, `F.x` a number with default 7, loaded with `{p: {x: null}}` | `{"p":{"x":7}}` | `{"p":{"t":1,"x":7}}`: the model, b49987dcde, and this commit with two equal definitions | run, `small.jsonl` |
| **2. Eight questions double by level, blocks** | table below | seconds to minutes | b49987dcde refuses with `BUDGET_EXCEEDED` from 14 levels on, in the forms I asked there | run |
| **3. One input over many rows costs 3 times as much** | list of 1,000 empty rows, `items.allOf` of 4 or 24 references to two definitions, each with `/k !== i`; set `/k` | 67 to 70 ms, 150 ms | b49987dcde: 24 ms, 48 to 53 ms | run, `rows.mjs` |
| **4. Kept standings are never dropped** | 12 flags that choose the ways to 24 chained definitions, 1,024 inputs that each reach a new combination | 79 MiB more heap; 154 MiB after 2,048 | b49987dcde: 30 MiB after 1,024 | run on the kept build, `mem.mjs` |
| **5. The growth test states the old state** | `growthOfWays.scaling.test.ts` | 15 of 15 rows fail (32 declarations against 4,094 written) | rows of the new state, and the families of finding 2 at 40 levels | run |
| **6. A name without a reader** | `Verdict` in `structures/blueprint/index.ts` | `importModel.test.ts` fails | not exported | run |
| **7. The ways in the key of a template are held by no test** | `describeBindings` in `bindTemplateRoot.ts` without its `ways` | 100 tests of the files on templates and ways pass, 415 forms of the tables are the same | a form that needs them, or their removal | run |

**1, cause.** `readLoadingFacts` takes a declaration whose conditions are all `isOfField` or `isAssumed`; `bindSelectionPlan` then walks its ways with `() => false`. A declaration with two ways behind the `active` of its object has no open way there and drops out. With one test for both, 432 of 432 readings agree (11 differed before).

**2, the eight.** Each keeps no answer, or writes out a product.

| Question | Form | Times by levels | Kept |
| --- | --- | --- | --- |
| `isFixed`, noteMovable.ts | `allOf: [$ref next, $ref next]` | 20: 617 ms, 22: 3.0 s, 24: 14.1 s (wall) | 40: 21 ms |
| `resolveAlternative`, resolveGroup.ts | `oneOf` with the same two; and **one input** where a condition stands on one way | 18: 1.5 s, 20: 4.9 s; input at 12: 2.0 s | 40: 31 ms; input 15 ms |
| `readTagWays` | two definitions on each level, each takes both of the next, a condition on every way | 24 did not open in 10 s | 40: 93 ms |
| `bind`, createRootBinder.ts | the same in a row | 14: 564 ms, 16: 2.3 s | 40: 126 ms |
| `waitsForTag`, bindSelectionPlan.ts | the same with a tag on each level | 20: 1.8 s, 22: 6.9 s | 40: 195 ms |
| `isInside`, readGatedBranch.ts | the same | 20: 0.7 s, 22: 2.2 s | 40: 195 ms |
| `listStrategyWays` | two conditions on each level, `options.terminal` at the end, blueprint alone | 16: 0.8 s, 18: 2.9 s | not tried |
| `allowsTogether` | field and vote exclude each other at the bottom only, blueprint alone | 14: 49, 16: 55, 18: 146 ms | not tried |

**3, cause.** `getSlotCell` walks the ways anew for every row, though all rows get the same answers. With one walk for each set of answers: 65 ms instead of 150 with 24 ways, 53 instead of 74 with 4. The cost still grows only with rows times ways.
**4, cause.** `kept` in `getSlotCell` and `getStandingCell`, keyed by the whole standing as text. Emptied at 32 entries, the same run takes 7.4 MiB. The number of combinations bounds it, and that is 2 to the power of the flags.

## 1. One rule, one home

- **Which ways are open:** `walkSlot` decides. Its callers hand over what holds; five use one test for declarations and ways, `loading` used two (finding 1). `offersNames` answers from the lists by its own rule for the `active` of fields; I read it as the same rule as `isOfField` and found no form that parts them.
- **Where a declaration stands, and its last way:** three readers share `walkSlot`: the selection, `getSlotCell` and `createRankReader`. The rank reader walks once more in the whole form, with `freeWays` for a declaration that does not apply. No difference found.
- **Whether a way gives children:** `judgePlace` decides for `admitWays`, `createGivingReader` and `givesChildren`. One home.
- **Whether several ways are open:** `isSeveral` in the walk; `validateIntrinsicTerminalOptions` asks `isMovable` in the blueprint instead, because nothing is open yet (read).

## 2. State that outlives its reason

| Memo | Key | Owner, dropped | Bound |
| --- | --- | --- | --- |
| `kept` (slot, standing) | text of the standings | graph of one form; never | combinations met (finding 4) |
| `known` in `createStandingSelector` | the standing around, by identity | graph; never | as `kept` |
| `keepAnswer`, by instance and number | question, or `-1 -` occurrence | one reading | questions of the reading |
| `known`, `named`, `slots` in `createRankReader` | instance and root, instance and walk | one wave or one ordering of reports | fields that ask |
| `verdicts`, `readings`, `isOfField`, `isAssumed`, `lowered`, `wayLists` | condition or alternative by identity, weak | blueprint | what the schema states |
| `admissions`, `gateWays`, `layoutPlaces` | declaration, text of the condition, id | blueprint | what the schema states |
| `standingCells`, `slotCells`, `walked`, `movableRoots`, `givingRoots`, `placeOrders` | root, walk, field | `CompileUnit` | declarations |

**Stale forms:** 339 drawn forms (rows, lists in lists, defaults, formulas, `if`; no tags) with 10 inputs each: set, insert, remove, push, `resetSubtree` of form, row and object, whole load. Equal to b49987dcde in all; equal with an input that never settles and is refused before each step (3,390 refusals); equal while a second form of the same schema takes other inputs. **This sweep is weak on order**: none of eleven broken rules below showed in 41 to 63 of its forms, so it speaks for rollback, reset and rows, not for the walks. Every form has a blueprint and a graph of its own, so two forms share none of these memos (read).
**Read and measured:** `compileUnit.ts` says that no compilation index reaches a mounted form. `publishStandings` keeps the whole `CompileUnit` alive through `find`: 11 to 57 KiB of 735 to 1,460 KiB for a form.

## 3. Cost

Linear or close to it, all with the answers kept: many ways to one small definition (800 ways open in 55 to 180 ms, an input 1 to 14 ms); a chain that branches at the end or at the head only (200 levels, 124 to 153 ms); 800 definitions brought twice, with one shared name or own names (251 and 273 ms); the same in the opposite order (400: 161 to 450 ms); 1,000 rows with 4 conditions of their own (188 ms, input below 1 ms); 200 alternatives that take one definition of 200 chosen pieces (220 ms); 160 definitions with handlers (93 ms). All 52 given growth forms open in 2 to 32 ms.
Faster than what is written, no blocker: a recursive type with 40, 80, 160 levels opens in 0.4, 1.0, 4.2 s; tags on 40, 80, 160 levels in 155, 463, 1,273 ms. I did not look for the cause.

## 4. What is left of the old way (read)

- `layOutTemplates.ts`: "repeats an input for every way that brings it, and the ways multiply with each level".
- `record/types/runtime.ts` (`readPlacedDeclarationIds`) and `calculator.ts` (`readPlacedContributions`): a selection that "names one way for all".
- `buildGates.ts`: "passes every declaration by all combinations of its ways".
- `growthOfWays.scaling.test.ts`: "while the blueprint writes every way out" (finding 5).
- `DESIGN.md` of step 02, line 136, names `isRankedByPlace`, which is gone.
- `importModel.test.ts` also fails on `compile/types/analysis.ts` importing `buildNodes/types/verdict.ts` (that import stands in b49987dcde too) and on test imports I did not follow up.

## 5. Rules broken one at a time

| Rule | Falls in |
| --- | --- |
| kinds decide at one rank (`compareKinds`) | severalWays, 1 test |
| a counted declaration keeps its compiled rank (`counted`) | placeStanding, 1; no form of 360 |
| children ask the ways that give children (`givingRoots`) | severalWays, 2 |
| a shown keyword follows `walkWritten` | severalWays 1, writtenOut 5 |
| a declaration that does not apply stands without its own conditions (`freeWays`) | severalWays, 1 |
| fixed members of a group stay fixed (`groupSites`) | groupSites, 1; no form of 442 |
| the ways belong to the key of a template | **nothing** (finding 7) |

Four more changed forms of the model's tables, and I ran no test for them: the count through the declaration around (19 of 311 forms), pieces at their own last way (10 of 659), names with the target first (2 of 622), `isShapePart` in `nameEntry` (1 of 158).

## 6. Read twice

- **`root`** is the index of a declaration that others extend, and most of them do not stand at the root (`addRoot`, `RootStanding.root`, `order.compiled[root]`). `findRoot` made sense only after `noteMovable`.
- **`standings`** is a list in the unit, a map in `WalkedSlot`, an object with `find` in the graph; `standingCells` is a map in the unit and a set in the graph.
- **`isMovable`** has four meanings: stated on a declaration, and local functions in `sealSlot`, `listMovable` and `isOrderedByWays` (there: not fixed).
- **`opens`, `alternatives`, `within`, `branch`, `chosen`** on one declaration: which one a reader needs is told only by five separate comments.
- `walkWritten` reverses three times; a line that says which arrival counts at the end would do.
- `resolveWhere(applies)` hides the second test, `() => false`, in its body. That is where finding 1 sits.

## Not checked

The full test groups and types; the narrow runs shared modules between files, where `firstSelectedDeclaration` failed 5 tests, and my run of it alone did not finish in 60 s. Values, calls, reports and events against the state before, beyond the forms named. Validation of forms with many levels. `implies` (no form found). A baseline of all 213 files that use a reference was stopped for time. The repairs the author has made since.

The copy is deleted. The scripts, the forms and three bundles stay here: `before.mjs` (b49987dcde), `copy.mjs` (dd62819c83), `memo4.mjs` (kept answers and the load of finding 1).

# Letter 7: the repairs up to 5acd7ee3e2

**The five findings I was asked to check again (1, 2, 3, 4 and 7) are repaired, and no kept answer went stale. Two new points need a decision: a schema error is no longer reported above 64 ways, and rows with more combinations than the limit cost 3 to 4 times what b49987dcde costs.**

Everything here was run on a copy of 5acd7ee3e2 unless it says "read". Times are CPU time at load 35 to 45. Old numbers are from my report on dd62819c83; those marked * were run again today.

## The findings, old number and new

| Finding | dd62819c83 | 5acd7ee3e2 |
| --- | --- | --- |
| 1. Load of `{p: {x: null}}` | `{"p":{"x":7}}`* | `{"p":{"t":1,"x":7}}`, as b49987dcde; all 8 forms of `small.jsonl` agree |
| 2. `isFixed` | 24 levels: 14.1 s (wall) | 24: 62 ms, 40: 86 ms (wall) |
| 2. `resolveAlternative` | 20 levels: 4.9 s; one input at 12: 2.0 s | 20: 20 ms, 40: 38 ms; input at 12: 5 ms, at 40: 15 ms |
| 2. `readTagWays` | 24 levels: not open in 10 s | 40: 116 ms |
| 2. `bind`, in a row | 16 levels: 2.3 s | 40: 136 ms |
| 2. `waitsForTag` | 22 levels: 6.9 s | 40: 174 ms |
| 2. `isInside` (the same form) | 22 levels: 2.2 s | 40: 174 ms |
| 2. `listStrategyWays` | 16 levels: 923 ms* | 16: 9 ms, 40: 17 ms; see A |
| 2. `allowsTogether` | 18 levels: 576 ms* (146 ms in my report) | 18: 12 ms, 40: 44 ms |
| 3. One input, 1,000 rows, 4 and 24 ways | 67 and 144 ms* (b49987dcde: 24 and 47*) | 27 and 44 ms; see B |
| 4. Heap after 1,024 combinations | 79 MiB* on my build with kept answers (b49987dcde: 30*) | 13 MiB; see C |
| 7. Ways in the key of a template | held by no test | taken out of the key (read) |

34 more families from `shapes` to `shapes5` at 20 and 40 levels: none doubles, the slowest opens in 262 ms.

## New points

**A. Above 64 ways an error is lost.** `listStrategyWays` gives up there. A field with `terminal: true` whose `controls.fields` names a child is refused with `CHILDREN_TARGET_NOT_FOUND` at 6 levels (64 ways) and accepted at 7 (128). b49987dcde and dd62819c83 refuse it at 5 to 8 levels. DETAIL.md states this loss, so it is a decision and not an oversight, but the same mistake is now reported or not by the number of ways. In my form the only shape votes for itself, which would need no list of ways; I have not tried that as a repair. (`strat64.mjs`)

**B. Above the limit of standings the gain on rows is gone.** 512 rows whose own flags give 128 or 256 combinations at once: 30 and 34 ms for one input, dd62819c83 33 and 35, b49987dcde 10 and 10. With 64 combinations it is 18 against 16. The limit is the cause: with `STANDINGS_LIMIT` 512 the same forms take 20 and 13 ms, but the run of finding 4 then holds 46 MiB. Values are the same in every case. (`over.mjs`)

**C. One map still has no limit.** `plan.facts` gains an entry for each combination: 4,097 for one field after 4,096 inputs, 10 of the 26 MiB held then. b49987dcde has the same map. The comment on `RECENT_LIMIT` says that the results of the merge are bounded too; here only `keys` is.

## Can a kept answer go stale? None did

I built a copy that calculates each kept answer again whenever it is used and compares: selection, walk of a field, place of a declaration, place at a template, and the answers of one reading. A second build has both limits at 1, so that nearly everything is forgotten.

| Case | Run | Stale or different |
| --- | --- | --- |
| Undecided condition | 2,260 selections used again with one undecided | 0 |
| Stopped input | 51 drawn forms, 1,020 inputs refused on the two builds, one before each step | 0 |
| Reset of form, row, object | among the steps of the 164 drawn forms and of the 51 above | 0 |
| Across the limit | limits at 1: the 51 drawn forms and 1,329 forms of the model's tables | 0 |
| Tables, limits as they are | 858 forms | 0 |

The probe works: a key without the standings gave 117 stale answers and 2 wrong forms, a walk key without its first answer gave 48. It is blind in one place: a key that takes "undecided" for "false" changed nothing in 1,706 forms, so no form I have needs that difference.

## The rules that only one test held

| Broken rule | Tests that fall | Is a new one among them? |
| --- | --- | --- |
| kinds decide at one rank | 1, `severalWays` | no |
| a declaration that does not apply stands without its own conditions | 1, `severalWays` | no |
| a counted declaration keeps its compiled rank | 1, `placeStanding` | no |
| fixed members of a group stay fixed | 1, `groupSites` | no |
| a shown keyword follows `walkWritten` | 1 in `severalWays`; 5 more in `writtenOut` by my report, not run today | no |
| children ask the ways that give children | 3, `severalWays` (2 before) | **yes**, "below a recursive property as well" |

So the first four still hang on one test each. I ran `severalWays`, `openBranchConditions`, `reportOrder`, `placeStanding` and `groupSites` against each broken rule. `levelsOfWays` was not run against them; it counts steps and compares no values.

## Not checked

The full test groups, types and lint. Unbroken, the five files above with `recentMap` pass (216 tests), and so does `levelsOfWays` (10). Left out as you said: the rows of `growthOfWays`, `Verdict`, the old names, and what codex compares.
