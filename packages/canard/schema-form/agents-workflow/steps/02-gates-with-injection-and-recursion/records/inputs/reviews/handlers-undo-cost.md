> 대상은 `c7724b862..c27d2830d`입니다. 지적 1은 `4effa36c0`, 3과 4는 `a243816fa`에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Item 6, conditions together with handlers: undoing, cost and structure

Reviewed: commits 1 to 4 of item 6, `c7724b862` to `c27d2830d`, with the joint refusal lifted. Paths start at `packages/canard/schema-form/src/core/engine/processes/calculate/processes/`.

## Verdict

**One finding blocks commit 6: a handler is not asked, and the value is wrong (finding 1).** The repair is one line. Commits 1 to 4 may stay as they are behind the refusal.

- **Undoing passes.** No stop left a trace, and nothing grows without end.
- **Cost passes.** No new work grows with what did not change. Forms without a condition and without a handler stay below the listed calls.
- **No existing check was weakened** (read).
- **Finding 2 belongs in commit 6 as well**, but does not block: `context.schemaPath` can name a piece that does not apply.
- **Structure:** two questions are answered in several places. One function each can answer them; I tried both.

## Findings

### 1. Blocking: a row of a second type is not asked when its list cuts it off or shows it again (run)

Smallest form: `l` is a list and `on`, `k`, `n` are numbers. Three pieces, in this order:

1. `/k !== 1`: the items of `l` are `number`.
2. `/k === 1`: the items of `l` are `string`, with a handler. For the row `/l/1` it writes 1 to `/n` when it is given no value, and 2 otherwise.
3. `/on === 1`: `l` has `omitTrailingEmpty`.

Open `{"on":0,"k":1,"l":["v",""]}`, then set `on` to 1. The list shows `["v"]`.

| Order of pieces 1 and 2 | `n` |
| --- | --- |
| as above | 2, the handler is not called |
| piece 2 first | 1 |

Rows that are objects or lists behave the same. A list with fixed `string` items and the same cut also calls the handler each time. The model's tool cannot judge this, because only an empty text, object or list is cut off, and the tool sees numbers only. I judge it by the rule that a handler runs when the published value of its field changes.

- **Cause:** `settle/wave/utils/observe/observeHandlers/observeEnd.ts`, the last line. It passes `items[index]`, which is the first declared type of the row. `queueHandlersBelow` returns at once, because that type is not live.
- **Smallest repair:** `queueHandlersBelow(state, resolveLiveItem(state, items[index]))`. With it all six variants (three types, two orders) are right, and the answers of the 7,319 joint forms do not change.
- **Test to add:** the form above in both orders, beside the last test of `switchedHandlers.test.ts`.

### 2. `context.schemaPath` can name a piece that does not apply (run)

`on` is a number. Piece 0 (`/on === 1`) and piece 1 (`/on === 2`) both declare `x` with a title and a handler, and nothing else declares `x`. Set `on` to 2:

| | `schemaPath` | `jsonSchema.title` |
| --- | --- | --- |
| engine | `#/allOf/0/properties/x` | that of piece 1 |
| 0.16.1, two `oneOf` branches with an `if` each | `#/oneOf/1/properties/x`, the branch that declares the handler | that of the same branch |

The two members of one context contradict each other here. Where `x` is also in `properties`, the engine answers `#/properties/x` for the handler of a piece. 0.16.1 did the same for a handler merged in from an `allOf`.

What the documents promise (read):

- `src/types/schema/inject.ts`: "The schema path of the current node. Represents the location of this node's schema definition within the JSON Schema."
- The site only lists the member. The skill's `inject.md` does not mention it. No `DETAIL.md` I read states it.
- `CONTROLS-079` in `derive.inject.test.ts` compares it with the path of the node, for a field with one declaration.

**What a consumer expects:** never a place that does not apply. For a handler in a branch, 0.16.1 gave the place of that branch. I recommend the declaration that gave the handler:

- It is the only one of the two that is always in effect while the handler runs.
- It equals the first declaration in every form with one declaration.
- The reports of a failed handler already name it (`rule.declaration`, which adds `/controls/inject`).

It differs from 0.16.1 in one case, the handler merged in from an `allOf`: the path would then be the one of the piece. If that must stay, take the first declaration **that applies**; this also ends the contradiction.

- **Cause:** `prepare/utils/buildGraphInput/readControlFacets/readInjectionContext.ts:18` reads `site.self.edge.shape.schemaPath`, the first candidate of the address.
- **Smallest repair (not tried):** `readControlFacets.ts` has the path of the declaration in scope where it builds `handle`; pass it to `readInjectionContext`. Say it in the comment of the published type.

### 3. Who owns a name at the start of a wave is asked in seven places, of two forms (run)

`stepInto` (twice), `takesProposal`, `protectList` and `parkValue` ask the state. `parkPortions`, `isReservedInStep` and `keepPortion` ask the snapshot. `DETAIL.md` explains why there are two: after the layout step only the snapshot knows the start.

The snapshot also knows it before the step. I let the four functions of the first group ask `state.snapshot`: the answers of the 7,319 forms do not change. So one function, for example `wasFieldName(state, child)`, can say the sentence "a name is a field's if a declaration in effect at the start of the wave offers it". Then:

- the paragraph on the two sources in `wave/DETAIL.md` becomes one sentence;
- `takesProposal` keeps only its own clause, the protected key;
- `isReservedInStep` is that function, or `isReservedName` of the state.

I ran the answers, not the unit tests, with this change.

### 4. "What stood here goes on" is written three times, and once is enough (run)

- `protectRecord`: `!isConnected && (!isHeld || connection === CUT_BY_LIST)`
- `protectList`: `!isHeld || connection === CUT_BY_LIST`
- `severOtherLayout`: `!goesOn(…)`, without the exception for a protected value

The first formula answers all three. For a list `goesOn` is false anyway. For `severOtherLayout` the exception changes nothing: a protected value there is no object, so `keepContents` ends the fields when the type turns (read). Taking the exception in fails no test and changes no answer; so does letting `protectList` ask `goesOn`. All of findings 1, 3 and 4 together leave the answers unchanged too.

One function `isCut(state, id, value, fresh, connection)` can replace the three formulas; `goesOn` stays as its part, because `protectRecord` also passes on whether the object is connected. The sentence is: "What stood here ends unless an object takes the place of an object or the value is protected; inside a list given anew protection does not help."

### 5. Smaller points of structure (read)

- **`fresh` and `connection` always travel together** through `protectValue`, `protectRecord`, `protectList`, `severOtherLayout`, `goesOn` and the type `Protect`. The rule on data clumps asks for one parameter.
- **The walk over the names of an object without virtual groups** has four new copies (`grantField`, `keepPortion`, `severOtherLayout`, `protectRecord`) beside the older ones in `clearContents`, `clearHiddenChildren` and `receiveObject`. One helper that lists the first occurrences would hold the exception for virtual groups once.
- **`divideKept` in `keepPortion.ts`** has a body of more than eight lines and calls itself. The rule on helpers gives it a file of its own.
- Names, comments, one exported function per file and the documents of the changed rules are in order. The refusal in `settle/DETAIL.md`, line 13, has to go with commit 6.
- The linter reports only unresolved `@/` paths in the copy, which come from its place.

### 6. The stop tests have no form with conditions and handlers together (read)

- `operate/utils/__tests__/fixtures/stoppedForms.ts` has none, because the refusal stood. Commit 6 should add some; `scripts/scenes.ts` has 17 to choose from.
- **Older defect in the same file:** `a handler whose entries meet in fields, keys and rows` stands inside the object `LOOP`, not inside `FORMS`. It is never stopped, and it lies in the schema of the field `loop` as an unknown key. A merge appears to have put it there. Move it to `FORMS`.

## The clauses the author asked about

- **`keepContents` without clearing below an object without a source: keep it.** With the old line one test of `replacedOriginals` fails ("lets a field still take it").
- **`severOtherLayout` without an exception for a protected value: right, but not needed as a difference.** See finding 4.

Fifteen clauses were taken out one at a time. The coordinator ended the list at fifteen. Each ran against nine test files with 119 tests: `namesOfAWave`, `replacedOriginals`, `protectedOriginals`, `switchedHandlers`, `conditionalHandlers`, `editWithin`, `foldedWrites`, `arrivingLists`, `handlerTouches`. That is not the whole folder.

| Clause | Tests that fail |
| --- | ---: |
| `keepContents` clears below an object without a source again | 1 |
| `severOtherLayout` is not called | 1 |
| `severOtherLayout` ends also what goes on | 1 |
| `severOtherLayout` spares a protected value | **0** |
| `protectList`: a protected list inside a list given anew goes on | 1 |
| `protectList`: rows without a declaration are listed too | **0** |
| `protectList`: rows pass `CUT`, not `CUT_BY_LIST` | 3 |
| `protectList`: a waiting row is joined with the record | 1 |
| `protectRecord`: a protected object inside a list given anew goes on | 3 |
| `protectRecord`: a protected key stays although its field shows | 1 |
| `installProposal`: also below a made object that is hidden | 1 |
| `grantField`: also in an object with a claim | 10 |
| `settleField`: a field that appeared is settled too | 3 |
| `settleField`: the row's own value is not put back | 2 |
| `keepPortion`: divided by the declarations after the step | 1 |

The first zero is finding 4. The second is the clause the message of `c27d2830d` names as saving work only.

## Undoing (run)

Each input was stopped at the entry of the functions of the calculation, callbacks included. After each stop the whole form was compared with a copy taken before (columns, identities of values, members, notes). After every sixth stop in most runs (every fifth to twelfth in all), the form took that input again and three more, beside a twin that was never stopped. Outcomes with their events and reports, all columns, which outputs stayed the same object, and what each handler was given had to be equal.

| Form | Result |
| --- | --- |
| list given whole over rows with a hidden value | clean |
| the same while the hidden fields open in the same wave, two handlers | clean |
| object cleared, given and edited in one wave, two levels | clean |
| writes by path below a hidden object | clean |
| `omitTrailingEmpty` changed by a piece as the handler writes | clean |
| the same with rows that have conditions | clean |
| a handler that changes with its piece | clean |
| a handler only a piece has, comes and goes in one input | clean |
| a type that takes over what a rule gives | clean |
| three types at one address, a list among them | clean |
| a handler that throws in the second wave | clean |
| rows that each have a condition and a handler | clean; about 910 of the 3,283 calls of the last input were not reached |
| rows a piece declares, given anew | clean |
| lists in lists, moved and given | clean |
| a tuple with a conditional place | clean |
| a shared `$ref` with a condition and a handler | clean; about 55 of the 3,696 calls of the second input were not reached |
| branches of a tag with handlers | clean |
| the wave limit (388,730 calls) | clean, a sample of about 200 stops, the last calls included |
| the structure limit (1,000,429 calls) | clean, 12 stops only |

More than 100,000 stops in the first 17 forms. The author has no stop test with both; all 17 are new.

**Repeated inputs.** Each of the 17 forms took its four inputs 1,000 times, once as they are and once with a stop at a drawn call before each. No list, map or column is larger after 1,000 turns than after 100. One count moved between 4 and 8 in the run with stops (`solved` of a list of rows): it is how often an output shares its rows with another one. It goes back and forth and does not grow.

**Built anew.** 7,335 forms with handlers and the model's answers, 6,933 of them served and 27,910 inputs. After each input the form was compared with the same made again.

- One form differs, `give-object/2090`: the condition of `/b/l/0/q` below a hidden list keeps the facts `[0, false]` where settling again gives `[undefined, false]`. It differs in the same way without its handler, so it is older than this item. No value shows it.
- 402 forms still answer `ref`; they wait for item 7.
- Values: all agree but `old-tests/dispatch.all-failures.test.ts/unknown`, which writes to a name with the operator `@` and has no condition.

## Cost (run)

Calls of one input; native copies grow alike.

**No condition and no handler.** All twelve listed scenarios I counted are below the list. At 64 / 256 fields: load 60,636 / 252,882 (listed 61,160 / 254,942), leaf 1,537 (1,634), object write 1,133 / 3,437 (1,140 / 3,444), commit 294 (304). I did not count the other sixteen.

| Input | 64 | 256 | 1,000 | Grows with |
| --- | ---: | ---: | ---: | --- |
| rows with both, one changes | 1,420 | 2,956 | 8,908 | the rows, by 8 calls each |
| the same rows with the condition only | 1,075 | 2,611 | 8,563 | the same: both together add 345 calls at every size |
| list of n rows given whole, a hidden field in each | 22,141 | 86,096 | 333,988 | what is given |
| the same without a condition | 21,171 | 83,191 | 323,507 | |
| object given whole over n hidden fields | 1,463 | 4,151 | 14,567 | the names of the object |
| n writes into one object | 2,372 | 8,516 | 32,324 | the writes |
| a piece cuts the end of a list with row handlers | 3,551 | 12,195 | 45,679 | the rows; 146 calls more than without a handler |
| a leaf beside n rows with both | 215 | 215 | 215 | nothing |

| Input | 2 | 4 | 8 | 16 |
| --- | ---: | ---: | ---: | ---: |
| k pieces with a handler each, go to the next | 670 | 706 | 778 | 922 |
| k pieces with a title each | 424 | 460 | 532 | 676 |
| chain of k handlers beside a condition | 887 | 1,331 | 2,220 | 3,997 |
| the same without a condition | 843 | 1,271 | 2,128 | 3,841 |
| k wholes of one object with 64 names | 1,518 | 1,806 | 2,382 | 3,534 |

**Faster than what changed, both older mechanisms (cause read from the names of the functions):**

- One row that changes sorts all rows of its list (`orderByLayout`). Rows with a condition only do the same.
- A write k levels down calls `readPlace` 36, 136, 528 and 2,080 times for 8, 16, 32 and 64 levels, the square of the depth. Opening such an object calls `findLiveTwin` in the same proportion.

## The tests that changed (read)

`endedRows` and `editWithin` follow a new parameter and expect what they did. `listRecordLeft` gained `severed`, so the undo check sees it. Two rows left the list of failing tests, as the message of `c82eda341` says. Two sentences of `DECISIONS.md` changed as `questions.md` decided.

## Not checked

- 44 further clauses of `scripts/mutate.mjs`, and the fifteen against the whole folder.
- Unit tests with the repairs of findings 1, 3 and 4; I ran the answers only.
- The type check, whole test groups and the workload tests, also those that open every answered form. Commit 6 changes their counts.
- Handlers on objects and lists beyond the forms above; values are with the other reviewer.
