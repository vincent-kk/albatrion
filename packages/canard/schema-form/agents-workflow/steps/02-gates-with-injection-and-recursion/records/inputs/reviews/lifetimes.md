> 대상은 `a40dc68f8`과 `724d05375`입니다. 지적 1은 `1c325a923`, 2는 `724d05375`, 3은 `dc5077c0f`, 4는 `b6295d300`, 5는 `6f05fb7a8`에서 고쳤습니다. 6 가운데 배열 동작이 던지는 내부 오류는 `3ec0ffba0`에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Review of item 8, one record of lifetimes (commits 1 to 6, `a40dc68f8`)

## Verdict

**Not closed yet: one wrong value is left on `724d05375` (finding 3).** It is older than this item and has a small repair. On `a40dc68f8` two findings of the item itself blocked it: departures out of the order of the layout (1) and fields that stay below a `Date` in a row (2). `1c325a923` and `724d05375` repair them, and I ran my checks on `724d05375` once more: both are gone and nothing new came. Everything else that I asked of the rule held: the one record, the kept values, the undoing and the cost.

Paths start at `packages/canard/schema-form/src/core/engine/processes/calculate/`. "Ran" means a run of the engine on my copy, "read" means the code only. "The base" is `0e155e769`.

## Findings

### 1. Blocking on `a40dc68f8`, new in this item, repaired in `1c325a923`: departures out of the order of the layout

An address of type `["object", "array"]` that turns from an object into a list. The input is `set /m []`.

```json
{"schema": {"type": "object", "properties": {"m": {"type": ["object", "array"], "properties": {
  "a": {"type": "number"}, "l": {"type": "array", "items": {"type": "number"}}}}}},
 "inject": {"#/properties/m/properties/a": []}, "initial": {"m": {"l": [1]}}, "steps": [{"set": ["m", []]}]}
```

(`a` has a handler that writes nothing; without any handler this form is refused by the name `array`.)

| | Departures | Original of `/m/l` |
| --- | --- | --- |
| Rule | `/m/a`, `/m/l`, `/m/l/0` | `[1]` |
| `a40dc68f8` | `/m/l`, `/m/l/0`, `/m/a` | missing |
| Base | `/m/a`, `/m/l`, `/m/l/0` | missing |

- Sentence of the rule: "What ended is listed as it stood before the input" (3).
- Cause (read, and confirmed by a trial repair): `processes/settle/utils/lifetimes/orderPreviousLayout.ts:17` asks `readChildPosition` for a named field, and `structures/state/utils/address/readChildPosition.ts:13` reads the **present** kind of the parent. The place is a list by then, so all named children get the column `pos`, are equal, and stay in the order in which they were switched off.
- The missing original is older than this item. `structures/state/utils/readings/readOriginal.ts:21` asks the present kind in the same way. 121 forms of the boundary table show it, on the base too where I looked (2 forms).
- Smallest repair: tell a row from a named field by something that does not change with the parent.
- How often: 38 of 1,001 random forms with such an address. No recorded table names the order; one form of the boundary table shows it (`container-values/handlers below an address of two kinds, an object that a list replaces`).

### 2. Blocking on `a40dc68f8`, repaired in `724d05375`: fields stay below a `Date` that a list gives to a row

```json
{"schema": {"type": "object", "properties": {"k": {"type": "number"}, "r": {"type": "array", "items": {
  "type": "object", "properties": {"x": {"type": "number"}, "d": {"type": "number", "controls": {"derived": "/k + 1"}}}}}}},
 "initial": {"r": [{"x": 4}]}, "steps": [{"set": ["r", ["a Date"]]}, {"set": ["k", 1]}]}
```

| Input | `a40dc68f8` | Rule |
| --- | --- | --- |
| `set /r [Date]` | value right; `/r/0/x` and `/r/0/d` still show, no departure | both end |
| then `set /k 1` | `r` is `[{"d": 2}]`: **the `Date` is lost** | the `Date` stays |
| or `set /r/0/x 7` | `r` is `[{"x": 7}]` | refused, no field is there |

- I ran the second line with one more field in the row, `c` with `active: "../x === 4"`; the third with `x` alone.
- Sentence of the rule: "A value a field reads whole shows no fields below it" (5).
- The same with `merge` and `overwrite` at the root, `merge` at the list, a list in an object, a list in a list; for `Date`, `Map` and a class instance; with and without a condition in the form.
- Right: the row written by its own address, `update`, `push`, `insert`, a load, a handler that gives the list, a new row, and an accepted `null` in every one of these ways. So the same value at the same place depends on the way it came.
- On the base the first input already shows `[{"z": 9}]` (with a default) in place of the `Date`. Commit `6a9104631` repaired the value and left this way open.
- Cause: a whole write starts its rows over (`placeItem` → `restartItem` → `processes/settle/utils/instances/restartFields.ts:27`), and that function lets the layout step decide the children again only for an address with a source route, that is one of several types or with `null`. `setObjectSource` asks the question, `restartFields` does not.
- Smallest repair, which I tried: touch the children there also when `closesFields(state, id)` (`repair-2.patch`). No run of point 3 then shows a field below such a value.

### 3. Blocking, open, older than this item: a value of ended fields comes back in a row

The same on `724d05375`, `a40dc68f8` and the base.

```json
{"schema": {"type": "object", "properties": {"on": {"type": "number"}, "r": {"type": "array", "items": {
  "type": ["object", "array"], "properties": {"a": {"type": "number"}, "b": {"type": "number"}}, "items": {"type": "number"}}}}},
 "inject": {"#/properties/on": [{"when": 2, "write": {"/r/0/b": 6}}]},
 "initial": {"r": [{"a": 1, "b": 2}]}, "steps": [{"set": ["r", [[7, 8]]]}, {"set": ["on", 2]}]}
```

- Engine after the last step: `r` is `[{"a": 1, "b": 6}]`. Model: `/r/0/a` has no value.
- The same when the handler gives the row an object, and for such a field inside a row. Right: the list written to `/r/0` itself, the same field outside a list, a row that can be `null`.
- On `724d05375` the values also show in `readInactiveEntries` of the row, the list and the root, as `/r/0/a` 1 and `/r/0/b` 2, while the list shows.
- I class it as blocking because the task counts a wrong value and something of an ended field that shows as blocking. This item did not bring it in.
- Cause (read, and confirmed by a trial repair): a whole write of a list starts its rows over with `installInitial`. When the place becomes a list, `processes/settle/utils/instances/installInitial/installInitialContents.ts` installs the rows and returns, so the named fields of the same place keep their sources. The write at one address clears them (`clearHiddenChildren`).
- Smallest repair: install `undefined` to those children in the branch for a list (`repair-3.patch`, three lines). With it all nine forms I asked the model about agree, and the kept values are gone.

### 4. Not blocking, older: a value that no type could read comes back after a handler cleared the object

Same on the base. The model answers both readings.

```json
{"schema": {"type": "object", "properties": {"on": {"type": "number"}, "c": {"type": "object", "properties": {"k": {"type": "number"}},
  "allOf": [{"controls": {"active": "./k === 1"}, "properties": {"q": {"type": "number"}}},
            {"controls": {"active": "./k === 2"}, "properties": {"q": {"type": "array", "items": {"type": "number"}}}}]}}},
 "inject": {"#/properties/on": [{"write": {"/c": {"clear": 1}}}]}, "initial": {"c": {"k": 2, "q": 2}}, "steps": [{"set": [["c", "k"], 1]}]}
```

`/c/q` is 2 after the step; the model has no value. A discriminator in place of the fragments shows it too. It needs a load in which the handler clears the object while `q` holds a number that its list type cannot read; the same clear in a later input is right, and so is a `q` of the right type. I did not look for the cause: it lies in how a protected value and a clear by a rule meet, not in the lifetimes. It is a wrong value, so it needs a place in a list of defects.

### 5. Not blocking: ended rows keep their values until their place is used again

A list of 1,000 rows `{a, b, l: [n], extra}` that is cleared (by `clear`, a number, `[]`, a handler, an overwrite) leaves no `twin` and no `solvedTwin`, as commit 5 says. The columns `published`, `stored`, `original`, `extrasSrc`, `extrasList` and `items` still hold 2,000 output objects and the caller's values, and the snapshot holds the same. Nothing of it shows, and it does not grow (point 2). `DETAIL.md` names as the prevented failure that a copy of the output stays for each row; `published` is such an object. Either `freeRetired` lets go of these columns too, or the sentence should say what stays.

### 6. Not blocking, older, outside this item

- **Attribution.** A formula in a definition that carries its own `active` and is used by `$ref` has no attribution in `sourceChanges`; written inline it is `automatic`. Smallest form: `out/attr3.jsonl`. Same on the base. Found because 5 of 900 forms differed when their rows were moved to `$defs`.
- **An internal error at the public node.** `push` at a node of type `["object", "array"]` that shows an object, or nothing, throws `internal: an array verb at a field whose kinds exclude array` where `ARRAY_METHOD_ON_NON_ARRAY` is promised. `canEditItems` looks at the types, `runArrayVerb` at the kind that shows. Same on the base.
- **Errors set from outside** stay in `globalErrors` of the root after the row they name has ended (199 times in 400 forms). No new row took one. Same on the base; I found no sentence that decides it.

## What I ran

| Point | Run | Result |
| --- | --- | --- |
| 1 | My judge (`scripts/check.mts`, imports nothing) on 2,500 forms of my own with five inputs each: 15,000 inputs, 17,586 arrivals, 19,440 departures, 2,291 moves | no difference |
| 1 | The same on the two recorded tables: 40,900 forms, 212,000 inputs | finding 1 and the missing originals |
| 1 | 1,001 forms with an address that takes an object and a list | finding 1 |
| 1 | The reports of the 2,500 forms against the base | 12 forms differ, only in the order of what a handler fills or empties; the base has it in the order of the writes |
| 1 | 900 forms written six other ways (an idle or a shown condition, an idle handler, a handler in a row beside it, rows by `$ref`, another text of the conditions) | the same reports, but for the attribution of finding 6 |
| 1 | Values against the model: 335 forms of my own, and 3 of 4 forms in which a field or a row comes and goes within one input (the model does not take the fourth) | one differs, finding 4 |
| 2 | 1,000 rounds of eleven kinds of replacement | nothing reachable from the form grows between round 100 and 1,000; an ended field is in no table by lifetime |
| 2 | The public tree of 400 forms: every node marked, given an error and a listener | 27,426 nodes stay with their marks, 2,170 new ones have no mark and no error, no ended node hears of a later input |
| 3 | `Date`, `Map`, a class instance, `null` at six places in eight ways, 624 runs | finding 2 |
| 4 | 800 forms: independent writes in two orders and with detours; 417 of them keep a hidden value | the same values and kept values |
| 5 | The input that changes most of ten forms, stopped at every call of an exported function | the form is what it was, and the input gives the same afterwards |
| 5 | 250 forms: three inputs that end at the limit before each good one, 3,750 in all | every one of 1,250 outcomes as in a form that never saw them |
| 6 | Calls, below | the work follows what changed |

### On `724d05375`

| Run | Result |
| --- | --- |
| My judge on the 2,500 forms of my own | no difference, the same totals |
| My judge on the 1,001 forms with an address that takes an object and a list | no wrong order (38 before) and no wrong original |
| The 624 runs and the 17 ways of a `Date` in a row | no field below a value read whole |
| Rows and fields of rows that turn between an object, a list and `null` by a whole list | the reports are right; `restartFields` no longer asks the schema, and nothing is lost by it. Finding 3 came from here |
| 1,000 rounds of eleven replacements | nothing grows |
| The costs of rows with a condition | four to fourteen calls fewer than on `a40dc68f8`, `clear` of 1,000 rows 28,252 for 32,259 |

I read both repairs. The first asks the position of the child itself, which does not turn with the parent, and repairs the missing original as well. The second asks the value. I did not repeat the stops, the discarded inputs, the other spellings, the public tree, the order of inputs, the levels and the recorded tables there.

A row that the input ends and a handler gives back within the same input gets a new lifetime. My check called this a difference at first (23 of 2,500 forms). The contract of `OccurrenceRef` says that truncation ends the lifetime of an item, so the check was wrong and the engine is right. The same holds for a row that a verb moves to a place of another tuple template.

### Cost

Calls of the functions of the calculation, every function unoptimized. Rows have a condition; plain rows behave alike.

| Input | 64 / 256 / 1,000 rows | Base at 1,000 |
| --- | --- | --- |
| one key merged beside the rows | 214 / 214 / 214 | 15,256 |
| a field of one row | 696 / 1,272 / 3,504 | 8,571 |
| `push` | 1,665 / 3,969 / 12,897 | 12,972 |
| `pop` | 1,152 / 3,840 / 14,256 | 17,293 |
| `insert` at 0 | 8,296 / 29,996 / 114,209 | 136,304 |
| `remove` at 0 | 7,513 / 29,215 / 113,428 | 135,479 |
| `clear` | 2,307 / 8,451 / 32,259 | 53,542 |
| the row that left the first place pushed at the end | 1,775 / 4,463 / 14,879 | 17,935 |

| Levels | 32 / 64 / 128 |
| --- | --- |
| recursion, opened at the top | 22,407 / 44,531 / 88,758 |
| recursion, closed at the top | 9,404 / 18,344 / 36,203 |
| recursion, only the last level opens | 3,082 / 5,162 / 9,322 |
| spelled out, opened / closed at the top, at 128 | 50,485 / 19,853 |
| first write at the last level | 3,485 / 6,685 / 13,085 |

The levels grow in proportion; the third power and the square of the depth are gone. One field of one row still costs three calls for every row that did not change (`readRef`, `resolveLiveItem`, `readAssembledSource`, for the source of the list), and `push` about twelve. This is as on the base and in proportion to the list, whose value is a new array anyway, so I do not count it as growth with the form.

## What the check of the lifetimes covers

`scripts/check.mts` imports nothing. `judge(before, after, outcome, input)` gets every reading, every list of kept values and every original before and after one input, and what the engine reported. It computes the rest itself and returns one line for each difference.

| It checks | How |
| --- | --- |
| `arrivals`, `departures` | the lifetimes in only one of the two shots, each once, in the preorder of the layout after and before the input; what ended has the original it had before |
| `relocations` | exactly the lifetimes that go on at another address, with the former address |
| `reloads` | on a load, all lifetimes that go on, in order |
| `readingChanges` | exactly those of which a member other than the address differs, in order |
| `sourceChanges`, `inactiveChanges` | exactly those whose source, extras or kept values differ; the second in order |
| Identity | a field that stays at its address, or where the verb moves it, with the same type keeps its lifetime; equal values, lists and kept values keep their object |
| The layout itself | every reading is reached from the root once, parents and addresses agree, rows rise |
| Kept values | no entry at a field that shows, none below another entry, each below its owner |
| An input that changes nothing or is discarded | no reading and no layout differs |

It does **not** see: whether a value is right (the model does), whether a kept value should still be there (finding 3 passed it), the order of the entries in a list of kept values, the attribution of a source change, `touches`, `misfitNotices`, `reports`, and whether siblings stand in the order the schema gives, since it takes the layout from `childRefs`. The kept values and attributions were compared between spellings of one form (`vary.mts`) and orders of inputs (`paths.mts`).

It prints `restarted row` for a row that an input ends and a rule gives back in the same input. That is right by the contract and has to be read past: 23 forms of `gen-1.jsonl`, 9 of `genmix.jsonl`.

To run it, from the package folder of a copy, with the scripts where they are:

```
node --import tsx <scripts>/table.mts <forms.jsonl> <differences.jsonl>
node <scripts>/sum.mjs <differences.jsonl> <text of a difference> 5
node --import tsx <scripts>/cut.mts <differences.jsonl> <name of the form> <text of the difference>
```

The first plays the forms and counts the differences by kind, the second shows the smallest forms, the third cuts one down. The forms have the format of `answers.jsonl`, with the steps `reset`, `load` and `mergeAt` besides. `out/gen-1.jsonl` holds my 2,500 forms, `out/genmix.jsonl` those with an address of two kinds; `gen.mjs <first seed> <count> <file>` draws others. 2,500 forms take about 40 seconds.

## What I did not check

- `propertyOrder`: every form with it is refused by the name `options.propertyOrder`.
- Groups: most forms are refused by the name `virtualGroup`; I played none through the judge.
- A formula that gives an object or a list: refused by the name `derivedContainer`. The function in point 3 is the one the caller gives to an update.
- Validation state: I looked at errors set from outside, not at a validator that runs while a row ends.
- The stops cover the exported functions, not callbacks and compiled readers, and one input of each of the ten forms. I did not count the stops.
- Test groups, the lint and the type check: not run.
- Forms with a recursion and a condition only as they are in the recorded tables.

## Files

`scripts/check.mts` (the judge), `player.mts`, `gen.mjs` (the forms, by seed), `table.mts`, `reports.mts`, `vary.mts`, `tree.mts`, `whole.mts`, `rowdate.mts`, `paths.mts`, `discard.mts`, `leak.mts`, `cleared.mts`, `cost.mts`, `cut.mts`. Run them from the package folder of a copy: `node --import tsx <script> …`. `repair-1.patch` to `repair-3.patch` are my trial repairs; only the third is still open. The copies of the engine are deleted.
