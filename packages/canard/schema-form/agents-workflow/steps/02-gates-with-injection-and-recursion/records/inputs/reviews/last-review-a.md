> 대상은 옮겨진 행, 감시, 오류의 전달과 이름을 다룬 커밋이며, 커밋마다 본 것은 본문에 있습니다. 지적 1은 `08f9d8135`, 2는 `7828a0550`, 3은 `e593e87ea`, 4는 `29a44b45e`에서 고쳤습니다. 작은 지적은 `6295d9421`, `9df71e417`과 `9ca860397`이 답했습니다. 고치다 찾은 다른 결함 하나는 `da84564c9`에 있습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Last review of step 02, part a

No wrong value, no crash without a code and no endless computation was found. Five findings follow by weight, then what held, then what was not checked.

Every result under "run" comes from a bundle of the source, made with esbuild:

- `base` is b49987dcde.
- `fit` is the end of 1.0.0/step-02-model-fit (96ae046d44) with 7eae73b34.
- `all` is `fit` with the source part of 9a15a92ba5. Unless a line says otherwise, a result is from `all`.

10a5111c8 and 0858aa7ff are not in b49987dcde. They are on 1.0.0/step-02-model-fit only, like 15ff49a77 and 57a47f6c1.

## Findings

### 1. An error given to the form and a field stays in the form's list when the field goes in the same batch (9f173f056, run)

The commit promises that an error which the form and a field got in one batch leaves with the field's hold. It does so where the field is cleared or given another error. It does not where the field itself ends.

Form: `{ rows: { type: 'array', items: { type: 'number' } } }`, opened with `{ rows: [1, 2] }`, and one object `i = { dataPath: '/rows/0', message: 'X' }`.

    root.setExternalErrors([i]); root.find('/rows/0').setExternalErrors([i]); root.find('/rows').remove(0);

| How the three calls are made | `root.globalErrors` |
| --- | --- |
| one by one | `[]` |
| inside `root.batch` | `[X]` |

- The entry then stays through a write to the row that took the place, `clearExternalErrors()` on it, an empty list and `resetSubtree()`. Only clearing the root removes it.
- The same happens when the order of the first two calls is turned, when the list is written shorter, when the list is a tuple, and when a piece hides the field (`{ s }` under `./g === 1`, `g` set to 0).
- `base` gives the same results.
- Cause (read): `propagateExternalErrorsToRoot` counts a list as contributed only when the node changes a second time. `releaseDepartedRecords` deletes `nodeErrors` of the ended node, and asks for `externalContributions` only, which the open batch has not filled yet.
- A repair that works (run in a bundle only): in `releaseDepartedRecords`, before `nodeErrors` loses the node, add its list to `externalContributions` when the node is in `pendingExternalErrorNodes`. All forms above then agree. No test was run with it.

### 2. A row that crosses the end of a tuple loses its server error and its state, while its conflict goes on (15ff49a77 and 0858aa7ff beside 4467de0f1, run; needs a decision)

DECISIONS.md says that a row which crosses the end of a tuple is a moved row, and that a node whose `type` changes is the same field. The two commits apply that to the report of a conflict only.

Rows `[{ v: 1 }, { v: 2 }]`, an error and `setState({ 1: true, 2: true })` on `/rows/1/v`, then `remove(0)`:

| List | errors of `/rows/0/v` | `globalErrors` | state |
| --- | --- | --- | --- |
| `items` only | 1 | `[X]` | kept |
| `prefixItems: [R], items: R`, written out or by one `$ref` | 0 | `[]` | `{}` |

The same loss occurs where a piece that gave the node its type leaves: `s` as `['number', 'string']` under `./a === 1` beside `s` as `number`, then `a` set to 0. With `number` in both, the error stays.

DETAIL.md of `dispatch` says only that a detached node takes its errors out of the list, so this is no breach of a written rule. The user sees a server error vanish because a row before it was removed. Either the error should go along by the address that `formerSlots` already notes, or DECISIONS.md should say that it does not.

### 3. The next verdict keeps an old original that differs only in hidden content (2c8c8bc8f, run)

The commit says that a container with a symbol key, a hidden key, a named key of a list or a hole equals only itself. `dropRepeatedIssues` follows this. `retainEqualValidationIssues`, which the commit also edits, still asks `equals`, a second judgement of the same question.

Form `{ n: string }`; the validator answers one issue whose `source` is `first`, then the same issue with `second`:

| `first` and `second` | source after the second `validate()` |
| --- | --- |
| `{ [symbol]: 1 }`, `{ [symbol]: 2 }` | `first` |
| a key that is not enumerable, 1 and 2 | `first` |
| `Object.assign([1], { id: 1 })`, the same with 2 | `first` |
| `{ l: Array(1) }`, `{ l: [undefined] }` | `first` |
| `{ x: 1 }`, `{ x: 2 }`; a Map, a Date, a function or an instance of a class | `second` |

The verdict, and `errors` of the field, hold the stale original. The tests of the commit compare inside one verdict, and across two verdicts only for an original that throws.

### 4. One error object given to two fields in one batch stands twice in the form's list (9b7f7686a, run)

DETAIL.md of `dispatch` says that several nodes may hold one error object and the list has one entry.

    root.batch(() => { a.setExternalErrors([i]); b.setExternalErrors([i]); });

- One by one the list is `[X]`. In a batch it is `[X, X]`, and stays `[X, X]` after `a` lets go. It is empty once both have.
- One field given `[i, i]` also makes two entries.
- `base` gives the same results.
- Cause (read): `rebuildRootExternalErrors` appends without adding the issue to `present`. With `present.add(list[at])` after the push, the list is `[X]` (run in a bundle only).

### 5. Small points

- **07a21c429, the insertion half has no test.** Without `moveShownEnd(state, array, index, 1)` in `insertItem`, all four tests of `hiddenEnds.test.ts` pass, though the message names insertions. Thirty-six forms with inserts (a text and a null, a list that goes on or stops leaving its end out, three lengths, three positions) call the same handlers with and without it (run). Either a form that needs the line is missing, or the line is not needed.
- **57a47f6c1, one way to state `properties` is not warned of.** `{ type: 'null', allOf: [{ properties: { x } }] }` makes no field `x` either, but no `NULL_BRANCH_IGNORED_FOR_FORM` comes. The branch with its own `properties`, with `type: ['null']` and behind a `$ref` is warned of (run).
- **10a5111c8, an undecided condition behind a joined one (read, no form).** For a plain condition `matchesGate` answers false while the decision is not known, whichever way is asked. For a joined one an unknown decision counts as one that does not hold, so the negated question answers true. The comment promises true for a known decision only. The message says that no condition asks this way today.

## What held

**Question 1 and 2, the rules together**

| What was run | Forms or steps | Result |
| --- | --- | --- |
| Rows that move between templates while their list hides behind another kind, a pushed row without a value beside a number that follows, and a row in conflict that moves while its condition turns; against the model | 416 forms | all the same |
| A row pushed without a value into a list that hides in the same input: by its own condition, by a piece, behind another kind, by its length; against the model | 120 forms | all the same |
| Two lists of different rows at one address with a third kind, edits by a handler inside the hidden value; against the model | 384 forms | all the same |
| A plain list against a tuple of the same definition: values, `watchValues`, `isMisfit`, conflicts told, handler calls | 6,830 random steps, 220 conflicts told | no difference |

- 7eae73b34 and 9a15a92ba5 stand on two branches. Each branch alone fails the forms of the other (30 and 28 of the 120), and both together fail none.
- A conflict at the root of a row, below a parent whose type changes, in a list declared by pieces, and in a row that moves while the piece that gives the type leaves: told once each, as DECISIONS.md says.
- A watch in a row that goes on in another template delivers once and not again for the same value. Two places that refer to one definition with different watches read their own.
- Reserved definition names are refused by pointer, below a definition, in `definitions` and by `$id`. `.` beside `%2e`, `*` beside `%2a`, and `..` beside `%2E.` or `.%2E` keep their own settings.
- No reader finds `/a/length` or `/a/00` of a list: `active`, `visible`, `readOnly`, a formula and `watch` agree.
- Rows have no required mark by `''` or `'0'`. A property named `''` keeps its mark, also by a piece that turns.
- Lists and finite recursions open below 505 to 520 plain objects, beside a recursion that shares the list.

**Question 3, what is kept between inputs.** A form that got inputs which stop was compared with a twin that never got them, over values, sources, watch values, marks, conflicts told and handler calls: 15,484 random steps, 1,378 of them stopped, no difference. The steps include resets, whole values, rows that cross a tuple, inner lists that leave their end out and conflicts.

**Question 4.** `ea2f06ab2` is partly replaced: f7affea801 removed `dropHiddenCarried`, and its rule is now one line in `followInput`. DETAIL.md and the comments follow the newer state. The source has no reader or mention left of `dropHiddenCarried`, `carryMemberOriginals`, `isPastDepthLimit`, the index of fields that watch or the shared empty set. In 5ec99e5ce the new loops keep the order of the old ones (read).

**Question 5, changes taken out one at a time (run).** Twelve were taken out; the named test file fails for eleven:

| Taken out | Commit | Failing tests |
| --- | --- | --- |
| the insertion half of the shown end | 07a21c429 | **none** |
| the removal half | 07a21c429 | 3 |
| opening a recursive property in the new row | ea2f06ab2 | 1 |
| the original of an inner row | 63111812b | 9 |
| the former address of a field | 15ff49a77 | 4 |
| the polarity of a joined condition | 10a5111c8 | 1 |
| rows without a name | 6d6f2a3a3 | 1 |
| the container after the protected values | 7eae73b34 | 7 |
| the comparison that survives a throwing original | 2c8c8bc8f | 2 |
| issues another node still holds | 9b7f7686a | 4 |
| what a node took and gave up in a batch | 9f173f056 | 2 |
| the end of a watch by the last delivery | 6034503ce | 1 |

## What was not checked

- The full test groups, `typecheck` and `lint` were not run. Six test files ran unchanged: 101 tests pass.
- The call counts and times named in 7b7df56a0, 5ec99e5ce, 30a831ba9 and 9a15a92ba5 were not measured, because the machine was full.
- 5ec99e5ce was compared by reading only, not by running the old and the new function side by side.
- The `Form` component was not rendered. Whether a `Form` reaches finding 1 or 4 by its own calls is open; both were shown through the nodes.
- 148b2c0a7, d0c9a974c and 2bc3467a0 were read, not run. The documentation pages in `documents/` were not read.
- Of my first forms of hiding lists 80 have no answer: the model does not read the way 60 of them write their condition, and it skipped an input of the other 20. The 120 forms above ask the same questions in a form it answers.
- The merge of the branches was made by applying the source part of 9a15a92ba5 to the end of 1.0.0/step-02-model-fit, not by git.

The scripts are in `probes/`. They need the bundles that `bundle.mjs` makes from a copy of the package.
