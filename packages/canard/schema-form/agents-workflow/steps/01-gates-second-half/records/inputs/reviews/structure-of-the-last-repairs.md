# Do the last four repairs keep one consistent engine?

**Pass. I found nothing that blocks the merge.** `f15a19b88` and `880ccad3f` repair the cause. `ba3af469d` and
`aeb1270bc` state the right rule but apply it to less than their text says. Findings 1 and 2 have repairs of a few lines,
which I would make now. Both faults are as old as `bdfd0aeab` or older (run), and no value I compared was wrong because of them.

Paths are below `src/core/engine/processes/calculate/processes/settle`. "Run" means I executed it on a copy of
`620eee8a3`; "read" means I only read the code. Forms are in `forms.md`, patches beside this file.

## Findings, none blocking

### 1. A formula's request is a waiting list that forgets the question (run)
`wave/utils/install/installRequests.ts:28,42`. `DETAIL.md:73` says that no waiting list handles an ended row. The requests
of a wave (`WaveRequests.derived`) hold occurrence numbers too, and nobody asks there.

- **Smallest form:** a list that loses its value as it appears, with two rows that have a formula. The first request makes
  the list `[]`, which ends both rows. The second then writes its result into an ended row.
- **Effect:** the commit publishes a field outside the form, and `published` keeps its value on a free number. The value of
  the form is right. `rebuildAnswerForm` cannot see it, because it looks only at occurrences in the form.
- **How often:** 17 of the 19,692 forms of the two answer tables, all with right values.
- **Before the four commits:** the same trace, so it is no regression.
- **Repair:** `ended-requests.patch`, one question at the head of `installFormula`. The trace is gone. A sixth of the tables
  shows no new difference. Let `listTreeDifferences` also ask that nothing outside the form is published.

### 2. `ba3af469d` keeps outputs for one cell, but the invariant belongs to all cells of a flush (run)
`utils/positions/rebindCell.ts:40-42`, `utils/positions/flushRebinds.ts:10`. One cell now joins its new way before it
leaves the old one. Two cells are still bound one after the other. When cell 0 leaves a row that cell 1 is about to
join, the row has no reader in between, and every output below it is built again.

| `insert(0)` on a list of two rows, n rows inside each | n = 2 | 64 | 256 |
|---|---|---|---|
| `/outer/0` and `/outer/1` are read, before and after the four commits | 10 | 134 | 518 |
| the same, declared in the other order | 4 | 4 | 4 |
| with `flush-all-cells.patch`, either order | 4 | 4 | 4 |

The numbers are calls of `publishOutput`. The work depends on the order of declarations, which shows that the rule stands
one level too low. It is not new work, so it does not block.
**Repair:** `flush-all-cells.patch`. All cells join, then all leave. Half of the boundary forms that read a position
(5,948 agree, 30,603 inputs built again) show only the known `mixed-position-formula`. Add the form to `growthScenarios.mts`.
The documentation comment of `rebindCell` has to name the function it then returns.

### 3. The documents say more than the code does (run and read)
- `DETAIL.md:73`, "no waiting list handles an ended row", and `settlementWork.ts`, "whoever takes an entry out of a list
  asks here". `publishQueue` and `newlyRead` gave out ended entries in the runs. `cellQueue` and `rebinds` do not ask
  either (read). This is harmless: an ended container publishes `undefined`, and a cell reads only places of its own instance.
  Say which lists need no question and why.
- The reason given for `overlong` is not the main one. Without the removal the form **never settles** ("Settlement budget
  exceeded", 13 forms of an eighth of the table). `completeWave` puts the list into `layoutQueue` in every wave, and
  `applyLayout` passes it over, so nothing takes it out. The comment "a list that has lost them since can stay until then"
  invites a reader to drop the removal.

### 4. An older answer to the same question is left (run)
`wave/utils/observe/isAttached.ts`, used only by `retryPending`, climbs to the root to see whether the row still stands.
`retireItem` takes ended rows out of `pending`, so it never said no in a seventh of both tables, and nothing differed
without it. Its other half asks about recursive properties, which I did not test. Remove it, or say what it is for, when
step 02 opens recursion.

## Question 1: cause or symptom

| Commit | Verdict | What its branches follow |
|---|---|---|
| `f15a19b88` | Cause | `twin \|\| !isPublished`: `DETAIL.md:96`, "the commit does not trust a `solved` that is not the published one" |
| `ba3af469d` | Cause, one level too low (finding 2) | `isShared`: only its own comment. `DETAIL.md` has no sentence that a place read before and after a flush stays registered |
| `880ccad3f` | Cause | `Graph.produced` and the exception for recursion: `DETAIL.md:96` |
| `aeb1270bc` | Cause, one list short (finding 1) | `takeEach`, `evaluateStructure`, `applyLayout`, `settleFlags`: `DETAIL.md:73`. `enqueueChangedReaders`: `wave/DETAIL.md`, "ended rows are not compared" |

`isShared` is the only new branch without a sentence outside its own file. No branch contradicts the model's answers.

## Question 2: one rule, one place

**Ended rows.** The fact has one home, but the question is asked in five places, and a new list can forget it, as finding 1 shows.
- The reason for `pending` is sound: the next input reads it, and `ended` is empty by then.
- The reason for `overlong` is sound in the code but not in the text (finding 3).
- **A structure that cannot forget:** give the lists a type without an iterator (`size`, `add`, `has`, `delete`), so only
  `takeEach` and a second function that goes by depth can read them. I changed the type of eight lists in a copy. The
  compiler then names every direct reader: ten product files and one test fixture. It costs no lookup at run time.
- **Its limit:** a private copy escapes the type. In a quarter of the boundary table, `applyLayout` met an ended row 184 times at
  its turn and 7 times while listing. The function by depth must therefore ask at the turn, and `derived` still needs its own question.
- I would do this at the start of step 02, not before the merge.

**`isOutputRead`.** One place now. `queueOutputs` still reads `produced` itself, for the reason the commit names. The new
`markChanged` is equal to the old one, because a kept container has kept containers inside (read).

**The rebuild at the commit.** One place, and it needs no list of readers, so nothing can be forgotten there.

## Question 3: smells (read)
- `takeEach` lies in `wave/utils/entry`, but the rule is for the whole wave. The other four places write the question out.
- `applyLayout` and `takeEntering` sort a list by depth with the same lines. The function by depth would serve both.
- `isOutputRead` says "any occurrence", but callers also pass -1 above the root. `readReach` names that case.
- I found no import in the wrong direction, no function left without a use apart from finding 4, and no misleading name.

## Question 4: bearing
**`ended` is pressed on first, through the requests of finding 1.**
- **Step 02 (run):** I lifted the refusal of handlers beside conditions. Of 768 forms with a handler that opened, 32 differ from
  the model, and none differs when built again. The first ones I looked at concern rows and objects a handler gives, which
  `CARRIED-OVER.md` names; I did not trace them. Requests reached ended rows in 15 forms, all with right values.
- **Step 03 (run):** I let the formula of a list give a list. 24 requests reached ended rows in 8 small runs. Nothing
  differed when built again. A container's request is parked, not stored, so only leaves leave the trace.
- **Recursion (read):** the exception in `isOutputRead` is a mark of the whole form, which step 02 must remove. It now stands
  in one line. `CARRIED-OVER.md` already names the work.

Steps 02 to 04 would have to undo none of the four.

## Question 5: tests
I removed each check once and ran nine test files and an eighth of the boundary table, built again after every input.

| Removed | Failing tests | Forms that differ in the eighth |
|---|---|---|
| `heap`, `applyLayout`, `settleFlags`, `pending` | 1 each | 0 |
| `takeEach` | 2 | 8 |
| `overlong` | 2 | 13 |
| `ended` emptied at the commit | 13 | most |
| rebuild at the commit | 3 | 0 (16 of the 420 `leaving` forms) |
| `enqueueChangedReaders` | **0** | 0 |

- **`enqueueChangedReaders`:** without it no value changes, but far more conditions of ended rows are queued (2,648 against 44 in a
  seventh of the tables). It saves work, and no test I ran says so.
- **`leavingReaders.test.ts`:** two of its four table cases, "a condition hides its list" and "its position cell follows another
  row", pass without the repair. They are neighbours, not evidence. The 420 forms state the rule well.
- **`endedRows.test.ts`, "keeps none of it for the next input":** it passes when `pending` keeps ended rows. The last test of the file covers that.
- **`unreadOutputs.test.ts`:** the new case has one cell, so it states the form that failed and not the rule (finding 2).

Both patches together pass 98 tests in 13 files around rows, positions and outputs, two of them my own probes.

## Not checked
- Undoing, elapsed time and the whole growth list. I ran three growth scenarios, which match the list.
- Recursion with conditions, `overlay`, terminals and unions.
- Whether the typed lists of question 2 pass the tests: I only let the compiler name the readers.
- Whole test groups, as asked.

# Confirmation of the repairs of findings 1 to 3 (`4e07a7cb5`, `c5c315f7f`, `0954aefe2`)

**Pass. Findings 1 and 2 are repaired at the cause, and I would call nothing in the product code a patch.** Finding 3 is
repaired except for its list of exceptions, which misses one place. What is left is wording, one test name and one test that
can say more. None of it blocks the merge.

Paths are below `src/core/engine/processes/calculate`; SETTLE is `processes/settle`. "Run" means on a copy of `0954aefe2`.

## Findings, none blocking

### 1. One comment is false: an ended row does not withdraw what it published (run)
`__tests__/readings/fixtures/rebuiltForm/utils/listTreeDifferences.ts:54`. Removing a row of `[{ a: 1 }, { a: 2 }]` leaves `{ a: 1 }`
and `1` in `published`, and the commit does not name them. In a third of the two tables, 2,514 of 6,134 forms hold such values.
They are harmless, because `initializeOccurrences` clears the number when it is taken again. The check itself is right.
**Say instead:** "An ended row keeps its last published value until its number is taken again, so only what this commit published
is asked."

### 2. The list of places that need no question misses one (run)
`SETTLE/DETAIL.md:73` names four lists that give out ended entries without a question. There is a fifth: `applyLayout` keeps the
changed selections in a list of its own and calls `applySelection` for each (`SETTLE/wave/utils/structure/applyLayout.ts:39`).
An ended selection came through 173 times in a third of the tables. It leaves nothing (read): its field is not live, and
`settleFlags` asks about the flags it queues. Name it with that reason, or ask there. I would ask, because it costs one lookup
for each changed selection and the document then needs no fifth reason.

Three smaller points in the same item:
- Its first sentence says that settling does nothing for an ended row, and `retireItem.ts:14` says "does nothing more". The item
  then lists work that is done. `settlementWork.ts:40` has the exact words: the entries "leave no trace".
- "The cells walk only the places of their own instance" is too narrow. They also walk into the rows of its lists, which ended
  with it. The conclusion holds. No ended cell was given out in the third of the tables, so this part rests on reading.
- `entering` is named as a list whose reader looks at liveness first. `takeEntering` does; `noteRows`
  (`SETTLE/wave/utils/createOvertime.ts:39`) does not. An ended row there could only allow one more wave past the limit (read).

### 3. The name of the fourth form gives a reason that is not the reason (run)
`SETTLE/utils/outputs/__tests__/leavingReaders.test.ts:188`, and the comment at line 15. The name says that the cell "went to
another row before the list was published". In the trace, no input that takes the cell off a standing list also writes that list,
so the order does not matter there. With `flushRebinds` moved behind the publication of the outputs, and also with `f15a19b88`
undone, the form still passes. **Name it by what happens,** such as "whose position cell moves to the row the input brings", and let the comment say
that the input writes nothing in the list the cell leaves.

### 4. One new test checks a call where a value would show the rule (run)
`SETTLE/utils/outputs/__tests__/readOutputs.test.ts:41` asserts that `publishOutput` returned true for something that left. The
consequence is visible: a formula that reads an object around the one that leaves keeps its old value without the rule.
Form 3 of `forms.md` is that test. It passes now and fails when `relive` always clears `solved`. The rule belongs to `relive`,
so its place is `wave/utils/structure`. The base name `readOutputs` names no unit.

## Question 1: cause, and one rule
- **`4e07a7cb5`: cause.** The question stands where the request is taken, as `DETAIL.md:73` asks. That is better than my patch, which
  asked inside `installFormula`.
- **`c5c315f7f`: cause.** The rule now belongs to the flush and has its sentence (`DETAIL.md:93`). `isShared` is still needed: without it,
  leaving the old way would take off what the new way needs. Its premise is stated and holds: `slot` is written in one place
  (read), and no two ways met at different steps in 27,892 visited places (run).
- **Other readers do not have the old fault in what I tried (run).** A formula in a row that is replaced, inserted, removed or moved into another template,
  and one condition that takes over from another, built 0 outputs again at 2, 64 and 256 rows.
- Finding 4 of the first report (`isAttached`) is still open, as agreed for step 02.

## Question 2: the documents
Apart from findings 1 and 2, every changed sentence of `DETAIL.md`, `settlementWork.ts`, `retireItem.ts`, `flushRebinds.ts` and
`togglePlaces.ts` agrees with the code (read). The only contradiction is "does nothing" against "leaves no trace".
I did not repeat the numbers of the commit messages.

## Question 3: the tests
I undid one rule at a time in the copy. Every new test fails for its own rule:

| Undone | Tests that fail |
|---|---|
| the question for a request | `publishes nothing for a row that an earlier formula of its wave ended` |
| all join, then all leave | the new cases of `flushRebinds.test.ts` and `unreadOutputs.test.ts` |
| ended rows are not compared | `enqueueChangedReaders.test.ts` |
| the question in `evaluateStructure` | both condition tests of `wave/__tests__/endedRows.test.ts` |
| recursion in `isOutputRead` | the first test of `readOutputs.test.ts` |
| `relive` leaves a read output to the publication | the second test of `readOutputs.test.ts` |

- `unreadOutputs.test.ts` states the rule of the flush by its effect, in both orders. `flushRebinds.test.ts` states the order of the calls.
- **Keeping the two neighbours is right.** The name of the third is true: with `f15a19b88` undone and hidden readers no longer
  counted, it fails. The fourth needs another name (finding 3).

## Question 4: smells (read)
Only the file name and place in finding 4. The helpers of `flushRebinds` lie one level below it, its two private functions are short, nothing
refers to `rebindCell` outside old records, and no import goes in a wrong direction.

## Not checked
Whole test groups, `bench:growth`, lint and typecheck, elapsed time, and undoing an input that fails between joining and leaving.

# Forms (`forms.md`)

## 1. A request for a row that ended in the same wave

Schema: `on`, `k` numbers; a fragment active on `/on === 1` declares `l`, an array of `{ d: number, derived '/k + 1' }`.
Load `{ on: 0, k: 1, l: [{}, {}] }`, then set `/on` to 1.
The value is right: `{ on: 1, k: 1 }`. After the input `State.lastNotify` names one occurrence outside the form, and
`State.published` keeps 2 for it. With three rows there are two of them, with one row none.
I did not ask the model about this very form. `row-readers/549`, `row-readers/1322`, `lifetime/nested/28` and
`row-law/fragment-extra/raw/5` of `boundary-answers.jsonl` do the same and agree with their model answers.

## 2. Two positions, one row in front

Schema: `outer` is an array of `{ rows: array of { inner: array of number } }`; `see0` is active on `/outer/0 !== undefined`,
`see1` on `/outer/1 !== undefined`, declared in this order.
Load two rows of `outer`, each with n rows of `inner: [1]`, then `insert(0, { rows: [] })` on `/outer`.
Calls of `publishOutput`: 10, 134, 518 for n = 2, 64, 256. With `see1` declared before `see0`: 4, 4, 4.

## 3. An object inside a read object leaves

Schema: `on` a number; `outer` an object with `box`, an object `{ x: number }` active on `/on === 1`; `seen` a number, derived
`((/outer) || {}).box === undefined ? 0 : 1`.
Load `{ on: 1, outer: { box: { x: 2 } } }`, set `/on` to 2, then to 1: `/seen` is 1. Set `/on` to 0: `/seen` is 0.
When `relive` clears `solved` of every container that leaves, also of a read one, a test of these steps fails (run); by reading, the last value stays 1.
I did not ask the model about this form.
