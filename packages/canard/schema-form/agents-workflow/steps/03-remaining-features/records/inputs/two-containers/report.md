> 03이 여러 컨테이너를 받는 필드를 열 때 쓰는 자료입니다. 폼과 모델의 답은 [two-containers.answers.jsonl](two-containers.answers.jsonl)에 있습니다. 옮기지 않은 스크립트와 실행 기록은 본문에서 뺐습니다.

# The 59 drawn recursions that still differ from the model are one cause: a field of two containers

Written 2026-12-30 by the author, for step 03. All of it was run on `4ac358f46` with changes of the compiler that alter no blueprint, except where it says read.

**Cause.** One declaration gives a field rows (`items`) and another one gives it names (`properties`), and no `type` says which it is. Both kinds are inferred, both declarations apply. The engine takes the container written first as the node and lays out only its children. The model has the children of both: names while the value is an object or absent, rows while it is a list.

**What the author of a form sees.** The value is kept whole, but the names have no node: there is no input for `/k/e`, and a write to it is dropped without a report. When a condition takes the names away, the model drops their value and the engine keeps it.

**No recursion, definition or condition is needed.** `k: {allOf: [{items: {type: 'number'}}, {properties: {e: {type: 'number'}}}]}` with `{k: {e: 1}}` is enough. The base `a75cf3c537` answers the same. The end of step 01 (`b3dce63ad`) refused such a form by name, `UNKNOWN_JSON_SCHEMA`, because it asked for a type. So step 02 opens a form that was refused before, with a wrong answer. `arrayProperties` does not catch it (read): `compileTemplates` refuses only where the field accepts no object, and an inferred kind accepts every value.

| Where the two declarations come from | Forms | Smallest form in `two-containers.answers.jsonl` |
| --- | ---: | --- |
| Two pieces of one definition | 50 of `kinds` | `one definition`; without a definition `plain` and `names first` |
| Two definitions that meet at one place (`kinds 2392`, `kinds 2445`) | 2 of `kinds` | `two definitions` |
| The field of a recursion: rows by `items`, names by the definition that comes back or by the piece itself | 7 of `rec1` | `the field of a recursion` |

`a condition brings the names` is the form for what a condition takes away.

**Proof that it is the only cause.** Each of the 59 original forms was asked again with one change: a declaration that gives rows without a type gives `type: 'object'` instead. All 52 and all 7 are the same as the model then. Shrinking 11 of them, the 2 and the 7 among these, ends in this shape each time. So the 2 and the 7 are no defects of step 02's own.

**To decide.** Until step 03 gives such a field its node, step 02 can leave it as it is or refuse it by name. Nothing was changed.
