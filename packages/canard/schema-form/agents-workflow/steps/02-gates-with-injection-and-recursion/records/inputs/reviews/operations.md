> 대상은 `2708be631`입니다. 상황 1은 `a81cda93b`, `eba64a141`, `d07979846`, `a8ac3d9bc`와 `3e3b4948b`, 2는 `4d0d97055`, 3은 `760995e88`, 4는 `1b3d33d53`, 5는 `b25a5c83a`에서 고쳤습니다. 규칙은 [나타나는 목록](../repairs/appearing-lists.md)에 있습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Does every way to change a value leave the form as if it had been loaded with it? No, in five situations

Reviewed at `2708be631` (I began at `7e0b725d0` and applied the difference). All five situations are blocking, and all are in `97fd86523` and `9b9cdd7d0` too, so the four late repairs did not bring them. I did not test `b3dce63ad`.

1. **A list appears in the same input in which a handler gives it.** Held values are lost or old ones stay (six causes).
2. **A load alone loses a value.** A hidden list whose rows another piece declares with another type comes back without its fields.
3. **A new row that only a handler gives loses a name** in the output.
4. **A handler runs again** after a row moves, and overwrites what the user wrote.
5. **A handler reads a field that has left.**

Outside these, every cell of the matrix agrees with the model: 19,094 forms, 51 different, all 51 in situation 1. The order of handlers (1,195 forms) and tags in rows (1,069 forms) have no difference. Below, `settle/` is `src/core/engine/processes/calculate/processes/settle/`, line numbers are those of `2708be631`, and "vacant" is a row without a value.

## Findings

### 1. A list appears while a handler gives it

`c` is a list with the stated rows. The handler of `s` gives `/c`. "Hidden" means `active: '/on === 1'` at `c`. "Number" means that one piece of `allOf` gives `c` a number while `/on !== 1` and another the list while `/on === 1`.

| Cause | Smallest form | Model | Engine |
| --- | --- | --- | --- |
| 1 | Hidden, rows are lists of numbers. Open `{"c":[[1]]}`, merge `{"s":1,"on":1}`, given `[[7]]` | `[[1]]` | `[[7]]` |
| 1 | The same, held `[[1,2],[3]]`, given `[[7]]` | `[[1,2],[3]]` | `[[7,vacant],[vacant]]` |
| 2 | Number, rows `{a, h}`, `h` active `../a === 1`. Open `{"c":[{"a":1,"h":4}]}`, same merge, given the same value | `[{"a":1,"h":4}]` | one vacant row |
| 3 | Number, the same rows. Open `{"on":1,"c":[{"a":1,"h":4}]}`, `on` to 0, same merge, given `[{"h":9}]` | `[{"a":1,"h":9}]` | `[{"a":1,"h":4}]` |
| 4 | Number, rows `{a, b}`. Open `{"c":[{"a":1,"b":2,"k":3},{"a":4}]}`, same merge, a handler writes 6 to `/c/0/a` | `[{"a":6},vacant]` | `[{"a":6,"b":2,"k":3},vacant]` |
| 5 | Number, rows active `/k !== 1`. Open `{"on":0,"k":1,"c":[1]}`, `on` to 1, then given `[71]` | one vacant row | `[1]` |
| 6 | One piece alone declares the list, rows active `/k !== 1`. Open `{"on":0,"k":1,"c":[1]}`, merge `{"on":1,"s":1}`, given `[71]`, `k` to 0 | `[71]` | one vacant row |

Cause 1 also takes the values of a list inside a row, a list of lists in an object, rows inside a list and a tuple.

| Cause | Where | What is wrong | Trial |
| --- | --- | --- | --- |
| 1 | `utils/install/installValue/placeItem.ts:30`, read at `wave/utils/entry/joinProposal.ts:47` | Every waiting row is marked as replaced, also in a protected list | Mark it only if `work.severed` has the row |
| 2 | `wave/utils/install/installProposal/installField.ts:39` | Returns on an equal value after `protectValue` has listed the rows as cut | Go on if something was listed |
| 3 | `wave/utils/entry/settleSevered.ts:15` | Stops at a row that appears, although hidden fields inside were cut | Go into the hidden fields of the object |
| 4 | `wave/utils/install/proposal/stepInto.ts:85` | A write below a waiting row starts from the held value after the type turned | Count the row as empty |
| 5 | `wave/utils/entry/settleSevered.ts:18` | Puts the list's own value back at a row that is a field's | End it if `wasFieldName` |
| 6 | `utils/install/installValue/installArray.ts:42` | Rows left past `members` are never listed as cut | List them before `placeItem` |

Proof, on 9,438 neighbour forms (`appearing.answers.jsonl`):

| Trials | Forms that differ |
| --- | ---: |
| none | 1,177 |
| 1 | 261 |
| 1, 3 | 141 |
| 1, 2, 3 | 89 |
| 1 to 3, 5, 6 | 41 (measured with 4, which changes none of these forms) |

- **Do not copy trials 3 and 4.** Trial 4 repairs 20 forms of my matrix and breaks four of `boundary-answers.jsonl`. Trial 3 is too wide inside a cut object, as `INBOX/fix-appearing-lists/rule.md` shows. That document has one rule for all six.
- **The last 41.** In 35, a list that appears inside a row keeps its length but its own rows are cut. In 6, a handler writes one row alone over a held row with a default: the model gives `[[3,72]]`, the engine `[[71,72]]`.

### 2. A load alone loses a value

`c` is a list of `{p: string}` with `active: '/on !== 1'`. A piece of `allOf` gives `c` rows of type string while `/on === 1`. No handler.

- **Input:** load `{"on":1,"c":[{"p":"x"}]}`, set `on` to 0. Overwrite and merge do the same.
- **Model:** `[{"p":"x"}]`. **Engine:** `[{}]`.
- An object `{p: {q}}` whose `p` the piece makes a string loses `q` the same way. Without the piece, or without the condition at `c`, it is right.

**Cause, half proven.** `wave/utils/entry/divideLoaded.ts:31` keeps the row whole because the piece's type is selected there, although the list is hidden and shows no type. Asking for `isWhole` only where the address shows a field repairs the load and the input into an empty form. A list that was shown when the input came, and the object, still lose the value. The same question is therefore asked in another place, which I did not find.

### 3. A new row loses a name

Rows of `c` have a piece, while `/on === 1`, that declares `u` with `active: '../p === 1'`. Open `{"on":1,"c":[]}`; a handler gives `/c` the value `[{"u":5}]`.

- **Model:** `[{"u":5}]`. The row did not exist when the wave started, so `u` is a key. **Engine:** `[{}]`.
- With a piece without a condition, or a row that stood already, both give `[{}]`.

**Cause, only read.** `utils/install/wasFieldName.ts:13` asks the snapshot about a row the snapshot does not have. I have no trial.

### 4. A handler runs again after a row moves

`c` is a list of `{p: number}`; the handler of `p` writes 6 to `/out` when `p` is 7. A piece, while `/on === 1`, gives the first place a `p` with `derived: '/on + 6'`.

- **Input:** open `{"on":1,"c":[{"p":7}]}`, set `on` to 0, set `out` to 1, insert `{"p":3}` at 0.
- **Model:** `out` stays 1. **Engine:** `out` is 6. A removal before the row does the same.

**Cause, proven.** `wave/utils/observe/observeFormula.ts:39` calls `forgetObservation` when no formula applies. That also drops `injectKey`, the note of the handler of the same field. **Repair:** drop only `state.key` there. All 24 forms then agree, and 2,854 forms with a formula and a handler show no new difference.

### 5. A handler reads a field that has left

A piece, while `/on !== 1`, declares `v` as a string with `options.omitEmpty: false`. The handler of `s` returns `{"/out": "v" in rootValue ? 1 : 2}`.

- **Input:** open `{"v":""}`, set `on` to 1, set `s` to 1.
- **Expected:** `out` is 2, because the output has no `v`. **Engine:** the handler gets `"v":""` and `out` is 1.
- Any other text, an empty list or object, or a condition at `v` itself is right. The model cannot judge this, because its handlers read no root; the form's own output is the reference.

**Cause, proven.** `utils/cells/setLeaf.ts:18` compares what the old and the new value show by the setting that applies now. The piece that kept empty values has left with the field, so the change counts as quiet. **Repair:** a leaf that is no longer live is never quiet.

## Not blocking

- **Order of keys after a load.** `source` keeps the old order of keys where a new form has another. The values are equal. It appeared in the matrix and in one random form.
- **Order of keys without an event.** An output whose keys only change their order sends no `UpdateValue`. A merge that writes the rows around an object with an undeclared key does it.
- **Decimal names.** The adapter reads `/c/2` always as a position; `wave/DETAIL.md` makes it a key where `c` holds an object. With `c` holding `{"p":1}`, a handler that writes 0 to `/c/2` gives `{"p":1}` in the model and `{"2":0,"p":1}` in the engine. I counted these as no finding.
- **`ref` in a document.** `settle/DETAIL.md` still says that forms with conditions and recursion are refused as a whole.

## The matrix

Forms played for each cell; bold is the number that differ. Every difference is one of causes 1 to 4 of finding 1.

| State | numbers | rows | tuple | lists | object | rows with defaults |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| shown | 178 | 191 | 174 | 166 | 135 | 157 |
| condition at the container | 178 | 197 | 173 | **2** of 174 | 131 | 184 |
| undeclared (piece off) | 180 | 188 | 175 | **1** of 155 | 138 | 173 |
| hidden by a condition above | 189 | 203 | 168 | **2** of 167 | 140 | 174 |
| the object above undeclared | 175 | 193 | 176 | **1** of 170 | 138 | 166 |
| piece off, in an object | 179 | 192 | 168 | **1** of 172 | 138 | 166 |
| own condition, in an object | 181 | 189 | 162 | **4** of 168 | 132 | 160 |
| turned to a number | 181 | **4** of 176 | **1** of 166 | **2** of 172 | 138 | **1** of 161 |
| turned to a string | 177 | **5** of 182 | **1** of 164 | **2** of 177 | 136 | **1** of 166 |
| turned to an object | 182 | **6** of 184 | **2** of 171 | **1** of 178 | – | **1** of 171 |
| turned to a list of numbers | 178 | 177 | 171 | 170 | 133 | 168 |
| turned to a type read whole | 196 | 179 | 164 | 169 | 138 | 170 |
| two types without one in common | 179 | **3** of 177 | **2** of 174 | 170 | 133 | 169 |
| null in a nullable one | 179 | 183 | 172 | 167 | 132 | 187 |
| null, own condition | 175 | 181 | 165 | 168 | 140 | 166 |
| absent | 188 | 184 | 171 | 174 | 136 | 172 |
| tag: other branch reads whole | 172 | 182 | 177 | 166 | 142 | 174 |
| tag: other branch has a number | 177 | **4** of 194 | **1** of 168 | **1** of 167 | 133 | **1** of 166 |
| tag: other branch has none | 181 | 194 | 165 | **1** of 174 | 144 | 168 |

- **Ways that differ:** four, all "one input turns the state and lets a handler write": the whole (26 of 277), a leaf (15 of 278), an undeclared key of a row (5 of 50), a hidden field of a row (5 of 47).
- **Ways that agree:** the other 69. They are set, delete, merge, overwrite, load and reset of the leaf, the container, its parent and the root; every list method; two edits in a row; moves of the rows around; and handler writes while the state stays.
- After each way the state is turned on, off and on again, so that what is held shows. One of the ways to open a form edits the container before it hides.

## What I ran

| Set | Forms | Result |
| --- | ---: | --- |
| Matrix, against the model | 19,470 played, 19,094 counted | 51 differ |
| Reset of a part, against a new form | 8,532 | no difference left after I removed the ones my inputs explain |
| Neighbours of finding 1 | 9,396 served of 9,438 | 1,177 differ |
| Random, first set | 4,500 distinct, 4,433 answered, 3,722 served | findings 2, 3, 4, 5 |
| Random, second set, without the known causes | 2,300 distinct, 2,256 answered, 1,899 served | finding 3 only |
| Order of handlers, tags in rows, held values | 3,461 | 0, 0 and 30 differ |
| Verbs at the address of a hidden list | 4,410 | 3,332 ran and hold what a form built anew holds; 1,078 threw, see below |

- **Compared after every input:** each field and the output with the model; everything the engine keeps with the same made again; references that stay; value, children and path events. After a load or a reset: the whole form, with source, inactive values and error codes, with a new form.
- **The 376 matrix forms not counted** use `update` or a whole object at the container. The model takes neither, and my translation of them holds only for some states. They were still held against a form built anew.
- **The 30 held values:** 12 disappear with the trials of finding 1, 18 are decimal names.
- **The 1,078 that threw** are no finding: 1,050 meet the assertion of `runArrayVerb` at an address that shows another type, which the public entry refuses first. In 28, my harness drove the engine without its nodes, and a later public input failed. No public node sends these verbs.
- **Refused random forms:** mostly `derivedItemRoot` (904 in both sets), then `derivedContainer` and `virtualGroup`.
- **Trials together** (all but 4) on `boundary-answers.jsonl`: the same 5 forms differ as without them. I left out the forms that read a context, which my harness does not give. The last run did not include the repair of finding 4.

## What I did not check

- `options.propertyOrder` is refused until step 03, so no form has it. Groups open only without conditions; 321 answered forms of the first random set ask for one, and 36 of both sets were refused for it.
- Only a sixth of the matrix forms inside a row were asked, because the model needs much longer for them.
- Error reports were compared after loads and resets only. For other inputs I checked that no unexpected error is thrown, not that every expected one is.
- Differences from decimal names were sorted by a rule in a script, not read one by one.
- `update` with an object on rows with defaults, and a verb on a list without a value, have no answer of the model.
- I ran no test group, no type check and no lint.

## Files

In `INBOX/review-operations/`: `findings.answers.jsonl` has the small forms of findings 1 to 4 and their variants. `appearing`, `matrix-1`, `matrix-2`, `random`, `random-2` and `repairs` (`.answers.jsonl`) hold the rest. Some of these forms have the inputs `load`, `reset` and `alias`, which `compare.mts` does not know; `tools/reviewOperations.test.ts.txt` plays them. `trials.patch` has every trial behind the variable `TRIAL`, and `tools/` the generators. Random seeds: `17df84e9782d6584141344c73d734f50` and `8296bb573a84267515de4481c8a57ba7` (`PLAIN=1`).
