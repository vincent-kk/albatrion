> 대상은 앞의 검토(last-review-b)를 고친 커밋입니다. 결함 A는 `d2e32fb31`, B는 `523d2bfc9`와 `7acbdb843`, C는 `a7be47e2d`에서 고쳤습니다. D와 F는 `aa90927b8`, E는 `da4e03a8d`에서 고쳤고, 초기화가 새로 연 폼과 다른 남은 경우는 `daa04b540`에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# Review of the repairs to the last review, part b

**Result.** The repairs of findings 1, 2, 3 and 4 hold: I found no form that they leave wrong. The repair of finding 6 was not there at 09:50. My forms found three more defects, all older than the repairs: a node picked by a type in an open branch, a value lost at a partial reset, and a `$ref` that names the wrong definition. The first two are with their owners, the third is new here.

"Run" means that I ran it, "read" that I read it in the code. The programs are in run/. The last state I ran is the merge of `41c7b39bd4` and `9b67209e7a`, made as a tree without a commit; the two branches merge without a conflict. `N` is `{ type: 'number' }`.

## The repairs

| Finding | Commit | What I ran | Result |
| --- | --- | --- | --- |
| 1, a condition that throws | `9ca8603973` | my forms; 64 forms with a handler in the barred branch, on a field, a row, a piece and a recursion that appears | right; no handler runs before the condition is decided, as before the repair |
| 2, a literal beside a container | `b1dc6e35e7` | my forms; the mixer with literals beside containers | right |
| 3, a merge into a hidden object | `78a6179f0c` | my forms; the mixer of values shown whole | right |
| 4, another kind in development | `60bebd9e19` | my forms; a 24th of all tables in both modes, twice (157,961 and 189,318 lines) | the same in both modes |
| 6, a piece that takes the object away | not there | my forms | still wrong on `9b67209e7a` |

- **`41c7b39bd4`** (a crash without a code, not from my list): 28 of my 40 forms of it threw without a code before, none does now.
- **Mixers against the model**, with literals beside containers, on the state with the repairs of 2 and 3 and after `41c7b39bd4`: 6,911 forms agree and four differ, all by defect A below. The engine refused 144 by name and the model did not answer 3,392.
- **Tables:** 6,812 forms of the tables on literals, implied kinds, hidden merges and open branches agree and 628 are refused by name; after `41c7b39bd4`, 8,119 and 348 of a second choice.

## New defects

### A. A type in an open branch picks the node over the properties of that branch (run; a wrong value; also on `b49987dcde`)

`{ g: N, p: { anyOf: [{ properties: { x: { ...N, default: 9 } }, allOf: [{ type: 'null', controls: { active: '/g === 1' } }] }] } }` with `p: { x: 1 }`: the model has a field `x`, the engine a null node without children. Sent at once; the coordinator gave it to the worker of step-02-model-fit. `41c7b39bd4` repairs the neighbouring form, where the branch states its type, and not this one. Forms: `nested.ask.mjs`, `nested2.ask.mjs`.

### B. A partial reset under a hiding type loses a value (run; also on `b49987dcde`)

An object has a child that a condition on a sibling brings (`./kind === 1`, a tag, or `if`). A type hides the object, the object is reset alone, and the type goes: the child is empty or takes its default, where a reset of the root and a fresh form keep the loaded value. Sent at once; `ctx_9b76bbc04997` takes it. Forms: `reset.mjs`. The mixer `reset.mix.mjs` compares a reset with a fresh form; it is meant for the head that follows.

### C. A field beside a `$ref` shows the settings of one definition and the `$ref` of another (run; also on `b49987dcde`)

`{ $ref: '#/$defs/L', items: { $ref: '#/$defs/A' } }`, where `L` has `items: { $ref: '#/$defs/B' }`: the row has the title and the default of `A`, and its `$ref` is `#/$defs/B`. The same for `properties` of an object, for a tuple place, with something beside either reference, and through a reference to a reference: 12 of 24 forms, with the names exchanged as well. It is right where a piece brings the second definition.

The value is right; only the `$ref` is not. The contract of prepare names this as the failure to prevent (a row that shows the settings of `B` and says `$ref` `A`), so I hold it for a defect. `$ref` is left out of the order of settings in `applyReferenceSettingHints.ts` (read). `oneOf`, `anyOf`, `if`, `then` and `else` come from the target there too, but that was decided in `30b5193674` and is tested. Forms: `ref2.mjs`, `keys.mjs`.

## What was not checked before

- **The five commits on shown settings** (808c7b92ca, 5cbf528516, 6d3fb3247f, c0ccf385bf, fd4cfcd33c): random definitions that each state all settings with one mark. In more than 6,000 forms every node shows one mark, no clause stands more often than there are ways to it, and the next row a list shows is, key by key, the row a push gives. Defect C came from these forms. 6d3fb3247f was partly taken back by `30b5193674`.
- **A partial reset:** about 16,000 random forms; defect B is the only difference.
- **The UI plugins:** there are four with tests of implied kinds, not three. All 15 tests pass on the joint `70ee47dac3` and on the state with the repairs.

## Finding 7, the question in `exceedsDepth`

It stays, and has a test now (`17efc08eaa`). A handler that opens a closed field at level 512 and gives it a text or a list needs it: the field below shows for one step before the value arrives. Without the question the whole input is refused, and two of the four new cases fail. A write of the caller never needs it, because the snapshot already holds the value.

## Finding 5, the texts

- `d131a564e2`: the two texts, and a heading of its own for the discriminator rules.
- `4f4c8e0c5c`: four more entries of the agent guide that the rules of the night had left behind. The names that are refused had no entry; the guide said that only the validator reads a branch type outside the type of its field, which is a reported conflict; it said that a null branch without a condition only serves the validator; and the table of containers knew a value shown whole only for a `Date`.
- The other texts on a watch in a piece, values shown whole and what a parent shows of a child agree with the engine.
- No changeset names the refusal of a reference to a definition called `%2A`, `%2E`, `%2E%2E` or `%40` (`a46357c299`). I left that open.

## Not checked

- The repair of finding 6, and the repairs of A and B.
- The commits `a188450db4`, `88eb0a2787` and `9b67209e7a`: they are in the state I ran, but I did not read them.
- Whether the tests of the repairs fail without them. For my own test I checked it.
- The full test groups. On my branch I ran the changed test file, the snippet test and the type check; the lint ran on the changed test file only.
- The four changed guide pages with an agent that does not know them, which `DOCUMENTATION.md` asks before a pull request.

## Added at 10:35: defect C, and the commits on kinds

- **C is repaired** in `a7be47e2d9`: all 24 forms of `ref2.mjs` are right, and the chains of `ref3.mjs` show what they showed. In 1,477 forms of six tables on references only the `$ref` of a field changes, in 51 forms, all of the kind a field beside a `$ref` that names another definition. In 6,648 random forms the `$ref` is always the one that belongs to the title; before, 50 of one run of 2,722 were not.
- **The twins and the rule do not disagree.** They decided what a chain of references shows, its last `$ref`; the rule decides which chain. Both hold.
- **The changeset** names the refused definition names (`409343d346`).
- **Defect A** is repaired by `d2e32fb31b`: my 22 forms agree with the model, and 2,513 forms of three mixer runs do too, without a difference.
- **The commits on kinds:** the letter of 10:25 has the two findings and the question. `nodes.mjs` compares the node of every field of all tables; how to run it stands at its head.
- Still to come: the repairs of 6 and of B, and `reset.mix.mjs` on them.

## Added at 11:05: the two commits on resets, 523d2bfc9e and 7acbdb843d

Run on `7acbdb843d` as `ENGINE=./engine.7acb.mjs node <file>` in run/. Defect B is repaired: all 11 forms of `reset.mjs` are right, 5 were before. `reset.mix.mjs` with six new seeds: 19,485 forms, no difference. `reset3.mix.mjs` is new: conditions in the part that read the loaded data, lists and rows that only a piece brings, both orders of writing, tags without a type, writes beside the part. It compares the part with a fresh form, and what stands beside it with the same form without the reset. 9,083 resets of a part and 2,721 of a form agree. What differs is D, E, F and forms where a neighbour cleared by an edit takes its default in the fresh form, which is no defect.

### D. A reset loses the values of rows that only a piece describes (older; also a reset of the whole form)

`{ p: { type: 'array' }, allOf: [{ controls: { active: '/h !== 1' }, properties: { p: { items: { properties: { kind: N }, allOf: [{ controls: { active: './kind === 1' }, properties: { b1: N } }] } } } }] }` with `p: [{ kind: 1, b1: 1 }]`: opened it is right, after a reset without any edit it is `[{ kind: 1 }]`, or the default of `b1`. 37 of the forms of `late.mjs`, 44 before the two commits; also on `b49987dcde`. Cause: `listOpenRow` asks the selection from before the load (`readSelection`), because `pickInitialTwin` puts it back only later, so the list does not hold the row and `./kind` reads nothing. Tried in a copy: `revealScope` holds the row where `pickInitialTwin` finds no field and the parent is a list, and `holdLoaded` keeps only its object half. Then `late.mjs`, `row.mjs` and `reset.mjs` are right. The last form but one of `row.mjs` prints WRONG on every state; the line below it shows that a fresh form gives the same.

### E. A reset of a part loses a value beside it (new with 7acbdb843d)

`{ g: N, allOf: [{ active '/g !== 5', p: N }, { active '/g === 1', u: N }] }`, opened with `g: 1, p: 7, u: 1`; `g = 0`; `u: 2` merged into the form; `p` reset alone; `g = 1`: `u` is gone, without the reset it is 1. 12 of 27 forms of `beside.mjs`, none on `523d2bfc9e`. Cause: `holdLoaded` puts the whole container into `work.loaded`, so `divideLoaded` clears the hidden field of every name in its record. Only the name of the part may be divided. Leaving the line out is not enough: in `goes.mjs` a part that leaves by its own reset then loses its default `null`.

### F. Object, list and null pieces at one address (new with 9a15a92ba5, not with these two commits)

`exotic.mjs`: a row `{}` comes back as nothing after a reset and the end of the null piece. Right on `cf2a0fcb72` and `b49987dcde`. It lies beside finding 6.

The trial for D is run/rows.trial.patch; it is not committed and leaves E and F as they are. With and without it the 23 reset test files give the same: 145 pass, the same 28 fail (23 of them name a control that the engine does not serve yet). The workload group and the rest of the tests were not run.

Does a partial reset ask anything else than a load? Read: it starts by the same path now. One difference remains, `holdLoaded` for the container around the part, and that is E. The question that D shows is asked by every reset of a mounted form, whole or part: the selection from before the load.
