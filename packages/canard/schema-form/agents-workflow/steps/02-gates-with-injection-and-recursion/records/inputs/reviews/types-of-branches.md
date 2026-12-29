> 대상은 `376534279..6a7fad5dd`입니다. 지적 1은 `481f20f0b`, 2는 `0858aa7ff`, 3은 `15ff49a77`에서 고쳤습니다. `batch` 안의 주소에 관한 물음은 답을 정하지 않았습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Review of 1.0.0/step-02-model-fit, 3765342799 to 6a7fad5dd

Read-only, on an archive copy of 6a7fad5dd; "before" is an archive copy of 3765342799. Product code was not changed.

## Findings

### 1. Opening a form doubles in time with each further choice in an open branch (c3f8caacd). Repair before the joint

`listAdmissions` lists every way in which the conditions let a branch take the container, and no two ways hold together. Independent choices are therefore multiplied. The names of the branch are declared once for each way.

Smallest shape: `p: {type: [object, null], anyOf: [{type: object, properties: {x}}, {properties: {z}, allOf: n pieces}]}`, where piece `i` is `{active: /f(2i) === 1, allOf: [{type: null, active: /f(2i+1) === 1}]}`. With n such pieces there are 2^n ways. The second shape has n `allOf` pieces, each `anyOf: [{allOf: [null under one flag]}, {allOf: [null under another flag]}]`.

| n | two conditions, before | two conditions, 6a7fad5dd | two chosen in a group, before | two chosen in a group, 6a7fad5dd |
|---|---|---|---|---|
| 8 | 3 ms | 96 ms | 3 ms | 97 ms |
| 10 | 3 ms | 418 ms | 6 ms | 133 ms |
| 12 | 4 ms | 1,283 ms | 12 ms | 1,082 ms |
| 14 | 11 ms | 4,558 ms | 67 ms | 5,587 ms |
| 16 | 4 ms | 25,005 ms | 9 ms | not run |

One run each, on a loaded machine, so only the growth counts. A piece with one condition does not grow (3 ms at 16), and an input does not get slower with n. Command: `node --import tsx <this folder>/grow.mts` from the package directory of each copy.

Cause, read in the code: `crossWays` in `judgeBoth` and `judgeEither`, and `judgeUnchosen`, which gives one way for each condition. The branch only needs one answer, whether it takes the container now. One condition that holds that answer would keep the declaration single.

### 2. A standing type conflict is told again when the type of the node changes (6d7b96f20)

`properties {a, b, c: number}`, `allOf`: `s` is boolean while a is 1, number while b is 1, a text while c is 1. Load `{a: 1, b: 1, c: 1}` tells `/s`. Setting a to 0 leaves number and text in conflict, and `/s` is told again. With number in place of boolean it is told once.

Cause, read in the code: the first declaration decides the node type. When it leaves, the lifetime ends, `endLifetime` drops the reading, and `collectOutcome` finds no `previous`. The same happens with `setValue` of the object and with a reset.

`collect/DETAIL.md` says that the field decides and that a change of the pieces that bring the conflict is no new conflict. DECISIONS.md line 82 names only another piece "of the same type", so the coordinator should confirm that a new node type is the same field.

### 3. A standing conflict is told again when a row crosses the end of a tuple (6d7b96f20)

`r: {prefixItems: [R], items: R}` with R `{s: number, b: number, allOf: [{active: ./b === 1, properties: {s: string}}]}`. Load `[{b: 0}, {b: 1}]` tells `/r/1/s`; `remove(0)` tells `/r/0/s`. The same with `insert(0, …)`, with two places of `prefixItems`, and with one `$ref` for all of them. In a plain list the commit is right: nothing is told. DECISIONS.md says that a row that is moved is not told again. The cause is the one of finding 2, a new lifetime at the new place.

Findings 2 and 3 existed before the commit; it repaired the plain list and the change between pieces of one type.

### Question, not a finding

In a `batch` the address of a conflict is the one at the time of its write. `batch(push(row in conflict), insert(1, …), push(…))` on a list of three tells `/r/3/s` and `/r/5/s`, while the first row stands at `/r/4` when the batch ends. I found no rule for this, and I did not check what 3765342799 does.

## What agrees

- **Values.** 4,109 random forms with 30,155 readings, answered by the Lean model: 3,939 agree, none differs, 170 are refused as `union`. 2,190 aim at c3f8caacd: open branches in a field, a row, a tuple, an object in a row and a recursion, with the type stated in place, by one or two references, by a piece, or by a piece under one or two conditions, also a condition on a name of the branch. 1,919 aim at 0e01088ca: a null under one to three levels whose pieces come and go, by reference, in rows and in recursions, with defaults and formulas below.
- **Conflicts.** `conflict.mts 7 700` drew 700 random forms, of which 25 were refused; the other 675 were judged by a count of my own from DECISIONS.md. No conflict that arose was missed in a single input. Every single input that differed told too much, and falls under finding 2 or 3. Of the batches I read samples only: those I read are findings 2 and 3, the question above, or a conflict of a row that the same batch removed.
- 2f5fdd15c and 6a7fad5dd: only the list of files read.

## Not checked

Handlers together with a barred branch, renders, plugins, the consumer texts of the change record, lists beside a barred branch beyond the 170 refusals, and the author's own tests, which I did not run again.

## Files

`random.answers.jsonl` holds the forms with the answers of the model; `branch.mjs`, `closed.mjs` and `conflict.mts` draw them, `small.mts` holds findings 2 and 3, `grow.mts` finding 1.
