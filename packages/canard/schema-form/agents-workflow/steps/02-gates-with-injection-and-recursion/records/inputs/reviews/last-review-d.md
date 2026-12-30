> 대상은 `e85036ec4`입니다. 지적 1과 3은 `a4f910cef`, 2는 `8b0ff4d75`와 `2670097e6`, 6은 `315ee62c3`에서 고쳤습니다. 4의 거부와 거짓 경고는 `2670097e6`이 `prepare`의 계약에 적었고, 5는 같은 스키마의 모든 폼이 입력의 수를 함께 센다고 `14b5e3377`이 `effectiveSchema`의 계약에 적었습니다. 본문이 가리키는 편지와 스크립트는 옮기지 않았습니다.

# Last review of step 02, part d: the redesign after the second look

**Result.** e85036ec4 is not ready. A shared definition gives a wrong value, a wrong node type, a refusal of a valid form and another key order than the form written out. The build before the redesign (a4ee96d39) has none of these four. All went out by letter, each with its cause: letter-1.md, letter-2.md. The list of places for question 5 is letter-3.md.

"Run" means that I ran it in a bundle of the source, "read" that I only read the code. "Twin" is the same form with one equal definition for each reference. `N` is `{ type: 'number' }`. The programs are in probes/; `b.sh` makes the bundle from a copy in `tree/`.

## Findings by weight

### 1. Wrong value: the key of a piece stays behind (run)

`G = { allOf: [{ active: '/c === 1', type: 'null', properties: { x: N } }] }`, `p = { type: ['object','null'], properties: { y: N }, allOf: [{ oneOf: [{ anyOf: [{ active: '/c === 0', $ref: G }] }] }, { oneOf: [{ active: '/c === 1', $ref: G }] }] }`, loaded with `{ c: 1, p: { x: 2, q: 3, y: 1 } }`, then `c` 0. (`active` stands in `controls`.)

| Form | `p` |
| --- | --- |
| shared | `{ y: 1, x: 2, q: 3 }` |
| written out | `{ y: 1, q: 3 }` |

- Both orders of the ways, and `items` in the piece as well. Without `type` and `properties` on `p` the node is `null` instead of `object` or `array`.
- **Cause.** `admitWay` in `admitWays.ts` takes `chosen` of the way from `G` to its piece for every way to `G`, also for one outside every open alternative. A trial that lets such a way through made all 8 differing cases right (`wide.mjs`).
- The trial does not reach a null piece that lies two pieces deep. The repair needs that too.

### 2. Wrong node type, or a valid form is refused (run)

`T = { type: 'number' }`, `K = { properties: { k: N } }`, `p = { allOf: [{ active: '/a === 1', allOf: [T, { active: '/c === 1', K }] }, { active: '/b === 1', allOf: [T, { active: '/c === 2', K }] }, { enum: ['s','t'] }] }`, loaded with `{}`.

| Form | Node of `p` |
| --- | --- |
| shared | `number`; `object` with `T = { type: 'null' }` |
| written out, twin | `string` |

- With `K = { type: 'object', ... }` and no condition on the second `K`, the shared form is refused with `ALL_OF_TYPE_REDEFINITION`. The written one opens.
- **Cause.** `appliesWithin` (78a1a8969) asks `implies`, which never asks the ways of the known side one by one. With a trial that does, 0 of 4,704 forms differ; 92 did (`within3.mjs`).

### 3. Another order of the output keys (run)

Form B of letter 2: shared `{ y: 1, x: 3 }`, written out `{ x: 3, y: 1 }`, and the children in another order too. `givesChildren` reads the first `opens ?? chosen` of a declaration for all its ways. The earlier build treats both forms alike, but answers `{ y: 1, x: 3 }` for both.

### 4. Above 64 ways a consumer is told something wrong (run on the blueprint)

See question 4. It has no effect on a form that opens today.

### 5. A second form of one schema takes the kept object away (run)

See question 1. No event and no value is lost.

### 6. Older: a definition as a part of a field and in an open branch of it (run; also in a4ee96d39)

`B = { properties: { t: { const: 'v' } } }`, `p = { allOf: [{ anyOf: [B] }, B] }` with `B` shared is refused with `UNKNOWN_JSON_SCHEMA`; the twin opens as an object. The likely cause (read) is `visiting` in `inferAllowedTypes`, which takes the other part for a recursion. A written `type: 'object'` avoids it.

## The six questions

**1. Two forms of one schema.** The quiet form B beside a busy form A, compared with B beside a form of another schema:

| Question | Answer | Run |
| --- | --- | --- |
| Does B lose what it shows now? | No, neither schemas nor children | 2,860 steps |
| Does B hear an event, or show other content? | No | the same steps |
| Does B lose an object when a condition goes on and off? | **Yes** | 9 readings in 1,300 of these steps |

- Smallest case: B has passed 64 combinations of its conditions. It turns one on, somebody types two letters into A, B turns it off. The schema of the field is equal and a new object. With A on another schema it is the same object (`swap2.mjs`, `letters.mjs`).
- `effectiveSchema/DETAIL.md` promises the same object for "on and off". It allows a new one after more than two inputs, but does not say that inputs of other forms count. Either the text says so, or the count belongs to the form.
- With both limits set to 1, B also got new objects for settings that had not changed. I did not see that with the real limit.
- The key order of shown settings can follow the form that came first. The earlier build does the same.

**2. `createDeclarationBinder`.** No path found on which one list is filtered, sorted or extended alone. Both come from one list by `map` or by one loop, and only frozen contributions are copied (read). A build that checks length, address and negation at each pairing found no mismatch in 129,018 pairings, 21,535 of them joined conditions, over 537 forms with rows and recursion that opened (`pairs.mjs`).

**3. `inferHiddenStructure`.** Finding 1. The plain cases are right: 3,312 and 1,944 runs, which overlap in part, with a null piece by two or three ways in both orders, with fields or rows, below a condition and in rows, equal the form written out (`hidden.mjs`, `hidden2.mjs`). In 1,600 drawn runs 10 differed; with the trial for finding 1 two are left, `array` for `object`. I read `givesChildren` as their cause.

**4. `WAYS_LIMIT`.** A field that another declaration makes one input for good, whose shape comes by 65 ways and not by 64 (`votes2.mjs`):

| Written | 64 ways | 65 ways |
| --- | --- | --- |
| `controls.fields` names a child | `CHILDREN_TARGET_NOT_FOUND` | not told |
| a child without a type, or with an unknown one | accepted by the blueprint | **refused**, `UNKNOWN_JSON_SCHEMA` at the child |
| `readOnly` on the object | nothing | **false warning** `LOCK_ON_NON_TERMINAL_OBJECT` |
| `active` on a child | `TERMINAL_SUBTREE_KEY_IGNORED_FOR_FORM` | not told |

- Nothing tells the consumer that the limit was reached.
- `prepare/DETAIL.md` names the errors that are not told. It names neither the refusal nor the false warning.
- Every form with such a field that I tried is refused on opening at any number of ways, with "not served by the engine yet". So today only the message changes. It matters once these fields are served.

**5. One way or the open ways.** Letter 3 lists 17 places: 4 wrong (findings 1, 2, 3 and 6), 3 that read one way without a wrong form found, 10 that ask all or the open ways. `createGivingReader` is one of the 3.

**6. Three rules taken out**, each against 16 test files with 358 passing tests (`mut.mjs`):

| Rule | Tests that fall |
| --- | --- |
| `inferHiddenStructure` follows `orderGivers` | 1, `hiddenStructure` |
| `InputMemo` keeps what the two inputs before used | 2, both in `inputMemo`; none that opens a form |
| `appliesWithin` compares conditions by what they ask | 4, `alternativeTypes` |

All three are noticed. No test I ran covers findings 1, 2, 3 and 5.

## Not checked

- The full test groups, types, lint and render tests. The tests above ran only for question 6.
- Whether the trials break another test. They prove causes and are no finished repairs.
- The Lean model. My judge is the form written out, the twin and the earlier build.
- Points 12 to 16 of letter 3, only read: the routing of validator errors and absent rows are among them. The shown `$ref` was not compared.
- Costs and call counts of the commits. 8f2e2b786, 2d10224f9 and 30ddad32c I read and found nothing; I ran no form aimed at them. 7f31e5b4f is question 2.
- The commits between 5acd7ee3e2 and be9e7d6bf, and ea555519e, only by title.
- Four files of `.claude` and `.vscode` were missing in my copy, because the sandbox does not write them. Nothing here reads them.
