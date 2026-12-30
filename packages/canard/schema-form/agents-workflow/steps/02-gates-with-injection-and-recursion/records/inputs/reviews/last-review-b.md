> 대상은 태그, 타입, 조각의 제어, 통째로 보이는 값과 보이는 설정을 다룬 커밋이며, 커밋마다 본 것은 본문에 있습니다. 지적 1은 `9ca860397`, 2는 `b1dc6e35e`, 3은 `78a6179f0`, 4는 `60bebd9e1`, 5는 `d131a564e`와 `4f4c8e0c5`, 7은 `17efc08ea`의 시험이 답했습니다. 6은 `9c5fa24c0`에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Last review of step 02, part b: commits that only their author has read

**Result.** Four wrong values, one of them by a decision made since, one field that has another kind in development than in production, two texts that are no longer true, and one change that no test I ran would miss. The wrong values and the different kinds went out as letters at once, and all of them are with the ones who repair them; I have not seen a repair.

Base is `b49987dcde`. "Run" means that I ran it there, "joint" that I ran it on `c0464bcb1b`, "read" that I read it in the code. `N` is `{ type: 'number' }`. The programs are in run/.

## Findings

### 1. A condition that throws takes away the whole open branch (run; a wrong value; c3f8caacd5, kept by 481f20f0b6)

`{ x: N, p: { type: ['object','null'], oneOf: [{ properties: { z: { ...N, default: 7 } }, allOf: [{ type: 'null', controls: { active: C } }] }] } }`, opened with `p: {}`:

| `C` | Form |
| --- | --- |
| `../x === 1`, `x` is 0 | `{ x: 0, p: { z: 7 } }` |
| `(../x).a.b === 1`, no `x`, so it throws | `{}`, and `p` has no field `z` |

A condition that throws is off (`DECISIONS.md`), so the type of its piece does not count (BLUEPRINT-053). The model has no answer for this form.

**Cause (read).** The branch asks that the condition is refused (`refuse` in `judgePiece.ts`). One that threw is neither true nor false, so neither side holds.

### 2. A literal keeps the fields of an object or a list away (run; a wrong value; da6ecee35a)

`{ g: N, p: { enum: [6], allOf: [{ type: 'object', properties: { a: { ...N, default: 1 } }, controls: { active: '/g === 1' } }] } }` with `{ g: 1 }`: the model has `p: { a: 1 }`, the engine no `p` and a number node without children.

The same without a type, without a condition, in a row, and for a list beside `enum: ['a']`. The order decides: with the `properties` first the engine is right. Before the commit the forms with `type: 'object'` failed with "Active declarations conflict". Decided since: the container picks the node in every order.

### 3. A merge into an object that a type hides loses its other keys (run, joint; a wrong value; older, the rule of da6ecee35a does not reach it)

`{ g: N, p: { allOf: [{ type: 'number', controls: { active: '/g === 1' } }] } }` with `{ g: 1, p: { q: 2 } }`, then merge `{ p: { r: 1 } }`, then `g` 0: the model has `p: { q: 2, r: 1 }`, the engine `p: { r: 1 }`. A merge of `{}` loses `q` as well. The same with `type: 'array'` in the piece, and with an `enum` on `p`.

**Cause (read).** `readKeptRecord` in `collectWholeMerge.ts` takes an object that the type in effect cannot read for none.

### 4. The kind of a field differs between development and production (run; 34fbb0f549)

```js
allOf: [
  { controls: { active: './on > 0' }, properties: { p: { allOf: [
    { const: 5, controls: { active: '/c === 1' } }, { const: 'a', controls: { active: '/c === 2' } }] } } },
  { controls: { active: './on === 1' }, properties: { p: N } },
  { controls: { active: './on === 2' }, properties: { p: { type: 'string' } } } ]
```

- `{ on: 2, c: 1, p: 'a' }`: a number node in development, a string node in production. The value is `'a'` in both.
- `{ on: 3, c: 2, p: 'a' }`, both modes: `jsonSchema.type` is `"number"` where only `const: 'a'` applies. It was `["string"]` before the commit.

**Cause (read).** `dropExcludedKinds` deletes the kinds of a declaration that two groups of one field share. The first group takes away what the second needs. In development it has also frozen the declaration, so the second deletes nothing.

A twelfth of all tables (310,156 lines of type, strategy, value and settings) is the same in both modes.

### 5. Texts that are no longer true (read)

- `SKILL.md` of the agent guide, line 94, says that two branches of an `anyOf` may share a tag, that `DISCRIMINATOR_MISMATCH` has the reasons `missing`, `kind` and `overlap`, and that an empty tag warns. Since 82f76d8d3a the shared tag is refused, `empty` is a fourth reason, and it is an error. `expressions.md` and `troubleshooting.md` are right. The joint has the same line.
- `DETAIL.md` of effectiveSchema says that a `watch` in a piece is refused and never comes to the merge. Since 9aaf0686b0 it is allowed, and it does come there. The joint has the same sentence.

### 6. A piece that takes the object away and declares a name in it (run, joint; a wrong value by the decision below; older than all reviewed commits)

`{ h: N, p: { allOf: [{ type: 'null', properties: { x: N }, controls: { active: '/h === 1' } }] } }` with `{ h: 1, p: { x: 2, q: 3 } }`, then `h` 0: the model has `p: { q: 3 }`, the engine `p: { x: 2, q: 3 }`. The same with `type: 'number'`, in a row, and with an `oneOf` that nothing chooses around the `properties`. The model gives `x` to the field of the piece, although it never shows, and it goes with the piece. The engine keeps what the user gave. Decided since: a name that an applying declaration gives a field goes with that declaration, whether the field can show or not, so the engine follows the model.

### 7. A change that nothing I ran would miss (run; d9e2ad79fc)

The question `readWhole(state, id, written)` in `exceedsDepth.ts` can be taken out: 7,712 forms of the related tables and the unit tests named below stay right. I looked for a form that needs it and found none: a text and a null at 510 to 512 levels, loaded, set, merged and appearing with a condition, behave the same with it and without. Either a test is missing or the question is not needed.

## The changes taken out, one at a time

| Change | Commit | Who notices |
| --- | --- | --- |
| Every container above is asked for a null | 0e01088cac | 150 forms of `closed-above` |
| A joined condition counts as passed while nothing is decided | 481f20f0b6 | 188 forms of `branch-children` |
| A value shown whole keeps no copy for its output | d9e2ad79fc | 99 forms of `whole-merges` and `whole-targets` |
| A replaced whole value wakes its readers | d9e2ad79fc | 346 forms in three tables |
| A whole value that an input brings is protected | d9e2ad79fc, a2e868e2ff | 480 forms of `whole-targets` |
| The empty field of a tag is a shape | 9976c7953e | 150 forms of `unstated-tags` |
| Tags are compared by content | cbe6b9c7a1 | no table I asked; two tests of `severalWays.test.ts` |
| The depth asks for a whole value | d9e2ad79fc | nobody (finding 7) |
| A declaration counts once | fd4cfcd33c | no table I asked, which hold values alone; its own test was not run without it |

Unit tests run with the changes to the tags and to the depth out: `recursiveLimits`, `importModel`, `severalWays`, `wholeValues`, `writesInsideValues`.

## Where two rules meet

- **Random forms against the model, on the joint state:** 836 with tags, open branches, pieces and references, and 996 with values shown whole, merges and conditions. 1,829 agree and three differ: finding 3 twice and finding 6 once. Forms with a literal beside an object were left out there, because finding 2 was known. The model did not answer 1,192 more, and the engine refused 34 by name. Finding 2 came from the first mixer on `273801a3dd`, and small forms show it on `b49987dcde`.
- **A branch that is barred and opens again** (481f20f0b6, c3f8caacd5): handlers, a handler in a piece, a watch, a formula and a nested object below it make the same calls, events and values as a twin that states the condition outright. So do rows that are changed, removed, added and cleared, and an input that is stopped and rolled back.
- **Controls of a piece** (f1fc0c5d56 to db5031c214): `watch`, `inject`, `derived`, `visible` and `readOnly` in a piece, a definition, a target, a `then` and under a condition do what they do on the field.
- **Tags that are shared, empty or null** (82f76d8d3a, a41017ce03, f1390b656b): 17 forms behave as `DETAIL.md` says. Two tags at 1, one in `oneOf` and one in `anyOf`, both open; that is as written, "of one keyword".
- **398b77c19e** (read): the code it removes has no other reader, and its tests expect the refusal of such a circle.

## Not checked

- 808c7b92ca, 5cbf528516, 6d3fb3247f, c0ccf385bf, fd4cfcd33c and 9979bedf5b: I read their code and found nothing, but wrote no forms for them. My judge of the shown settings ran over all tables on `273801a3dd`, which holds the first five, and found nothing against them.
- A partial reset: my programs did not reach one.
- `resetInteraction` and `fields` in a piece, which the engine refuses.
- The UI plugins, the reference implementation in the tests, and the speed that 481f20f0b6 promises.
