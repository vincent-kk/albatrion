> 이 단계가 여러 컨테이너를 받는 필드를 열 때 쓰는 자료입니다. 폼과 모델의 답은 [two-containers.answers.jsonl](two-containers.answers.jsonl)에 있습니다. 옮기지 않은 스크립트와 실행 기록은 본문에서 뺐습니다.

# A field that one declaration gives rows and another one names

Written 2026-12-30 by the author, for step 03. All of it was run on `4ac358f46` with changes of the compiler that alter no blueprint, except where it says read.

**Cause.** One declaration gives a field rows (`items`) and another one gives it names (`properties`), and no `type` says which it is. Both kinds are inferred, both declarations apply. The engine takes the container written first as the node and lays out only its children. The model has the children of both: names while the value is an object or absent, rows while it is a list.

**What the author of a form sees.** The value is kept whole, but the names have no node: there is no input for `/k/e`, and a write to it is dropped without a report. When a condition takes the names away, the model drops their value and the engine keeps it.

**No recursion, definition or condition is needed.** `k: {allOf: [{items: {type: 'number'}}, {properties: {e: {type: 'number'}}}]}` with `{k: {e: 1}}` is enough. The base `a75cf3c537` answers the same. The end of step 01 (`b3dce63ad`) refused such a form by name, `UNKNOWN_JSON_SCHEMA`, because it asked for a type. So step 02 opens a form that was refused before, with a wrong answer. `arrayProperties` does not catch it (read): `compileTemplates` refuses only where the field accepts no object, and an inferred kind accepts every value.

| Where the two declarations come from | Smallest form in `two-containers.answers.jsonl` |
| --- | --- |
| Two pieces of one definition | `one definition`; without a definition `plain` and `names first` |
| Two definitions that meet at one place | `two definitions` |
| The field of a recursion: rows by `items`, names by the definition that comes back or by the piece itself | `the field of a recursion` |

`a condition brings the names` is the form for what a condition takes away. Beside these, [recursion.answers.jsonl](recursion.answers.jsonl) holds a recursion of three definitions that bring each other back by names and by rows.

**How often.** 38 of 59 drawn recursions that differed from the model had this cause: 32 of 2,873 with several kinds and 6 with one reference. The other 21 have a stated `type: 'object'` beside the rows, below one condition around both. That is a defect of its own: the structure that comes first decides the node there, and not the stated type. Its form is `a stated type beside`.

**What was tried.** Three rules: refuse the first kind of field by name, let the stated type decide in the second, and let the value choose the node. They were right for the forms they were made for. With them the engine lost values that it keeps now, because these came another way than those forms ask: by a write into the field, by a handler, by the input that also turned the condition, or where the condition stood on the field itself. So the rules were taken out again.
