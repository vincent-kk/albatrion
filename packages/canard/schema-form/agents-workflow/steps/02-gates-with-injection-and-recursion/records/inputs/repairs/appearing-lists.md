> 규칙이 컨테이너를 줄 때 그 안의 자리가 무엇을 지니는지의 규칙입니다. `2708be631`에서 시작해 `71da364f8`까지 고쳤습니다. 남은 H는 [03의 미룬 결함](../../../../03-remaining-features/KNOWN-DEFECTS.md)의 "추론한 종류가 다른 종류의 값을 막는 문제"이고, G는 엔진의 계약(`value-acceptance`)이 정한 차이입니다. 앞은 규칙이고 뒤는 결과입니다. 본문이 가리키는 폼은 옮기지 않았습니다.

# What a place inside a container keeps when a rule gives the container

A *place* is a named field of an object or a row of a list. Model: `Form/Input/Frozen.lean` (`continuing`, `restore`), `Origin.select`, `Program.advance`. Every cell below was asked of the model (`probe*.jsonl`, 118 forms).

## The rule

**A container goes on, or it is cut. A place that did not show when the wave began and still does not show keeps its own original in a container that goes on, and has what the rule gave it, or nothing, in one that is cut. A list a rule gives anew cuts everything below it, also inside what appears there in the same step; an object that is cut ends at the next object or list that goes on.**

A container **goes on** when it is protected, when it appears in this step with its own original or its default, or when an object takes the place of an object that no earlier write of the wave ended. Any other is **cut**. A list that shows and is not protected is always cut, whatever its new value is.

What a place **holds** is the original of its field. A value the list shows there itself belongs to the list. It ends as soon as a rule gives the list, where the row is a name of the field as the wave began, and nothing starts from it.

## One answer per place

| The place, at the end of the step | Container goes on | Cut, object | Cut by a list (itself, or any list above it) |
| --- | --- | --- | --- |
| showed before | protected value, else the proposal | same | same |
| appears, holds a readable original | the original | the original | the original: a scalar, an object's shown fields, a list's **length** |
| appears, holds none | default, else the proposal | same | same |
| … and what is inside it and does not show | keeps its own | keeps its own (it goes on: 3a2, 3d, C1, C4 to C6) | **the proposal, or nothing** (3b, 3e, 1e, C7 to C9, T10) |
| stays hidden or waits | keeps its own | **the proposal, or nothing** | **the proposal, or nothing** |
| row past the old length, or one left from before the list had a value | (a list that goes on keeps its length) | | same as "holds none" |

**Default or proposal first** is decided by the step in which the row appears, and this is why `/c/0` and `/c` differ. A row appears together with its list only at a position the address still showed as the step began; it holds none, so its default comes first. Any other row *waits* one step in a list that took only the proposal: by the table it has the proposal, holds it, and appears with it. Held `[[1]]` under a number, rows with default 3:

- `/c/0` alone is given `[71,72]`: the address `/c/0` still shows the `[1]` of the list `c`. Position 0 appears with its list: 3. Position 1 waits: 72.
- `/c` is given `[[71,72]]`: what `c` showed at the row ends with it, so no position shows. Both wait: 71, 72.

Where the list began or turned its type changes nothing in the table. It only decides which cell applies: a list that turned its type did not appear, so it is not protected and is cut; what it held at a row was its own, so the row holds none.

A write **inside** a waiting row starts from what the row holds: its original (`own`, `conflict`), or what a rule gave it in an earlier wave, which is stored as its original. After a turn of the type it holds nothing (`number`, `whole`, `object`: `/c/0/a` = 71 gives `[{"a":71}]`). No test for protection or for the turn is needed.

## What each cause was

| | Cell the engine misses |
| --- | --- |
| 1 | `placeItem` says "cut" for every waiting row, also in a list that goes on |
| 2 | equal value, other origin: the cut is noted and its portion is not handed out |
| 3, (a) | what is inside a place that appears below a cut list: hidden fields, and the rows of a list |
| 4 | a write starts from the value of the list, not from what the row holds |
| 5 | the list's own value is put back although the row was a name of the field |
| 6 | a row left past the old length was never listed |
| (b) | a row that appears together with its list: what the list got was only a proposal, so the default comes first |

**Trial 3 is too wide.** It goes into every object that appears. In a cut *object* the model keeps the hidden original: `b` cleared and given again while `b.o` appears, `h` held 2, given 72: model 2, engine 2 now, trial 72. No table has such a form; I add them.

## In the code

1. `isCut` stays the one question, asked in `protectRecord`, `protectList` and `severOtherLayout`. They note the *container* that is cut and has a place that does not show, with whether a list cut it. No row is listed any more, so `appendItems`, `placeItem` and the rows past `members` need no word of it.
2. `settleSevered` answers once per place after the grants, by the table: skip what showed as the wave began; hidden: take the portion (and end the list's own value if the row was a name); shown and below a cut list: go into it; else stop.
3. `ParkedValue.isReplacing` goes away. `joinProposal` hands the rows of a list that appears their portions like the children of an object; step 2 takes them or drops them.
4. `installField` compares the value only where nothing was cut.
5. `readHeld` reads the original of the row, not the list's value, where the row is a name of the field.
6. (b) `grantField` hands the rows of a list that took only a proposal their portions as proposals.

1 to 3 are one commit (causes 1, 3, 5, 6 and (a) are one cause). 4, 5 and 6 are one each. I touch neither `measureReach` nor `grantEntry`.

---

# What a rule gives and what a hidden place keeps: report

Branch `1.0.0/step-02-one-compile`, from `2708be631`. Every number is from a run unless the line says "read".

## Commits, one per cause

| Commit | What it repairs |
| --- | --- |
| `a81cda93b`, `eba64a141` | The rule for a container that goes on or is cut, and two places it had not reached |
| `d07979846` | A list that is given the value it shows |
| `a8ac3d9bc` | A write inside a row that waits |
| `3e3b4948b` | The default of a row that appears together with its list comes before what a rule proposes |
| `4d0d97055` | A: a hidden container whose inside another piece gives another type |
| `1b3d33d53` | E: the handler of a field whose formula leaves |
| `b25a5c83a` | C: the empty value of a field that has left |
| `760995e88` with `5dceb0b3e` | B: a name in a new row whose field stays hidden. The first commit holds a test file that does not parse; the second repairs that file |
| `b6295d300` | F: a value no type reads below an object a handler gives or clears |
| `068587f17` | The table, five generators and the stop tests |
| `1d2e5e2a8`, `c458a6dd0` | The calls that E and F had added |
| `47241bd12`, `fda7514ed` | The decision on `options.propertyOrder` |
| `71da364f8` | A sole alternative that names its definition by a reference |

## Forms

- **The 9,438 forms:** 9,396 are served and all agree with the model; 42 are refused (`derivedContainer`). Before, 1,177 differed.
- **The table:** 1,369 forms of five origins, below the limit of 2,000. I did not take the 9,438 and thin them. I wrote smaller generators over the same axes, and each prints all of its forms. 237 of the 1,369 differed on `2708be631`.
- **Does the table notice a break?** I took out or widened one part of the repair at a time in a copy, 18 ways, on `b6295d300`. The forms noticed 16 of them. Two changed no form: leaving out the test of size before `endBelowCutLists`, which only saves work, and widening `isBelowCutList` alone. Trial 3 of the review as a whole, which widens both, is noticed.
- **The test cases:** the 43 cases of `cutContainers`, `hiddenTypes`, `namesOfAWave` and `unreadSources` that can be written as forms were asked, and the model gives what they expect. The cases of `leftFields` and `movedObservations` were not asked in this way. One case of `unreadSources` has no form, because the forms cannot say that a list has a row without a value; it follows from the rule.

## What still differs, by cause

`matrix-1`, `matrix-2`, `random`, `random-2`, `repairs` and `findings` hold 25,551 different forms. I played them with the harness of the review.

| Forms | Cause |
| ---: | --- |
| 110 | `put` and `update`: the model takes neither, and the review's translation holds only for some states (its report says so) |
| 92 | A handler writes to a decimal name. I asked again without those writes: the model answers 59 of the forms and 58 agree, the last one is G. The others are sorted by a rule in a script |
| 27 | The order of keys after a load against a new form (known from the review) |
| 8 | A new order of keys without an event (known from the review) |
| 26 | Refused as authoring errors. One of them, `row-that-is-off-2/F7`, has a row without a type |
| 5 | **Open, G:** a formula that gives a text to a number field. `"2"` from a formula reads as 2 in the engine; the model leaves the field empty |
| 1 | **Open, H:** a piece without a type states `items` with `properties`, and a later piece states the same list with rows of text. The engine reads no row; the model reads the text |

All but F7 differed before my commits as well; F7 was not in the results I compare with. Sixteen `put` and `update` forms differ at another place than before.

`tk.answers.jsonl`: 70 of 105 forms are served, 24 differ, and all 24 write below a decimal name. Six more differ only in the harness of the review, which does not read a list written without `give`. So nothing there needed a commit.

## Cost

Calls of one input, 1,000 rows, against `2708be631`:

- Lists given anew, appended, appearing or left alone (15 scenarios): no row costs more.
- Lists given what they already are: as before (15 calls a row for numbers).
- **Rows with a hidden field given what they show: 215 calls a row instead of 110.** The engine used to skip them and kept the hidden originals.
- The recorded scenarios: all 34 that can be counted make the same number of calls on `71da364f8` as on `2708be631`. On `b6295d300` three were higher.

## Checks

- Engine folder, 1,112 files: matches its list of expected failures on `b6295d300` and on `c458a6dd0`; with one new file also on `71da364f8`.
- Nine slow files (tables, first layouts, rebuilt forms, snapshot, stopped and discarded inputs, many rows and entries): 202 tests pass on both. On `71da364f8` only the two tables were played again: 35,659 forms equal, the 64 known ones differ.
- Stops at every call, with the smallest form of each cause: pass. Each of these 11 forms differed before the repairs.
- **Not run:** the other 64 workload files of the engine, the scaling group, and the tests outside the engine except 26 files that use `oneOf` or `anyOf`.

## The sole alternative

The reference lost everything its definition states about the field, not only `required`. The rule is repaired in both counts (`selectFacets`, `selectFacetDeclarations`).

- **One test fixture changed, no expectation.** `mergeEffectiveSchema.test.ts` described three fragments without a scope, which made them look like targets of a reference. The product always states `fragment` for them; the test now does too.
- **Four tests outside the engine fail, with and without the change:** three of `activeAliasesPlacements.round-three` (`addressedControl` is refused) and one of `union-validation`.
- **Left for step 03, in its CARRIED-OVER:** the vote for `options.terminal` still does not count the target. The engine refuses every such form today.
- **Open:** a definition that a sole alternative states inside `allOf` still gives nothing, inline or by a reference: `oneOf: [{properties: {p: {allOf: [{$ref: "#/$defs/D"}]}}}]` has neither the default nor the title of `D`. Under `allOf` or `properties` it has both. This is how fragments inside an alternative were counted before; I did not change it.
