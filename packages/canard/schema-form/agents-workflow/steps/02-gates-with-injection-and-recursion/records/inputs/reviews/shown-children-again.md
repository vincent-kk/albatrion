> 대상은 `fbdad9bcb`까지의 같은 브랜치입니다. 지적 1은 `8e6c05086`, 2는 `cf2a0fcb7`, 3은 `6f3d40628`과 `d5b1dd136`, 4는 `61b0a81e1`, 5는 `81b4d88a3`, 7은 `ae4550eb8`에서 고쳤습니다. 6은 `a06f02c2b`가 답했습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# What a parent shows of a child: second review, fbdad9bcb1

**Result.** All 82,760 forms of the tables are judged; none was left out for time. 80,039 opened, the other 2,721 are refused by name. All settings of 3,560,049 nodes agree with my judge except 20, and these are finding 1. Of 1,252,231 places without a row or field, 146 in 6 forms show what no row has: that is finding 7, new in this run. Its cause is one condition in `createRowReader.ts`.

Findings 1 and 2 are wrong values and older than this branch; ctx_1c8633357a75 repairs both. I have not seen that repair. Findings 3, 4 and 7 are wrong settings, 5 needs a decision, 6 is small.

"Run" means that I ran it on an archive copy of `fbdad9bcb1`. "Read" means that I read it in the code. The programs are in second/.

## Findings

### 1. A piece inside the tag of a closed branch changes the tag (run; a value defect, older than this branch)

`oneOf: [{ kind: { enum: [1, 2], allOf: [PIECE] } }, { kind: { const: 3 } }]`, where PIECE has the condition `/g === 1`, which holds:

| PIECE | Start | Engine | Model |
| --- | --- | --- | --- |
| `default: 2` | no kind | `kind` is 2, so the branch chooses itself | no kind |
| `derived: '/out'` | kind 3, `out` becomes 2 | `kind` is 2 | 3 |
| `type: 'string'` | kind 3 | `"3"` | 3 |
| `inject` | kind 3 | the handler is called | not asked |
| `title` | kind 3 | the title of the closed branch | |
| `const: 2` | kind 3 | `enum: []` | |

Seven of twelve readings differ from the model. `DETAIL.md` of prepare says that the copy of a tag gives no handler, formula, default or setting. Without a condition the piece gives nothing, which is right. `273f13f23` has the defect too.

### 2. A path does not read into a value that a field shows whole (run; a value defect)

`p: { allOf: [{ controls: { active: '/on === 1' }, type: 'number' }] }` with `{ on: 0, p: { k: 1 } }`: the condition `./p/k === 1` does not hold in the engine and holds in the model. `(./p).k === 1` holds in both. A list (`./p/0`) and a deeper path do the same. `expressions.md` says that the path needs no field.

### 3. A handler does not see all children in a recursion (run)

```js
N: { type: ['object', 'null'], properties: { v, next: { $ref: N } },
     allOf: [{ controls: { active: './v === 1' }, properties: { next: { properties: { w } } } }] }
```

With `top: { v: 1, next: { v: 1, next: { v: 1, next: null } } }` the node shows `v` and `next` in `top.next.next`. A handler reads only `w` there, also when everything has settled.

**Cause (confirmed by a run).** `copyShownSchema.ts` takes a field for one without fields when `site.edge.authored.node.childEntries` is empty. The leading declaration of such a field has none, but the field has children. When I also asked for the children that are there, no field was missing in the forms I ran.

**What stays after that:** for a `next` that is null, the handler reads the `properties` as the piece wrote them, and the node shows none.

How often: 233 of 750 readings of `recursive-groups`, 193 of 10,404 readings of one part in forty of all tables. In 51 more only the order of keywords differs. The order of the fields was always that of the node.

### 4. Beside a closed tuple piece, the next row is looked for at the wrong place (run; new with b34cbc2a9d)

`p: { items: { ..., allOf: [{ controls: { active: '/p/0/k === undefined' }, title: 'T' }] }, allOf: [{ controls: { active: '/m === 1' }, prefixItems: [A, B] }] }` with `m: 0` and an empty list: `items` shows `T`, and after `push({ k: 1 })` the row has no title. `../0/k` does the same, and so does `/p/1/k` with one row.

**Cause (read).** `createRowReader.ts` takes the length of the compiled tuple, closed places included, as the first place of a repeated row. DETAIL.md says the length of the list.

### 5. A tuple sends its event for a row that is there (run; needs a decision)

`t: { prefixItems: [{ properties: { v } }] }` with one row, where an outside condition changes the title of `v`: the list sends `UpdateJsonSchema`, and its label and its error part are mounted again. An object in its place sends nothing. What changed is the text for a missing row, which nobody sees while the row is there. By section 5 of the design only the places without a row belong to the settings of the list.

### 6. Where the eight answers show (run; small)

Settings that return are the same object only up to eight answers for one template. All lists of a template share the eight.

- One list, nine states of a condition: each state that returns gives an equal but new object.
- Five rows with a list each, every list with another answer, and **one** condition that turns and returns: all five get new objects. With four lists they keep theirs. The commit message promises the same object for a condition that turns and comes back.

I found no wrong content and no event without a change, with up to 16 lists. A write that is read but changes no answer keeps every object. DETAIL.md of reflect says without a limit that returning settings give the same object.

### 7. A row that is not there shows a piece whose condition asks the row (run; found by the tables)

```js
D: { type: 'number', title: 'D', default: 3, controls: { active: '../a === 1' } }
items: { type: 'object', properties: { a, b }, allOf: [
  { controls: { active: './b === 1' }, properties: { p: { $ref: D } } },
  { properties: { p: { type: 'number', title: 'own', default: 4, allOf: [{ $ref: D }] } } } ] }
```

With an empty list, `items.properties.p` shows title `D` and default 3. After `push({})` the row shows `own` and has the value 4, as in the model. With the two pieces in the other order, or with `D` written out in the first, `items` shows `own` and 4.

**Cause (confirmed by a run).** Both uses of `D` share one bound condition. `readGuard` in `createRowReader.ts` reads `bound.input.isOfField`, which is that of the use bound first: there the condition is the `active` of the field, so it counts as true for the piece as well. The coordinate has an `isOfField` of its own. With `gate.isOfField` in its place all 1,256 forms of `shared-conditions` and `shared-roles` agree, and two parts in 24 of all tables show nothing new.

In the tables: `shared-conditions` 117, 162, 661, 676, 1152 and `shared-roles/joint/1128/tuple/oneOf/3/3`. The archives of `b34cbc2a9d` and `213cfd79f4` show it too.

## Settled: the 882 readings

The engine is right in all but the 20 of finding 1. My judge lacked two rules. The tag of a closed branch still counts as a shape of its address, and an open branch whose types exclude an object gives it no fields. With them the five origins agree. The model confirms it apart from my judge: a field without a value at load holds the default that applies. In 5,440 of 5,446 such fields that is the default shown. The other six read a number default as a text or as nothing, because of their types.

## The form that did not open

A field with `items`, `properties` or `prefixItems` and without a type of its own, whose number or text stands in a piece or a target, did not open once a condition was near: `Missing behavior for number/branch`. I found it with rows of two kinds. It is repaired in `34fbb0f549`. On `192752149e` none of my forms fails: 102 variants, and 4,000 random fields, 280 of which failed before. The 2,800 values of 700 of them equal the model.

## What I ran

- **All tables**, one process, 06:32 to 06:48. The machine was still at 100 % when the wait ended. 437,636 readings, 395,673 lists. Beside findings 1 and 7 the run named two more kinds, and in both my judge is wrong:
  - `bare-reference`, 652 places in 103 forms: a definition that comes back through `$ref: '#'` is shown as written, and my judge expected the target in it. In the 500 forms of that table all 2,085 such places hold exactly what the declaration writes.
  - `open-alternatives/886`, 1 place: which of two `items` wins when the branch of a target and a branch beside the `$ref` have the same number. The model gives the default of the branch beside the `$ref`, as the engine does.
- **What the tables do not reach:** no table shows the form that did not open. A path into a value shown whole (finding 2) occurs in none. The next place beside a closed tuple piece (finding 4) was asked once and made no difference.

- **Rows of two kinds:** 6,000 random forms with three seeds, 2,211 of which opened. All 106,232 nodes and 87,083 places without a row agree, with my judge following the engine in findings 2 and 4. Only the form that did not open appeared, in 2 forms.
- **Random forms of the first review:** 250, no difference. 2,212 addresses in them named the next row.
- **Mounts** (mounts.txt): when the outside turns the settings of a child, its object and the object above it neither render nor mount. When they render later for another reason, their label and error part stay mounted. The input of the parent holds the schema of its last render until then.
- **Finding 1 of the first review:** its 13 readings are right now.

## Not checked

- 11,108 places with an open branch beside a piece that the row chooses, and the contents at 11,472 readings of a field whose declarations name conflicting types: my judge has no rule for them.
- The 2,721 forms that are refused by name.
- The repair of findings 1 and 2, and every commit after `fbdad9bcb1` except the repair of the form that did not open.
- UI plugins, the cost of a write, and the test groups of the package.
