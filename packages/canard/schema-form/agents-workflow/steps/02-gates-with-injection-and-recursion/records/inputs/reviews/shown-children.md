> 대상은 `eba032a21`과 `d1954f353`입니다. 지적 1은 `1aa5b7351`, 2는 `06dd13b89`, 3은 `458222661`, 4와 5는 `b34cbc2a9`에서 고쳤습니다. 본문이 가리키는 스크립트와 폼은 옮기지 않았습니다.

# What a parent shows of a child: review of eba032a216 and d1954f3537

**One defect has to be repaired before d1954f3537 goes into the joint (finding 1). Four more findings follow. No error without a name occurred. The entries of `properties` were always the objects of the children, and every event of a list matched a change.**

"Run" means that I ran it on an archive copy of `d1954f3537`. "Read" means that I read it in the code. Commits 3 and 4 did not exist yet.

## Findings

### 1. A list keeps the old settings of its next row (run; blocks the joint)

Rows that are objects under one condition and lists under another:

```js
{ type: 'object', properties: { on: number, mode: number, p: { type: 'array' } }, allOf: [
  { controls: { active: './mode === 1' }, properties: { p: { items: { type: 'object', properties: {
    a: { type: 'number', title: 'i', allOf: [{ controls: { active: '/on === 1' }, title: 'one' }] } } } } } },
  { controls: { active: './mode === 2' }, properties: { p: { items: { type: 'array', items: number } } } } ] }
```

Open it with `{ mode: 1, on: 1 }` and set `/on` to 0. `items.properties.a.title` stays `one`, and the list sends no `UpdateJsonSchema`. The same form opened with `on: 0` shows `i`. The same happens when a tag chooses the kind of the rows. Where a closed piece writes a place of a tuple with the other kind, only that place stays old (`a12.mjs`).

**Cause.** `showAbsentContents.ts` keeps results by `absentRows ?? absentFields` and the own settings. Such a row has both facts. When only `absentFields` changes, it gets the earlier result.

**Repair.** Keep the result by both facts. In my copy I bypassed the memo where a site has both. The 13 differing readings of `a12.mjs` and `a13.mjs` then equalled a fresh form, and the events came. That bypass gives a new object at each call, so it is a proof of the cause and not the repair.

No form of the tables shows this defect.

### 2. A definition that comes back hides fields that every row has (run)

```js
items: { type: 'object', properties: { m: { type: 'object', properties: { a: number } } }, allOf: [
  { properties: { m: { properties: { b: number } } } },
  { controls: { active: '/on === 1' }, $ref: '#/$defs/D' } ] }
$defs: { D: { type: 'object', properties: { m: { $ref: '#/$defs/D' } } } }
```

With `on: 0` the list shows `m` with `b` only. A row that is there has `a` and `b`, and without the closed last piece the list shows both. Decision 2 keeps declarations without a condition.

The same cut inside of an open recursion:

| Row `D` | Shown inside of the row |
| --- | --- |
| `properties: { v, next: { $ref: D } }`, `allOf: [{ properties: { u } }]` | `next` has `u`, without `v` and `next` |
| `t: { items: { $ref: D } }`, a piece gives `t.items` a title | `t.items` is `{ title }`, without the `$ref` |
| `t: { prefixItems: [number, { $ref: D }] }`, a piece names the first place | `t` has one place, not two |
| Several open branches bring `t` | `t` has a type and no `items` |

DETAIL.md and the consumer document say that such a definition is shown as it is written, with its `$ref`.

**Cause (read).** The cut leaves the merged settings of the field as they are, and these hold `properties`, `items` and `prefixItems` of the declaration with the highest rank alone. That is the defect of section 1 of the design, one level deeper. The cut also counts pieces that are closed.

**In the tables:** fields are missing in 311 forms, `items` in 81, a place of a tuple in 4, and settings of a field in 4.

### 3. A handler reads other `properties` than the node shows (run; needs a decision)

`{ o: { $ref: D, properties: { q }, controls: { inject } } }`, where `D` has `x`: the handler gets `jsonSchema.properties` with `q`, and `node.jsonSchema.properties` has `x` and `q`. When a piece of the root that adds `more` opens, `rootJSONSchema.properties` holds `more` alone, while the root shows `on`, `p` and `more`. `items` in the context is right.

**Proposal.** Leave `properties` out of the three schemas of the context, as the content of the event does already, and say so in `inject.md`. The children are not settled in the middle of a wave, so their schemas cannot be given there.

### 4. A tuple place that reads itself by another address is taken for the outside (run)

`p: { prefixItems: [{ type: 'object', properties: { v: number }, allOf: [{ controls: { active: '/p/0/v === undefined' }, title: 'T' }] }] }`, with an empty list: the place shows `T`, and after `push({ v: 1 })` the row has no title. `../0/v` does the same. `./v` is left out, as decided. It is a piece that a value of the row itself chooses.

The same address in `items` of an empty list names the next row as well. Whether that counts as the row itself is open: `/p/0` is another row as soon as one is there.

### 5. A row whose own `active` does not hold shows no fields (run; needs a decision)

`items: { type: 'object', title: 'row', properties: { x: number }, controls: { active: './x === 6' } }` shows the title and `properties: {}`. The row that is there has `x`. The same holds where the `active` of the row throws or an outside condition closes it (16,285 entries of the tables; 525 entries of closed rows do show fields, and I did not look into why). By the letter of DETAIL.md no field is certain then. But the title is shown, and whoever reads `items` cannot learn that `x` exists. I propose to show the fields a row has if it is there.

### Smaller

- The change record still says that `properties` beside a reference lists "those, not the ones of the target" and "shows `q` now". Since d1954f3537 the node shows `x` and `q`. This belongs to commit 4.
- A field of the contradictory form `{ properties: { x }, allOf: [{ type: 'number' }] }` has no children and still shows `properties` as written (3 forms).

## What I ran

**The judge** (judge.mjs) is written from the brief, the design and DETAIL.md, and imports nothing of the engine. It collects the declarations of an address, asks their conditions itself on the value of the form, and merges them by rank. Each schema object of a form gets a title and an option of its own, so a reading tells who won and who took part.

**Tables**, load and every step, one process (totals):

| | |
| --- | --- |
| Forms of all tables | 65,525, all of them run |
| Refused by name when created | 1,933 |
| Mount refused by the budget | 74 |
| Forms read | 63,518 |
| Fields read; own settings equal to my judge | 2,911,535; 2,910,653 |
| Objects whose entries are the children, same object and order | 853,450, no difference |
| Places of a tuple compared with their row | 67,483, no difference |
| Entries for rows and fields that are not there | 1,199,240 |
| Of these equal to my merge | 1,069,925 |
| Changes of the settings of a list, each with its event | 44,686 |
| Events without a change, two reads with two objects, errors without a name | 0 |

**Not reached or not judged:**

- 2,007 forms that the engine refuses, by the two rows above.
- 118,116 entries at a definition that comes back. I only checked that no field of the definition is lost there (finding 2).
- 10,411 entries where an open branch stands beside a piece that the row chooses, and 559 with contradictory kinds.
- 1,449 times a condition read the row that is not there by another address (finding 4). The judge counted these as outside, as the engine does.
- 882 readings of existing fields differ from my judge. The names I kept, at most 12 for each kind and part, all belong to `unstated-tags`, `mixed-alternatives`, `alternative-types` and `closed-tag-pieces`. They concern open branches and tags. I did not settle who is right. In `open-alternatives/886` the list agrees with the row, so my order was wrong. A tag behind a reference was a mistake of the judge. I corrected it and repeated only the origins `mixed-alternatives` and `open-alternatives`.

**Parents read rarely:** two of 24 parts of the tables (5,460 forms) and 700 random forms, where on about two of three steps only two of seven fields were read. No old entry appeared at the full readings between them.

**Random forms** (fuzz.mjs): lists in rows of lists, tuples with a rest, references with settings beside them, and conditions on another row, the list, its length and the context, some of which throw. The last run had 900 forms on the engine with the bypass of finding 1 and no difference. The runs before found finding 1.

**By hand:** a handler of a list reads the `items` that match its own settings of that wave (180 calls). A row that turns itself sends no event of the list. A child sends no event of its parents. Objects handed out earlier do not change.

## Not checked

Mounts and renders of `FieldProxy`, the plugins, the cost of writes, virtual groups and `options.terminal`, which the engine refuses, and the test groups. `if` in the tables was judged with Ajv of the installed dependencies.

The programs expect the bundle `engine.mjs` of `entry.ts` beside them, and `run2.mjs` holds the absolute path of my removed copy.
