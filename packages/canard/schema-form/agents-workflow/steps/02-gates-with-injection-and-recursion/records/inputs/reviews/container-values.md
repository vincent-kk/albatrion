> 대상은 `bdce85e32`입니다. 막는 지적 1은 `9abcd5fa0`과 `7156d29eb`, 2와 3은 `44c268eae`에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Handlers read the outputs the rules read: blocked

`bdce85e32` does not pass. Three findings block it. The first two give a handler a wrong value and store wrong numbers in the form; the third is work that grows.

1. A formula or a flag that reorders or edits the container it reads, such as `(/l).sort()`, changes what a handler gets, and can keep the handler from running.
2. After a consumer edited a published object, an input that writes the container anew leaves handlers and formulas reading the edited object. Another field can keep a number computed from it.
3. When the last look of an input publishes containers and runs no handler, the commit compares each of these containers with itself in full.

Everything else I compared is the same as `08eeced42`, or right where that engine was wrong. The undo sweep of twelve inputs found nothing. No scenario of `call-counts.tsv` is above the list.

"Old" is `08eeced42`, "new" is `bdce85e32`. `SETTLE` is `src/core/engine/processes/calculate/processes/settle`. Scripts and records are in [evidence](evidence/).

## Blocking findings

### 1. A formula that sorts its list changes the handler's list (run)

Form: `l` is a list of numbers with a handler; `least` is `derived: ((/l) || []).sort()[0]`. Open with `l: [3,1,2]`.

| Input | Handler on old | Handler on new |
| --- | --- | --- |
| open | `[3,1,2]` | `[1,2,3]` |
| set `/l` to `[9,7,8]` | `[9,7,8]` | `[7,8,9]` |
| set `/l` to `[7,8,9]` | `[7,8,9]` | **does not run** |

- If the handler returns `{'/copy': value}`, `copy` is `[9,7,8]` on old and `[7,8,9]` on new: a wrong form value.
- In a list of rows sorted by a formula, the handler of row 0 gets row 1, and after `/rows/0/a` is set to 5 the row's handler does not run.
- `reverse()`, a sort of a list inside the object that is read, and an assignment in a function of the context do the same.
- A flag is enough: with `visible: ((/l) || []).sort()[0] > 1` the handler misses the third input.
- A formula that sorts a copy (`[...(/l)].sort()`) is right on both.

I found no document that forbids an expression to change what it reads.

**Cause.** `SETTLE/wave/utils/observe/observeHandlers/publishUnseen.ts:22` leaves a container a rule reads as it is, so the handlers take the object in `state.solved` that the expression got as well. `SETTLE/wave/utils/observe/observeHandlers/observeHandler.ts:38` then keeps that object in `injectKey`. The old projection was the handlers' own. A handler cannot do this to others, because its value, `parentValue` and `rootValue` are copied before the call; an expression gets the object itself.

**Smallest repair.** Give an expression its own copy too, where the arguments are bound (`src/core/engine/processes/calculate/processes/prepare/utils/compileGraph/utils/bindExpression.ts:46`). In an experiment on the bundle this made all nine forms of `sorts.mts` equal to old and changed none of 1,200 random forms. Its price is the size of the container for each run of a formula that reads it whole: one row field of 1,000, read by a formula and a handler, takes 22,028 calls instead of 19,026 (old 24,022). It also changes one thing for authors: an expression gets a new object at each run. The alternative, an own object for the handlers, brings the third way of making a container back. This choice is yours.

### 2. Handlers and formulas read an object a consumer edited (run)

Form: `t` has a handler that returns `{'/copy': sum of rootValue.rows}`; `rows` is a list of `{x}`; `copy` is a number. Open with `{t:1, rows:[{x:1}]}`. A consumer writes 88 into the published `rows[0].x`. Overwrite with `{t:2, rows:[{x:1}]}`.

| | Old | New |
| --- | --- | --- |
| form shows `rows` | `[{x:1}]` | `[{x:1}]` |
| `copy` | 1 | **88** |

- An undeclared key does the same: `box: {x:1, e:1}`, `e` edited to 88 and `box` written again. A formula `sum(/box) + t * 1000` gives 2002 on old and **2089** on new.
- A new row whose formula is the first reader of an edited `box` gives 1 on old and 88 on new.
- The error stays: nothing computes `copy` again until its source changes.

It needs a consumer's mistake, but the commit already guards against it (`791301cb9`) and the form shows the right value beside the wrong copy.

**Cause.** `SETTLE/wave/utils/publish/renewOutput.ts:27` returns when the engine's own copy did not change and keeps `state.solved[id]`. That object is the published one, and nobody asks whether it still shows the copy. The commit asks (`showsTwin`), the waves do not. By reading, the formula half came with steps 1 to 3 and the handler half with `b3bdb0190`.

**Smallest repair.** Ask the same question there: compare `solved[id]` with the copy at the visited places, or whole where the container was built in full, and give a new object when they differ. `showsTwin` would move to `utils/outputs` and take the object to check. In the experiment every case above became right. One case of `edited.mts` did not: a consumer appended an element to a list and the list was written again. Old showed the handler the list without it, new shows it with or without the repair, and both publish it, because no input visits that place. `settle/DETAIL.md` allows that for what is published. The three repairs were measured together; the only counts that rose are those of forms with formulas, by the copies of repair 1.

### 3. The commit compares noted containers in full (run)

Form: `box` is an object of n numbers; `l` is `['x','']`, strings with `omitTrailingEmpty` and a handler. One merge writes `box.f0` and makes `l` `['x', null]`. The handler is woken, sees what it saw, and does not run.

| Calls at 64 / 256 / 1,000 keys | Old | New | With the repair |
| --- | --- | --- | --- |
| all | 1577 / 2537 / 6257 | 1663 / 2815 / **7279** | 1592 / 2552 / 6272 |
| `isSameOutput` at 1,000 | 6 | **1,003** | 0 |

The same for a list of n strings whose empty last entry changes from `''` to `null`: 810/1386/3618 on old, 895/1663/4639 on new, 834/1410/3642 with the repair. The comparison goes through everything below the container, so its size is that of the subtree.

**Cause.** `SETTLE/utils/outputs/isSamePlace.ts:38` knows a child by the object in `state.published` or `state.snapshot.solved`. `publishUnseen` writes `state.solved` after the snapshot was advanced, and where no handler runs no wave follows to advance it. The commit then meets an object it does not know and compares contents. The author's note about such a wave names one copy; this comparison is not in it. Old made as many copies.

**Smallest repair.** Advance the snapshot in `publishChanges` before `rebuildOutputs` (`SETTLE/commit/commit.ts:29`). It costs one call for each commit.

## Smaller findings

4. **The empty end of a list is counted once more.** First field of a list with `omitTrailingEmpty`, a handler on each row, half of the rows empty: 1398/2838/8418 calls on old, 1523/3059/9011 on new. `isEmptyOutput` runs 4,522 and 5,029 times at 1,000 rows, so 500 more for 500 empty rows that did not change. `readFormerEnd` counts from the engine's copy, where old found the number it had kept for the published list. Strictly this is growing work as well; I rank it lower because old already walked that end nine times. Repair: keep the number of shown rows with the copy between inputs.
5. **One more native copy where a container is built in full.** A row put in at the front with a handler on the list copies 2,006 places instead of 1,004; a load with a handler at the root 6,002 instead of 3,002. The step 3 report says so for formulas; it now holds for handlers.
6. **A few more calls for each child that did change.** Every row of 1,000 changes, a handler on each: 407,771 to 436,835. A load of 1,000 rows with a handler at the root: 733,780 to 771,842.
7. **`installRequests` asks whether a note exists to learn whether the form has handlers** (`state.injections?.unseen`). `hasHandlers(state.graph)` says it by name (rule: no name traps).
8. **`noteUnseen` takes `unseen` as a parameter but reaches for `state.injections!.trimmedLists` itself.** Its signature hides half of what it changes; pass the injection state.

## What a handler gets, and when it runs (run)

18,708 random forms were played on both engines, plus about 35 written by hand. Compared were every node's values, source, object identities, events, all handler inputs (value, `rootValue`, `parentValue`, `context`) and the number of calls.

| Forms | Same | Refused by both | Different |
| --- | --- | --- | --- |
| author's `handlers.jsonl` | 5,213 | 787 | 0 |
| mine, with dates | 5,950 | 0 | 50 |
| mine, without a date | 1,800 | 0 | 0 |
| mine, second set with dates | 1,487 | 0 | 13 |
| mine, handlers that write into what they got | 1,487 | 0 | 13 |
| author's `handlers-of-numbers.answers.jsonl` | 1,305 | 203 | 0 |
| the same grammar, new seeds | 340 | 60 | 0 |

- **All 76 differences contain a date.** I shrank four; in each, new is right. Smallest: `box` and `rows` hold data, the form is overwritten with a `Date`, a handler then writes `rows`. Old shows its handlers the `box` that is gone. In 12 of the 76 the form's values differ too. I did not shrink the other 72.
- **A judge that asks neither engine:** at the end of a settled input the last value a handler got must be what its field shows. In the 50 forms, old breaks it in 23, new in none.
- **Number of calls:** 27,432 on both for the author's forms, 34,694 on both without dates. It differs only in forms with a date.
- **Beside a formula that reads the same containers** (1,500 forms, all or half of the containers read by a formula that gives no value): the same handler inputs, apart from 12 and 6 forms. Each of these has an input that goes round until the wave limit, where the extra formula shifts the wave at which it is given up.
- **The cases of the task** are in `named.mts`, one form each: no line differs. They cover waves 1 and 3 but not 2, two handlers in turn, noted then null then an object, a field that ends in the wave, two waves that cancel, trimmed ends, null rows, `omitEmpty`, the order of undeclared keys, a `Date`, the context, and a list in an object in a list. Conditions beside handlers are still refused, so "hidden" could only be tried with null.
- **Forms without a handler** do none of this: `noteUnseen`, `publishUnseen`, `observeEnd` and `renewOutput` are called 0 times.

## Objects given out (run)

No object a handler kept ever changed: each was checked again after every input. A handler that writes into its value, `parentValue` or `rootValue` changes neither the form, nor a formula, nor another handler, because it has copies. The way that is open leads from expressions to handlers (finding 1).

Edits by a consumer between two inputs (1,200 forms), each engine held against the form nobody edited: the handler inputs change only on old in 98 forms, only on new in 10, on both in 787. With the repairs of the experiment, 100, 4 and 785. Of the four that remain I looked at one: it reads a list the input did not visit.

## Undoing (run)

Twelve inputs, a new form for each stop, stopped at the entry of a counted call. After each stop the form was compared with itself before (`captureForm`). Then it took the input and four more beside an untouched twin; outcomes, columns, readings, which objects were kept, and handler inputs had to be equal.

| Input | Calls | Stops | Differences |
| --- | --- | --- | --- |
| object with a handler and a formula | 885 | 885 | 0 |
| end of a trimmed list moved by a far write | 630 | 630 | 0 |
| row put in at the front | 1,853 | 1,853 | 0 |
| list in an object in a list | 1,728 | 1,728 | 0 |
| whole form with undeclared keys, handler at the root | 1,323 | 1,323 | 0 |
| handler that throws after others noted changes | 1,317 | 1,317 | 0 |
| object that is null for a while | 1,418 | 1,418 | 0 |
| row whose handler waits leaves in the wave | 1,017 | 1,017 | 0 |
| first reader beside a handler | 1,244 | 1,244 | 0 |
| recursion with handlers on its objects | 2,750 | 2,750 | 0 |
| wave limit | 352,097 | 1,219 | 0 |
| structure limit | 1,000,309 | 220 | 0 |

The two limits are samples: the first and last 260 calls and every 500th or so between for the wave limit, the first three calls of each function for the structure limit. Events were compared as outcomes of the calculation, not as deliveries to subscribers. Nobody edited an object in this sweep.

## Cost (run)

All calls of the bundled engine for one input after a warm one, at 64 / 256 / 1,000. All 27 rows are in `cost.old.json` and `cost.new.json`; `cost-table.py` prints them.

| One field of one row of n | Old | New |
| --- | --- | --- |
| no handler | 983/1655/4259 | 946/1522/3754 |
| handler on the row | 1099/1771/4375 | 1159/1735/3967 |
| handler on the list | 1894/4966/16870 | 1954/4930/16462 |
| handler at the root | 1897/4969/16873 | 1957/4933/16465 |
| handler on the list, a formula reads it | 2494/6910/24022 | 2178/5634/19026 |
| handler on each row, a formula in each | 1423/2095/4699 | 1569/2145/4377 |

What still grows with children that did not change, and old had it too:

- each noted container is copied natively once for the handlers and once at the commit (2,006 places for a row of 1,000, the same number on old);
- a handler on a wide value compares it up to the first difference (`isDeepSame`);
- a changed list has its sources gathered row by row.

New here are finding 3, finding 4 and the copies of finding 5. Much better: an object of 1,000 absent fields written again with its 1,000 undeclared keys takes 29,825 calls instead of 1,027,760.

**The list:** 34 scenarios of `call-counts.tsv`, counted with `counts.mts`: none is above it. `loop-discovery` is refused, as in the list.

## Structure

**One way to make a value, two ways to ask for it.** `repairOutput` and `renewOutput` are the only makers for rules and handlers, as the item promises. Two lists of changed children remain: `changedPlaces`, emptied by every wave for what rules read, and `unseen`, kept until a handler looks. `wave/DETAIL.md` gives the reason, and it holds. No code of the former views is left; only old records name them. The documents describe the code, except that the paragraph on `showsTwin` in `settle/DETAIL.md` speaks of "the container an input looked at again" where only the commit does it (finding 2).

**Clauses.** I broke 24 clauses, one at a time, and ran ten test files of this area: 15 were caught, 9 survived.

| Clause that can go without a test failing | What I think of it, by reading |
| --- | --- |
| `observeEnd`: `items.length` in the bound; `queueHandlersBelow`: `!state.live[id]` | each hides the loss of the other; keep one |
| `publishOutput`: `parent[id] >= 0` | the entry for -1 is cleared unread; can go |
| `renewOutput`: `now ?? (live ? buildOutput : undefined)` | without it a `Date` that stayed counts as changed; needs a test |
| `noteUnseen`: the kind; `queueHandlersBelow`: the reach; `rebuildOutputs`: `isFirstRepair`; `buildOutput`: `extras === null` | save work only; no test here counts it |
| `installRequests`: which note is asked | see finding 7 |

Two tests of `derive.inject.edges.test.ts` (CONTROLS-073, SETTLE-043) fail in the untouched copy: the form is refused as `addressedControl`. That happens at the build of the form, not in this change.

## The model (run)

Lean answered 224 forms with handlers on numbers only, beside trimmed lists, formulas that read places, and first readers: 198 the same, 26 refused by name (`array`, `union`), **0 different**. The author's five boundary forms were not asked again.

A first set of 380 forms gave 271 the same, 59 refused and 50 different. None of the 50 says anything about the engine: 49 have a handler on something the tool sees as "no number", so in the model it never runs again when a container changes, and one adds 100 to `null`. Old and new give the same values in all 380. The author's `handlers-of-numbers.different.tsv` has 212 lines for the same two reasons (210 and 2 by the same sorting; I read none of them one by one). Its name misleads, since most of its handlers sit on containers.

## Run and not run

- Run in one copy made from `git archive bdce85e32`; the old side was bundled from the same copy with the 41 changed files of `08eeced42` laid over it. The copy is deleted.
- The repairs were tried as text edits of a bundle (`try-repairs.py`), against my forms only. No product test has seen them.
- Only read: the five repairs before this step, apart from what finding 2 shows; which commit brought which half of finding 2; the documents.
- Not done: whole test groups, `growth.mts`, typecheck, lint, React, times.
