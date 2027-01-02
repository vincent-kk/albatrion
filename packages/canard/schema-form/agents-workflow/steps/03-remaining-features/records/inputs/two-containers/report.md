> 타입 없이 행과 이름을 함께 적은 필드의 자료입니다. 이 필드는 이제 열립니다. 폼과 모델의 답은 [경계 표](../../../../../../tools/model-scenes/boundary-answers/two-containers.jsonl)에 있습니다.

# A field that can have rows and names at once

Everything here was run on `4ac358f46`, before such a form was refused by name (`f64d3e671`).

**Cause.** One declaration gives a field rows (`items`) and another one gives it names (`properties`), or one gives both, and no `type` says which it is. Both kinds are inferred and both apply. The engine took the container written first as the node and laid out only its children. The model has the children of both: names while the value is an object or absent, rows while it is a list.

**What the author of a form saw.** The value was kept whole, but the names had no node: there was no input for `/k/e`, and a write to it was dropped without a report. When a condition took the names away, the model dropped their value and the engine kept it. The end of step 01 refused such a form with `UNKNOWN_JSON_SCHEMA` and asked for a type.

**No recursion, definition or condition is needed.** `k: {allOf: [{items: {type: 'number'}}, {properties: {e: {type: 'number'}}}]}` with `{k: {e: 1}}` is enough.

| Where the two declarations come from | Smallest form |
| --- | --- |
| Two pieces of one definition | `one definition`; without a definition `plain` and `names first` |
| Two definitions that meet at one place | `two definitions` |
| The field of a recursion: rows by `items`, names by the definition that comes back or by the piece itself | `the field of a recursion` |

`a condition brings the names` is the form for what a condition takes away. Beside these, the form `a recursion of three definitions` of the same table holds three definitions that bring each other back by names and by rows.

**How often.** 38 of 59 drawn recursions that differed from the model had this cause: 32 of the 2,873 forms with several kinds and 6 of a second set. The other 21 had a stated `type: 'object'` beside the rows. They were another defect and are repaired (`6e95553eb`).
