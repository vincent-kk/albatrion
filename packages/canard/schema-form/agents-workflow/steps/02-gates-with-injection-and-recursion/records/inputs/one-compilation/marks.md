> `f4d59da44`에서 폼 전체를 보던 표시의 목록입니다. 틀린 읽기 셋은 머리에 적혀 있습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# The end of item 9: every question about the whole form

This is the table of stage 1, before the first commit. [The report](report.md) says what came of it. Three readings were wrong, and a run showed it:

- `bindPlaceAnswers` with `hasInjection` does not change a graph: the conditions of the ways are asked anyway (2,525 answered forms and six written ones).
- The order of kept children (question 1) did not depend on `hasRecursiveLayout` any more. Rows came first with and without the mark, so the forced marks showed no difference and the order was wrong in every form.
- `injectionReach` was more than a skip with a count: a list can answer for itself, so the index went.

Read on the merge of `f4d59da44` into `1.0.0/step-02-one-pass`, with `33cbb651b` (`1.0.0/step-02-recursion`, not merged yet) beside it. Nothing here was run yet: "changes" and "skips" are readings of the code, or results of `step-02-item-9/experiment.md` on the older base, marked "(old run)". The counts are the coordinator's, on `f4d59da44`, at 64/256. Paths start at `src/core/engine/processes/calculate/`; `compile/` is `processes/prepare/utils/compileGraph/utils/`, `settle/` is `processes/settle/`.

"Skips" means that the mark saves work that is not there. "Changes" means that a form alone and the same form beside an unrelated part give another result.

## Facts of the compiler (`Admission`)

| Mark | Who reads it | Alone against beside an unrelated part | Ended by |
| --- | --- | --- | --- |
| `hasGate`, copied to every unit as `directGates` | `readContributionFeature` (refusal `unboundRule`), `bindUnitRules`; carried by `compileRoot`, `openTemplate`, `compileUndeclaredTail` | Skips. No form reaches the refusal: the walk that sets the mark meets the same conditions. `bindDirectGate` returns at once for a field without one | commit A |
| `hasInjection` | `readContributionFeature` through `readBindingFeature` and `collectSelectionRows`; `compileRoot` calls `bindInjectionDeclarations` | Skips, by the same argument | commit A |
| the same | `bindTemplateRoot/bindPlaceAnswers` binds the conditions of every way to a template used in several ways, for the ranks of handlers | **May change.** The bound conditions are occurrences of their own if the unit does not hold them yet, so a condition beside a handler can be evaluated, and can throw, where the form alone does not have it. On `33cbb651b` they also take part in what a condition waits for (`bindGateWays`) | commit I, after the merge: the template says whether a handler lies in it |
| `hasReference` | `allowsSourceLayouts` only | part of the one question | stays in it |
| `allowsSourceLayouts` | `compileField` → `readKindBits`, `compileVirtualField` | **Changes: the one question** | commit H gives it its name, `opensSourceRoutes` |
| `recursiveProperties`, the set | `compileField` asks for the property at hand | Belongs to the declaration | stays |
| `recursiveProperties`, as "the form has a recursion" | `isReferenceEdge` | Skips: without a recursion no edge comes back, so the line is not reached | commit B |
| the same | `getGateRegistry` keeps `siteGates` for the installation | Skips | gone with the merge of `33cbb651b` |
| the walk without keys, then with keys | `readAdmissionFeatures` | Skips: the same facts, cheaper where no reference stands | stays, named as it is |

## Facts of the root graph that the settlement reads

| Mark | Who reads it | Alone against beside an unrelated part | Forced on, calls | Ended by |
| --- | --- | --- | --- | --- |
| `hasRecursiveLayout` | `refuseExcessDepth`, `installInitial`, `recordFlip`; on `33cbb651b` all three are `isPastDepthLimit` | **Changes**: a field 515 deep opens alone, and beside a recursion the load ends with `BUDGET_EXCEEDED` (question 2) | batch-write +64/+256, subtree-reset +17, array-front-insert +10, leaf-write +1, all below their rows | commit G, after the merge |
| the same | `orderByLayout` → `readLayoutKey` | **Changes**: the order of kept children of two types at one address (question 1) | in the counts above | commit C |
| `hasRecursiveReads` | `notifyItems` wakes the outer readers of a list early | Skips (old run: 0 changed); the publication wakes the same readers | none | commit D |
| `hasContainerInjections` | `markChanged` → `markAncestorRules` | Skips: without a handler on a container the way up finds none | load +320/+1,280, batch-write +64/+256, subtree-reset +18, leaf-write +2, array-front-insert +2, all below | commit F: the graph knows whether it, or a graph around it, holds one |
| `hasContainerDefaults` | `readEntryDefault` | Skips: without such a default the way up finds none | load +1,184/+6,696, 4,982/27,058 to spare | commit F: a graph knows its own |
| `hasPlacedRanks` | `readHandlerRank` | Skips: `findPlacedInstance` asks each graph on the way (`isRankedByPlace`) | none | commit E |
| `injectionFacts`, as `hasHandlers` | `beginOperation` opens the notes of the handlers; `installRequests` installs formulas directly or through a proposal; `rebuildOutputs` keeps the copy the handlers read | Has to skip; three places where two ways must give the same | load +5,833/+24,333, leaf-write +354, array-front-insert +88, subtree-reset +120, **all over their rows** | stays, named as a skip with this count, held by the comparison (commit J) |
| the same | `readInjectionSite` | Reads the schema of a handler that runs | | stays |
| `injectionReach`, absent where no list of the form leaves its end out | `noteUnseen`, `updateSelectedEnd` | Skips: a list that shows every row hides no handler. An unrelated list that does leaves the index on every graph | not counted | the comparison gets such a list (commit J); if it differs, a commit of its own |
| `stride` | `readInstanceRank` | A larger unrelated template widens the gap between the ranks and keeps their order | none | stays, no yes or no |
| `contextSlots` | `setContext`, `installContext` | Lists what is read; an unrelated reader adds an operation that changes nothing else | | stays |

`contractGates` and `hasSourceDependentLayout` are gone (`f4d59da44`), and so are `arraysBelow`, `hasMaskedInjections` and the question of `readRequired`.

## Marks of the schema compiler (`processes/compile`)

`hasChildTargets`, `hasExpressions`, `hasWatch` and `isBranchless` skip work before the graph input is built. None picks a rule by my reading; the comparison beside a condition, a formula and a `watch` holds them. `hasRecursiveShapes`, which section 9 of the design names, does not exist any more: the document changes with commit K.

## Not marks of the form

`users`, `isPropertyRegion` and `isBelowSelection` of a unit, `isRankedByPlace`, `propertyRegions`, `recursiveReads`, `rootExternals`, `sourceRoutes`, `keyAddresses`, `answers`, `answersAt`, `placedRanks` and `layoutChoices` of a graph belong to one template or one coordinate. `isBelowRecursion` follows the places of one template; `bindSourceRoutes` refuses a mixed field inside a repeated template by it, and an unrelated recursion does not reach it. A second use of the same definition does change `users`; that is a use of the form's own declaration and no unrelated part.

## The commits in their order

| | `order.md` | Commit | Waits for |
| --- | --- | --- | --- |
| 0 | | Run first, no commit: both tables with each mark forced on, one at a time | the build |
| A | 8 | Bind every declaration without asking for the form: `directGates`, `hasGate` and `hasInjection` as parameters, the refusal `unboundRule` | nothing |
| B | 9 | A repeated edge is told by the unit it stands in, not by a recursive form | nothing |
| D | 12 | No early wake for the readers of a list; `hasRecursiveReads` goes | nothing |
| E | new | A handler asks the templates around it for its rank; `hasPlacedRanks` goes | nothing |
| F | new | A graph knows its own container defaults and container handlers; the two root marks go | nothing |
| C | 10 | One order of the layout, for kept children of two types at one address too | the repair of `readChildPosition` (item 8) |
| | | Merge the step branch with items 7 and 8 | its hash |
| G | 11 | The depth limit counts what repeats; the last reader of `hasRecursiveLayout` goes | the merge (`isPastDepthLimit`) |
| I | new | A template tells whether a handler lies in it, for the conditions of the ways to it | the merge (`bindPlaceAnswers`) |
| H | 13 | One question with a name, `opensSourceRoutes`; the rest of `Admission` but the set goes | nothing; after A |
| J | 14 | The comparison beside a group, a list, a list that leaves its end out, a formula and a default; its refusals are the one question; `hasHandlers` named as a skip with its count | the merge, or `opens \| ref` stays in the list |
| K | | The documents that no other commit changes: the table of section 9, `CARRIED-OVER.md` | last |

Each document of a rule changes in the commit of the rule. After K: the engine folder against the expected failures, the workload group of `src/core/engine`, growth, lint, types.
