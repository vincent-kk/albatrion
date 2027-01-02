> `7bd0d35d0`부터 `75b26d1f1`까지의 결과입니다. 표시마다 없앤 커밋이 적혀 있습니다. "Held"의 결정은 `ae4521e50`에 들어갔습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# The end of item 9: one way through the engine for every form

Branch `1.0.0/step-02-one-pass`, from `7bd0d35d0`, nothing pushed. This part tells the way to `75b26d1f1`; [what came after it](#after-75b26d1f1) follows at the end. It is the joint tip: the last commits of items 7 and 8 and of the main checkout are merged here as their hashes come, and the slow runs wait for them. It holds the step branch at `71da364f8`, item 7 at `21e32e6dd`, item 8 at `1228fe9d4`, and the commits below. [marks.md](marks.md) is the table of stage 1, with the three readings that a run proved wrong.

## What holds now

- **One question about the whole form is left**, `Admission.opensSourceRoutes`: no condition, and a handler or a reference. Its comment says that step 03 removes it. The compiler gives no other fact of the form away, so no rule can ask for one.
- **One mark only saves work**, `hasHandlers`. Its comment names it as such, with the count that keeps it (`load` +5,833 and +24,333, a leaf write +354) and the test that holds both ways equal.
- **Every other mark belongs to a declaration, a template or a list**: `alternativeBearers` (item 7), `depthLimit`, `isRankedByPlace`, `hasDefaultAround`, `hasHandlerAround`, `hidingLists`.
- **The comparison with an unrelated declaration** has fourteen of them, an alternative without a condition or a tag among them. Its list of refusals holds only what the one question brings. The comparison with unrelated data leaves out nothing.
- **The depth limit** counts a field in what repeats, at its depth from the root (question 2). **Kept children** follow the order of the layout for two types at one address (question 1).

## The commits

| `order.md` | Commit | What it does |
| --- | --- | --- |
| 8 | `f011d6fa0` | binds conditions and handlers without asking the form; `directGates` and `unboundRule` go |
| 9 | `755f76cd3` | tells a repeated edge by its unit |
| 12 | `2e9c0660f` | one way to wake the readers of a list; `hasRecursiveReads` goes |
| new | `ca1fbfd5f` | the templates around a handler answer for its rank; `hasPlacedRanks` goes |
| new | `ca63eba3b` | a template knows the defaults and the handlers of the containers around it; two root marks go |
| 10 | `213e55f84` | one layout key |
| 10 | `7348cf22f` | **fix**: what an address keeps for two types is listed by the order of the types |
| 11 | `4ab572d79` | **fix**: the depth limit counts only what repeats; `hasRecursiveLayout` goes |
| new | `55effeb11` | the ways to a template are bound in every form |
| 13 | `71ec124e7` | the one question with its name |
| 14 | `685d6d13b` | the comparison beside thirteen declarations |
| new | `452e55b65` | a list tells itself whether its end hides a handler; `injectionReach` goes |
| | `673fa3e1b` | the documents, and eight answered forms |
| | `8b8b5c935` | the comparison beside alternatives nothing chooses |
| | `c92784f11` | the changeset line for the order of kept values |
| | `4763583a3` | two comments that named a removed function |
| | `0eeef4dcd` | **fix**: a template that is made again keeps the type each declaration gives the field |
| | `ee6efaa1b` | **fix**: what waited in an ended row without a field goes with the row |
| merges | `4586037fa`, `2d72e86b9`, `60bf58b39`, `6d2d8f3db`, `8992aad04`, `a614bc652`, `557be982c`, `9186384e7`, `203471f3b`, `75b26d1f1` | items 7 and 8 to their ends, the step branch three times |

## Found on the way

- **A defect that the merge of the step branch would have made** (`6d2d8f3db`). `keepsUnread` looked for the children of a field in the graph that holds it. An opened recursive property has them in its region, so writing the value it shows left a value that no field reads inside it. No conflict showed it. `unreadInRecursion.test.ts` fails without the repair. The step branch has since replaced `keepsUnread` by the comparison of a value (`c458a6dd0`), which follows the region here; the test stays and passes.
- **A defect of item 7 that the forms of the step branch showed** (`0eeef4dcd`). `rebindNode` made a template again without its `declarationRows`. Ten forms of `hidden-types`, where a piece that always applies gives a row another type, threw "Missing behavior for number/branch" in place of opening. They passed on the step branch, which has no `rebindNode`, and no conflict showed it.
- **A gap in item 8** (`ee6efaa1b`). `releaseEnded` lets go of every value of an ended row but one, `State.unplaced`: what a row holds for fields that its new place, after the tuple, does not declare. The test looked at that column with a form that never fills it.
- **Two changes a consumer can see**, both approved by the coordinator: the order of `inactiveValues` where an address keeps an object and a list, and forms that open now beside a recursion because their deep fields do not repeat. Both are in changesets.

## The two spellings of one definition

A definition that recurs, named twice at one place without a condition, has to count as two declarations. [spell.mts](spell.mts) compares 256 forms that name such a definition by a reference with the same forms written out. With `title`, 87 differed before the end of item 7 (`21e32e6dd`) was merged, and none differs after it; the same holds for `readOnly` after it.

44 of the 256 are not compared, because one of their inputs ends at the limit: a condition on a field outside the recursion opens every level at once, also where the value ends in `null`. The model does not settle such an input either (`CARRIED-OVER.md` of step 02). An earlier message of mine called these forms refused; they are not.

## Changed expectations, each with its reason

- `waitingHandlers`: a list with a handler only inside its rows has its row placed 10 times for 11. A hidden row is empty, so such a handler has nothing to see.
- `templatePlaces`, `rebuiltForms`: they asked for the mark of a recursive form and ask for the limits of the templates.
- `singleCompilation`: it read a condition and a recursion from the facts and reads what they decide.
- `unrelatedDeclarations`: `ref` and `dependency` leave the list. Beside a group, `derivedContainer | virtualGroup` and `union | virtualGroup` join it: the form is refused either way, and the group is met first.
- `unrelatedData`: 5,451 forms for 5,051, the 400 with a recursion.

## What was run

One worker, one program at a time. "Tip" is the commit the run stood on.

| Run | Tip | Result |
| --- | --- | --- |
| Both answer tables with nine marks forced on together, in every channel (values, lists in their order, events, flags, identity) | `4586037fa` | 42,365 forms, none differs. No table form has a handler of a container or a field deeper than 512, so these two came from forms of their own |
| Both answer tables against the model | `452e55b65` | 124 of 124 tests |
| The eight new forms against the model | `673fa3e1b` | all the same |
| Engine folder against the expected failures | `6d2d8f3db` | 1,141 files, no difference |
| Comparison beside unrelated declarations, both files | `8b8b5c935` | 8 of 8 and 13 of 13 |
| Comparison with unrelated data, 5,451 forms | `c92784f11` | 7 of 7 |
| Tests of what the merge of `fda7514ed` and this branch both changed, 13 files | the tree of `8992aad04` | 16 failures, all expected |
| The five new families, and the families of recursions, regions and shared types against the model | the tree of `0eeef4dcd` | 9 of 9 and 26 of 26 tests |
| Tests of what `71da364f8` changed (`selectFacets`, `selectFacetDeclarations`, the merged schema) and the small comparison beside unrelated declarations, 15 files | `a614bc652` | 9 failures, all expected |
| Tests of recursion, of the compiler (`prepare/utils`) and of `buildNodes` | the tree of `0eeef4dcd` | all pass, those that replace a module run isolated |
| The 34 scenarios of `call-counts.tsv` | the tree of `4ab572d79` | none above its row; `load` 55,962 and 226,708, `leaf-write` 1,520, `load-defaults` 14,719 and 57,535 |
| Three of them again | the tree of `55effeb11` | `load` 55,980 and 226,726, the other two the same |
| Types of the package, lint of what changed | each commit from `4ab572d79` on | clean |

| `spell.mts`, `title` and `readOnly`, 256 forms each | the tree of `75b26d1f1` | no difference; 44 end at the limit |
| Tests of the operations of `settle`, 46 files; of the compiler, of recursions and of several ways, 28 files | the trees of `557be982c` and `75b26d1f1` | all pass, after one pinned set of facts gained the new one |

Rules broken on purpose, each caught: the marks of a template without those below it (8 of 8 tests), the old lookup in `keepsUnread` (2 of 2), the loop that installs formulas without handlers (the comparison), the index of hiding lists left empty (14 tests). Not caught by the comparison, because nothing shows it: the rule that skips a formula of an ended row; `rowsWithoutValue` catches it inside the engine.

## Not run yet, held until everything is merged

- The workload group. I stopped it after about 25 minutes when it was to wait; the ten failures it had shown by then are on the list of expected failures.
- The growth list, the counts on the last tip, the lint of the whole package, the other groups and projects, the plugins.
- Types and tests of `f011d6fa0`, `755f76cd3`, `2e9c0660f` and `ca1fbfd5f` one by one: they were checked together, on `ca63eba3b`.

## Only read

- That `hasChildTargets`, `hasExpressions`, `hasWatch` and `isBranchless` of `processes/compile` only skip work. The comparison would show a difference beside a condition, a formula or an alternative. What they save was not counted.

## Left for the owners of item 7

`CARRIED-OVER.md` of step 02 still holds three points that were to be checked once conditions and recursion open together: `inheritsSelectedGate`, the order of keys of an opened recursive object, and the sentence about cycles in `inject.md`.

# After 75b26d1f1

## The commits

| Commit | What it does |
| --- | --- |
| `ae4521e50` | **decision**: a sole alternative gives all that it says, by its shape: the declaration, the target of its reference and what either states with `allOf`. A piece that a condition, an `if` or a tag chooses counts anywhere |
| `fa37caa38`, `492178709` | **fix**: a condition of a shared definition knows whether it hides the field or chooses a piece, and the two have templates of their own |
| `a94736a45` | **fix**: a definition that is a piece of itself opens |
| `81f10e318` | **fix**: no condition of a closed fragment is asked by another way to its definition |
| `d759c5675` | **fix** (finding 7): a hidden field named like an inherited member keeps its value |
| `d393f2ea3` | **decision**: the types of every declaration that applies restrict a field, also where its settings do not count |
| `b5442c4cf`, `4106b500e`, `9a8ee9f90` | what a field offers with its own alternatives counts as one type beside the others; the two after it mend what its own checks found |
| `97f0b9026` | **decision**: a value shows as it came where no declaration with a type applies |
| `7690c2461`, `4632fc1a7`, `b22b3140b`, `fabe67068` | findings 9, 12, 18 and 19 of the structure review |
| `cb32f016b` | the calls of `load-defaults` back at their limit |
| `5a0395d79`, `98229867c`, `ebe3ec568` | findings 39 and 40, and the tables for steps 04 and 05 |
| merges | `c38c62cd9` to `d3231a15e`: the recursion branch to its end, the flags of hidden fields, the last defects |

## The table

`boundary-answers.jsonl` grew by the families `path-steps`, `open-alternatives`, `ordered-pieces`, `shared-roles`, `shared-conditions` and `alternative-types`. Each has its generator in `tools/model-scenes/boundary-generators`, or is written by hand.

## Where the engine keeps another answer than the model, or none

| Forms | What | Whose |
| --- | --- | --- |
| 13 of the 36 in `model-questions/alternative-types-2.answers.jsonl` | a field that states its own alternatives, `anyOf: [{type: "string"}, {type: "null"}]`. The model intersects them, so the field has no value at all; the engine takes them all, and as one type beside other declarations | the question to Vincent. The other answer is one condition in `solveSelectedKinds` |
| 3 of the same file, 1 of `alternatives.answers.jsonl` | two kinds in two declarations that both always apply: the static refusal Q8 | decided |
| 90, `records/inputs/untyped-containers` of step 03 | no type applies, and the address can be an object or a list | step 03, `readShownKinds` |
| 113 of 1,000 random forms without a type | no declaration states a type anywhere: `UNKNOWN_JSON_SCHEMA` | as documented |

A field that states a `type` beside its own alternatives keeps that `type`, as it does alone; no form of the tables has alternatives narrower than it.

## Checks that did not ask the model

- `offeredTypes.workload.test.ts` writes the types of the table's forms as alternatives and expects the answers to the forms with `type`. It found `9a8ee9f90`.
- 5,400 random forms with shared definitions against the same forms with copies: no difference.
- 0.16.1 beside the new engine: it left out the fields of a branch without a condition, ran the handler of the first of two open branches, and refused a property with only a title.
