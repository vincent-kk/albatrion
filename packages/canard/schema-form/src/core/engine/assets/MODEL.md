# Calculation model of the settlement engine

This document defines what the settlement engine computes from a public write to the commit and the delivery that follows it. Read it before deciding whether a new feature or a changed behavior fits the engine and which guarantee it costs. The executable form of this model is the reference interpreter in `__tests__/step-reference/`; tests are cited by their file name in that directory. A difference between this document, the reference and the engine is a defect.

Examples use the schema notation of this package: `controls: { active, visible, readOnly, disabled, derived, watch, injectTo, inactiveValue, unsetOnInactive, resetInteraction, fields }`, `options: { virtual, omitEmpty, omitTrailingEmpty, propertyOrder, terminal, trim }`, `default`, `type`, `allOf` fragments with `if`/`then` or `controls.active`. Paths in a field's expression are relative to the field (`../a` is a sibling); paths in a fragment's condition are relative to the host (`./a`); an expression is resolved from the place where it is written: a field's own expression from the field, and an expression of a fragment or of a `fields` entry from the declaring host or owner, for every control alike (`derived`, `unsetOnInactive` and `resetInteraction` included) and also when the control is evaluated separately for each field it applies to; a relative read stops climbing at the root and resolves its remaining steps there; `@` is the form context.

<!-- MODEL:principle -->
## Principle

The engine is a reactive program: one pure derivation and one pure reaction step, alternated by one operation until no reaction writes.

```
σ                                  -- the whole state at a public boundary (see Objects)
x  = Solve(S, M, P)                -- derivation: the solved state of sources S, memory M, previous solution P
r  : (x_seen, x) → [write]         -- a reaction: its effect is a returned, ordered list of writes
Settle : (σ, w) → σ'               -- install w, alternate Solve and reactions until no reaction writes, commit
Edge : (pub(σ_first), pub(σ_last)) → delivery     -- after the commit only
pub(σ)                             -- the readings σ publishes at its public boundary (see The delivery)

write(σ, w)          = Edge(pub(σ), pub(Settle(σ, w)))
batch(σ, [w₁ … wₙ])  = Edge(pub(σ), pub(fold Settle σ [w₁ … wₙ]))
```

A state-type effect is a function of the working state; `Solve` computes all of them. A change-type effect responds to the difference between two successive solved states; it is a reaction. `Solve` completes every state-type effect before a default or a handler observes the solution. An effective reaction write is input to the next `Solve`. A derived field compares its dependency key with the preceding solution inside `Solve`, so its recomputation is derivation, not reaction.

| Schema keyword | Kind |
| --- | --- |
| `active`, `if`/`then`/`else`, `oneOf`/`anyOf` selection, discriminator tags | derivation: a condition |
| `type`, item kinds, the reading of a union | derivation |
| output: composition, `omitEmpty` (on by default, for empty strings and empty containers), `omitTrailingEmpty` | derivation |
| `options.virtual` | derivation: a source-less node, absent to conditions, formulas, watches and handlers; its node holds the tuple of its members |
| `derived` (with `watch`) | held derivation: recomputed when stale, otherwise it holds its source |
| `default` | reaction to a field appearing |
| `injectTo` | reaction to the rule's attachment or to a change of its input (the published reading at the field's address) |
| `inactiveValue`, `unsetOnInactive`, departure resolvers | Commit rule for a field becoming conditionally inactive within a live or conditionally retained ownership tree, using the setting selected for it at the last commit (its own, else the nearest departing ancestor's). Descendants consumed by a committed terminal boundary leave with the branch representation. |
| `resetInteraction` | commit predicate on the Edited and Touched flags; writes no value |
| `visible`, `readOnly`, `disabled`, the schema's `readOnly` | derivation: derived flags outside the value, computed from the published output and combined across selected declarations (`visible` by and, the two locks by or); read by the renderer, never by `Solve`'s output; they change neither liveness nor output |
| `fields` | syntax of declarations: an owner's controls for named direct children; each entry binds at the owner's rank, so it precedes the child's own declaration |
| `options.terminal` | Strategy is derived at each admitted address from selected statements under Selection and facets. A terminal array membership verb writes its whole value and preserves the aligned load snapshot. |
| `options.propertyOrder` | output option of the projection: the key order of an object's published output; values compare without key order, so no reading depends on it |
| `options.trim` | outside the model: when an input finishes, the input layer issues the trimmed string as an ordinary write |
| `presentation` | The mount supplies a pure verdict per declaration from its own authored schema, fixed for the mount. The renderer chooses the input. |

What cannot be written as a derivation or a reaction, the engine does not take.

The code keeps the same roles, and each role imports in one direction only: `write → settle → { solve, react, commit }`. `solve` and `react` do not import each other, and `commit` imports neither.

| Directory | Role | What it may change |
| --- | --- | --- |
| `settle/` | the operation: applies writes, alternates the loop, counts budgets, rolls back | the sources `S`; the only place that applies caller writes, reaction writes and the derived results `solve` returns |
| `settle/solve/` | derivation: conditions, types, union reading, `derived`, output | the solved readings it memoizes; each candidate reads the source admitted by its identity and the operation's writes |
| `settle/react/` | reactions: the next default, one `injectTo` layer | nothing; it returns writes in merge order |
| `settle/commit/` | commit rules, storing `M` and `x₀` | `M`, `x₀` and the sources the commit rules name |
| `write/` | entry, batches, delivery, validation request, `onChange` | nothing in `σ`; the only exit for outside effects |

<!-- MODEL:objects -->
## Objects

**Paths** are token sequences; ancestry is token prefix.

**Values** range over JSON. JSON values compare structurally, ignoring object key order. A plain object has prototype `Object.prototype` or `null`. Absence `⊥` differs from `null` and from an empty container. An own key whose value is `undefined` is absent in a branch object: a load or whole write does not keep it, and a merge removes it.

**Declaration order** is one total order over declarations, fixed before any evaluation. The root's rank is the empty vector. Each step down appends a pair:

```
[0,i]  property i in enumeration order, or fixed tuple position i
[0,0]  homogeneous items
[1,i]  allOf entry i
[2,0]  then        [2,1]  else
[3,i]  oneOf entry i
[4,i]  anyOf entry i
```

Vectors compare lexicographically, a prefix first; equal vectors compare by schema collection preorder. Virtual children follow the real properties at the same keyword rank, in their authored order. A reference overlay keeps its holder's rank and follows the holder before its keyword fragments. A control that an owner declares for a child (`active`, `default`, `derived`, `inactiveValue`, `unsetOnInactive`, `resetInteraction`) binds at the owner's rank, and one that a virtual group declares for its member binds at the group's rank. The controls of a fragment (an entry of `allOf`, `oneOf` or `anyOf`, or a `then` or `else`) other than its own `active` apply to every child the fragment declares, named properties, tuple positions (`prefixItems`, a legacy array-valued `items`), `additionalItems` and `items` alike, and to no child it does not declare; for example `list: { allOf: [{ controls: { active: '../on', resetInteraction: '../clear' }, items: { type: 'string' } }] }` binds `resetInteraction` to every item of `list`, one pushed later included, while `../on` holds. A handler is attached by a field declaration. Where this document says "the later" or "the first", it means this order; the place where a control is written gives no second precedence. Selection and facets decides which selected declaration supplies each setting and how types combine (`typeIntersection.test.ts`, `defaultPlacement.test.ts`).

**Templates.** A reference resolves within its authored document resource, and its relative reads rebind at each referring occurrence. A recursive reference compiles as a back edge. Descendants materialize on demand, from supplied input or from a selected declaration. The fixed tuple prefix includes a legacy array-valued `items`, with `additionalItems` as its tail. Each declaration's `items` (or its `additionalItems` after its own legacy array-valued `items`) declares every position beyond that declaration's own prefix, whatever prefix another declaration of the array has, and its schema and its controls reach exactly those positions: in `list: { prefixItems: [{ type: 'string' }], allOf: [{ controls: { derived: '../seed' }, items: { type: 'string', minLength: 3 } }] }` the fragment has no prefix of its own, so position 0 takes both `derived` and `minLength: 3` (`itemsDeclaredPositions.test.ts`).

**Field instances and sources.** Each live occurrence has one lifetime identity and one source in `S`, a value or `⊥`. Within its owning lifetime its address follows property binding or aligned array membership. Normalize each declaration's types before selecting the row: remove nullable decoration, classify multiple remaining types as union, integer as number and any other single type as itself. A null-only declaration has kind null. Refining the accepted types of a declared union changes its reading. A surviving occurrence of the same node type keeps its identity, source and memory. A different node type at that occurrence in the selected commit checkpoint is the departure without retention of the whole old instance and the entry of a fresh instance. A candidate for the committed lifetime reads its working source; an entering candidate first takes the operation's supplied portion and otherwise reads a kept portion of the same node type or a never-held portion if present, else `⊥`. Its own writes subsequently determine its working source. A field appears when its identity becomes live relative to the operation’s appearance baseline, ordinarily the preceding solution. A committed absence ends its lifetime. A slot's own stored source is one tagged thing: absence, a scalar, an object or an array. **Every install that sets, creates or clears a slot's own source (a whole write, a merge, the container a child write or an injection creates, an array verb, a default fill, a departure's replacement or clearing) replaces that one thing and leaves no envelope of another kind.** A compatible fill keeps the parts it does not fill, and a departure that retains its source keeps that source. A kept source belongs to the node type of the instance that held it. When an instance of another node type is admitted there in the selected commit checkpoint, that source and its subtree are discarded without departure resolvers. Readmission takes over a kept source only at the same node type. A supplied portion at a never-held address belongs to its first admitted field. A replacement receives no original data during an ordinary operation. A list edit or a shift within one tuple template supplies only the inserted value. A shifted item that changes node type starts with the entering declaration’s default or calculated value if one applies. The record lives exactly as long as its instance. Intermediate solutions cannot retire the committed tree. Object presence and opaque keys belong to the object source. Installed extent and raw extras belong to the array source. Children have independent slots, and previously inactive children keep their sources. Position memory can retain these slots without giving the parent an array source. Within one surviving node type, strategy belongs to the solution. Descendants of a terminal payload belong to that payload as data.

**Array membership edits.** A whole array write aligns item slots by index. In a list, insertion and removal move the surviving instances with their sources and memory; nothing is swapped. `push` inserts at the end and `pop` removes and returns the last value. In a tuple the same edits shift values in array order through every position, while the templates stay at their authored positions: the fixed prefix, then the declared tail template if there is one. A value moving within one template follows the list rule. A value entering a position with another template starts a fresh instance there with the moved source. Without a tail template, the positions beyond the prefix are ordered raw extras with no field nodes, and an extra that enters a declared position starts a fresh instance. An item slot and the slots of nested arrays that keep their node type follow the shift through lists, tuple templates and raw extras (`tuplePlaces.test.ts`, `engine-readings/tupleTemplateMoves.test.ts`). An item slot ends on removal or truncation, when a live array is cleared, set to `null`, written with a non-array value or omitted by a whole write at a live ancestor, when departure clears or replaces the array’s source, or when a field of another node type is admitted at the array’s slot or an ancestor slot in the selected commit checkpoint. An inactive array with a kept source retains its item slots through hiding, omission by a whole write at an ancestor and reactivation. A held write resolves its instance's current path within its mount. A write held by a retired instance gives a detached-write warning and writes nothing.

**The whole state** `σ` at a public boundary is this list:

1. the authored schema, options, effective form defaults (the automatic-write default included), pure providers, the mount’s pure per-declaration terminal verdicts and ordered resolver registrations;
2. the form context, which may contain pure functions in plain acyclic data;
3. the immutable load data and the alignment of array item slots with their originals;
4. the instance tree: mount-local identities with node type, aligned positions, the next identity, source presence, object extras, array extent and ordered raw extras, and conditionally inactive sources with their owner, node type and the strategy they last committed;
5. the memory `M`: comparison keys `K`, default marks, Edited and Touched, and the previous decision of each attached `resetInteraction` predicate per lifetime;
6. the last successful commit `x₀`: liveness, node types, accepted types, strategies, values, outputs, attachments, and the departure settings selected for each instance then live, including whether it had one;
7. the diagnostic readings of the last complete sweep, when the first `Solve` failed.

`S₀` and `M₀` are the incoming store and memory. No decision of a condition is part of `σ`, and no exception record is; the departure settings of `x₀` are the settings the last commit selected, not a remembered decision of the gate that removes the field. The operation also holds working memory that expires at its boundary: the previous solution `P`, the injection baseline `x_seen`, the set `L` of instances live in any completed solution of this operation, load protection, write provenance, per-declaration reaction counts and pending reports. Between calls, an operation is a function of `σ` and its input, and a change of the form context is an operation.

The key membership or ordered extent of a terminal payload is part of its source in `S`, including when stored in split slots. `P` provides working readings inside an operation. For a continuously live field, compare its working strategy with `x₀`. On readmission of the same node type with a kept source, compare with the strategy stored with that source. The readmitted field receives a new lifetime under Field instances and sources. A never-held portion supplies input without a previous strategy. A template is terminal by declaration in every view (live, kept, or never held) if a declaration stating terminal is selected whenever its field is live and no declaration that can be selected states branch, so each supplied portion is stored whole at its address without descendant addresses (`active` on the field decides liveness). A field outside the live set casts no vote. A node that remains bound outside the live set publishes its kept local value, including the composed value of a retained branch. The kept source is listed as stored, whole at its own address under terminal strategy and through its retained leaf entries otherwise.

**Purity.** Declarations, resolvers, predicates and interpretation terminate and depend only on their supplied inputs. A declaration returns normally or throws.

<!-- MODEL:derivation -->
## Derivation

### Selection and facets

A target declaration is eligible when its enclosing conditions and applicability prerequisites all hold, judged per target. Any eligible structural declaration within its parent's admitted shape admits the field; a field is live when it is admitted and its parent is live. At a branch, the source’s accepted reading and the selected declarations determine child admission. At a terminal, no descendant field exists and its declarations are not evaluated, at a named property, array position or root alike. A child source belongs to the container lifetime. When both the node type and the strategy change at the commit, only the node-type rule applies. A rejected container source admits the same children as an absent source. A branch admits children from an absent source, a plain object or an array of the selected kind. An accepted scalar, `null` or non-plain object admits no children. An object property named `'0'` and the array position 0 are distinct children even where their paths print alike (`mixedContainerChildren.test.ts`). Only selected contributions supply facets. A plain disjunction contributes shapes without selecting by validation; a sole eligible shape can supply its facets. Explicit conditions and discriminator tags select their own contributions. An `if` uses the supplied predicate on the host's view; without a predicate neither branch contributes.

For each single-valued control or output option, the default included, the last selected declaration in declaration order that contains the key applies, also when its value is `undefined`; a declaration without the key contributes nothing. A winning `undefined` supplies no default, formula, departure replacement or unset, and for an output option it restores the ordinary behavior (`presentControlSettings.test.ts`). Attached handlers accumulate. Kind evidence comes from an explicit `type`, a primitive or null `const`, an `enum` of one primitive kind with optional `null` or of `null` alone, structural keywords `properties`, `items`, or `prefixItems` below the root, or a union of typed, ungated alternatives. Construction refuses an address whose declarations supply no kind evidence with `UNKNOWN_JSON_SCHEMA`. The first selected declaration that supplies a kind in declaration order supplies the node type and layout row; when none supplies a kind, the row uses the address's **authored kinds**, supplied by its declarations independently of the stored value. Differing authored kinds combine in one union row. The accepted types start with the types of that first declaration. Later selected declarations narrow the list only by intersecting their declared `type` (`integer` is a subset of `number`). The keywords `enum`, `const`, `properties`, `items` and `prefixItems` never narrow the list. `nullable: true` adds `null` to that declaration's types. A later selected `type` intersects it away when it excludes `null`. Later selected declarations also contribute settings and children. The declaration that empties the intersection reports the conflict, the published accepted types fall back to the static type, and the first declaration still supplies the node type and row. Acceptance at `p` is judged against `types(p)`, the selected kinds determined above. In the same merged selection, a boolean terminal option states its strategy, true for terminal and false for branch. Where the option is not a boolean, a true declaration-local mount verdict states terminal and all other declarations abstain. For a live object, array, or union whose deciding row has its own container routes, some selected terminal statement and no selected branch statement make the field terminal. All other vote combinations on those rows yield a branch. A scalar or a union whose deciding row has no container routes is terminal, and a virtual group is a branch. The deciding union row takes its own container routes from the first typed declaration or its type fold. This reduction applies to strategy independently of per-key last-wins in the effective schema.

For the callback schema, the last selected declaration containing a key outside the conjunctions below supplies that key, with `type` and `nullable` encoded from the selected kinds above. Without selected facets the field presents only its structural type hint. Selected constraints conjoin: numeric `minimum`, `exclusiveMinimum`, `minLength`, `minItems` and `minProperties` take the greatest bound, `maximum`, `exclusiveMaximum`, `maxLength`, `maxItems` and `maxProperties` take the least, `multipleOf` takes the least common multiple, `enum` and `const` intersect by deep equality, `required` unites in order, `readOnly` ORs, and distinct `pattern` values accumulate in order, keeping the first on the schema and appending the rest as `allOf` clauses. Authored `allOf` clauses accumulate, and a legacy boolean `exclusiveMinimum` or `exclusiveMaximum` keeps its paired bound in a separate clause. A `const` conflict removes `const` and gives `enum: []`, and crossed bounds remain in the callback schema as merged.

`visible`, `readOnly` and `disabled` are outside selection, liveness, node type and lifetime. A field whose `visible` is false stays live under the same rules.

### Output

```
raw(p)  = the admitted source of the candidate instance at p, or the result of its deciding derived rule
read(p) = raw(p)                               if raw(p) is a member of types(p)
        = the sole distinct successful conversion if exactly one exists
        = ⊥                                    otherwise
out(p)  = read(p) composed as below, or ⊥ when p is not live
```

`node.source` publishes the source a field holds regardless of selected kinds: the whole stored payload under terminal strategy, or the field's own stored address under branch strategy, which holds a scalar, object presence and undeclared keys, or the installed array. It is absent when the field holds no source.

Misfit is on exactly when the field is live, a stored source is present at its path and its selected type does not accept that source. An installed value or container gives presence, and acceptance uses the source the field holds regardless of which container Solve reads. A successful conversion counts as acceptance. Array-item handling follows the [empty-item rule in Output](#output).

| Selected kind | Membership of a source |
| --- | --- |
| `string`, `boolean` | The corresponding JavaScript `typeof`. |
| `number`, `integer` | A finite JavaScript number, including fractions. |
| `array` | A JavaScript array. |
| `object` | A non-null JavaScript object other than an array. |
| `null` | The JavaScript value `null`. |

The fixed scalar conversion table applies the number conversion to both `number` and `integer`. A narrowing leaves the stored source intact. A rejected container source reads as an absent source at that field. A live branch composes its live children's outputs and omits absent object properties. An empty composed object or list reads `{}` or `[]`. An accepted `null` or non-plain object reads as itself. A terminal publishes its accepted whole reading with ordinary field-level omission. A branch admitting no children because read(p) is an accepted scalar, null or non-plain object has that local value. By default `omitEmpty` omits empty strings and empty containers from the parent's output; a field's own effective `omitEmpty: false` keeps its empty value, and the root keeps its empty container. `omitTrailingEmpty` removes a suffix of `null` and empty entries. A surviving templated array position whose child output is absent publishes the placeholder of its kind: `null` for a leaf (an omitted empty string included), `{}` for an object and `[]` for an array; where no item candidate is selected, the first authored candidate's kind decides. Untemplated tuple extras contribute their ordered raw values. A branch array is assembled from every position of its extent, so a position without an own key reads as an own `undefined`. A terminal payload is kept as copied. An explicitly supplied empty object keeps its source presence even when its output equals that of an absent source. `outputProjection.test.ts` and `inactiveItemPlaceholders.test.ts` check these outputs:

On a same-type close, compose recursively from the children admitted in the host's working branch Solve, including in the revival Solve for a kept branch source. Carry each child's accepted local reading, including an empty string, before output omission. A nested terminal contributes its accepted whole reading. Preserve opaque extras and omit object properties without a reading. Fill every unread position in the branch's held array extent with its branch placeholder, preserving indices and extent without trimming the terminal payload. An effective whole replacement for the closing boundary supplies its own payload as written. Evaluate acceptance and whole-field omission on that source.

A placeholder in ordinary branch output supplies no value to an entering instance. Any `null` source at an array index whose selected item kinds exclude `null`, `object` and `array` is an empty item, regardless of which operation installed it: its local reading is absent, misfit is off and it can take its selected default on appearance. A `null` placeholder in a terminal payload instead supplies an accepted, protected `null` when the item admits `null` on reopening.

```
properties: { text: { type: 'string' } },        load { text: '' }  →  out = {}
the same with text options: { omitEmpty: false }, load { text: '' }  →  out = { text: '' }
properties: { arr: { items: { type: 'string' } } }, load { arr: [''] }  →  out = { arr: [null] }
load { kind: 'object', v: [{ x: 5 }] }; write kind ← 'array'; write kind ← 'neither'      →  out(v) = [{}]
the array candidate authored first, load { kind: 'array', v: [[7]] }; write kind ← 'neither'  →  out(v) = [[]]
```

### The read rule

A condition occurrence selecting the type of `p` and reading exactly `p` reads `p`'s own admitted source while `p` is live, before acceptance and output masking. The exact type-selecting read is `⊥` while `p` is inactive. All other condition, `derived`, `watch` and handler reads use `out(p)` at their read address in the form's published output. The exact read belongs to the occurrence evaluated for `p`'s own type; the same condition evaluated for another target reads `out(p)`, so one fragment can narrow `p` while its other targets stay inactive. An omitted path and a virtual group's address read `⊥`. `typingGateReads.test.ts` checks this reading:

```
properties: { p: { type: ['string', 'number'] }, toggle: { type: 'boolean' },
              receipt: { controls: { active: 'typeof ../p === "number"' } } },
allOf: [{ controls: { active: 'typeof ./p === "string" && ./toggle === true' },
          properties: { p: { type: 'number' } } }]
load { p: '2', toggle: 'true', receipt: 'visible' }
  the fragment selects p's type and reads p:  raw(p) = '2', a string  → types(p) = ['number']
  out(p) = 2, the source stays '2';  receipt reads out(p) = 2, a number → receipt is live
```

### Virtual groups

A declared `options.virtual` group is a source-less node outside the published tree, so its path reads `⊥` in a condition, a `derived` expression, a `watch` and a handler, and that read depends on no member: a handler declared on the group receives `undefined` when it is attached and does not fire when a member changes or the group is written. The group's node holds the tuple of its live member values in authored order, with `undefined` for an inactive or absent member: the value a caller reads from the node, the value of an input bound to it, and the shape of a write addressed to it; the tuple depends on every member and its admission. A write to the group is the ordered writes to its members, each judged like any write; it takes an array exactly as long as the member list, or `undefined` to clear the members, and any other value refuses the whole write with `INVALID_VIRTUAL_NODE_VALUES`. `virtualGroups.test.ts` checks the two readings:

```
properties: { left, right: { derived: '../seed' }, seed,
              formula: { derived: '../pair === undefined ? "absent" : "present"', watch: ['../pair/1'] } }
options: { virtual: { pair: { fields: ['left', 'right'], controls: { injectTo: receive } } } }
load { left: 'left', seed: 'derived' }  →  formula = 'absent';  receive is called once, with undefined
write formula ← 'manual';  write seed ← 'next'  →  formula stays 'manual';  receive is not called again
```

A group's `default` and `derived` are declarations for its members, since the group has no value of its own. Its `default` is a tuple as long as its member list whose element `i` is a `default` declaration for member `i`; its `derived` is one expression, resolved from the group's address like the group's `active`, whose result is such a tuple and whose failure is reported at the group's address, and element `i` is the derived value of member `i`, with the staleness rule applied per member. Each element is a declaration at the group's rank, selected with the member's other declarations, so it follows the member's own declaration and the fragments inside the member and precedes the fragments of the member's owner; for each member and key exactly one declaration decides, and an `undefined` element is a declaration that contains the key. The group's `active` is the enclosing condition of these declarations: while it does not hold they are not eligible and the member's other declarations decide; it neither attaches nor detaches the members. A `default` of another length is an invalid control shape at analysis, and a `derived` result that is not an array of that length fails like a throwing expression. `virtualMemberDeclarations.test.ts` checks this order:

```
properties: { on: { type: 'boolean' }, a: { default: 'own' }, b: { default: 'own' }, c: { default: 'own' } },
allOf: [{ properties: { c: { default: 'fragment' } } }],
options: { virtual: { group: { fields: ['a', 'b', 'c'],
                               controls: { active: '../on === true', default: ['group', undefined, 'group'] } } } }
load { on: true }   →  { on: true, a: 'group', c: 'fragment' }   -- b's winning undefined supplies no default
load { on: false }  →  { on: false, a: 'own', b: 'own', c: 'fragment' }
```

### `derived`

A derived field `p` has the declaration `d`, the static dependency list `Dep`, the function `f`, and `c = out|Dep`. `Dep` includes the de-duplicated paths of every array-valued `watch` on all authored declarations of the target, inactive ones included; a string `watch` contributes none.

```
K(p)      = (d, c) as of the previous solved state;   held(p) = the source of p
stale(p)  ⇔  (d, c) ≠ K(p)  ∨  p appeared  ∨  an ancestor of p was invalidated by a whole write since the previous Solve
value(p)  =  f(c)      if stale(p) and f(c) ≠ ⊥     (under the input mode and the load filter)
          =  held(p)   otherwise
```

At the end of a successful `Solve`, each live derived field whose expression returned normally stores its value and `K`. A rejected formula result remains held as its raw result and advances `K`. A throwing expression keeps both the incoming held value and the incoming key, an absent key included, and is evaluated again only when the staleness rule next applies; a whole write of an ancestor that it has consumed gives no retry of its own (`derivedFailureStaleness.test.ts`). An inactive field forgets its key. A formula deliberately held by the automatic-write mode or the load filter advances its key when no evaluation threw. Successive evaluations inside one `Solve` use its incoming memory, invalidations, mode and load protection; keys change only at its end. A manual value persists until the field is stale. A derived object's value gives the base values of its descendants; a descendant's own rule then decides its own path. A gate that attaches another derived declaration changes `d`, so attachment makes the field stale.

### Order of evaluation and loops

Declaration `b` reads `a` when `a` can affect anything `b` reads: output, presence, type or selection. Reads include enclosing projection masks, later positions that affect trimming, the placeholder kind of an unselected array position, occurrence-relative paths and authored watches; reading an object's published output reads every descendant; a derived field reads the derived fields above it and the gates composing it. An exact type-selecting read depends on admission, candidate identity and the supplier of the field's own source. A selection that changes an occurrence's node type affects its identity, raw reading, presence and descendants; each of these dependencies enters the relation. During a load, selectors of a default and of the kinds that protect an initial source are inputs of the formula at that path. Components of this relation are solved in a compatible order, each completed before a reader starts; a single declaration without a self-edge is evaluated once.

A component with more than one member, or a self-edge, is a loop, and a loop is run, not reasoned about. It starts with direct gates undecided and suppressed, overlay gates contributing nothing, and derived members at `held`. Its members are swept in declaration order, each seeing what its predecessors left; a full unchanged sweep completes it. Inside one `Solve`, a loop member's changed evaluations and each array occurrence's expansions have separate caps of 64; on exhaustion the budget error names the loop's members or the formula that supplied the array. Shape discovery is internal to its `Solve` and these counts persist through it, also when discovery revisits a component, such as selection switching between candidate lifetimes on the same lineage (`itemFoldLoop.test.ts`). `Solve` evaluates no default and no handler.

### A declaration that throws

A condition evaluation that throws contributes nothing to its targets in that solved state: what it gates is off whatever it decided before, and a throwing `if` selects neither branch. Other eligible declarations still contribute. No previous decision of a condition is state. A remembered decision would be state that saved output cannot carry: a field kept live by a decision remembered past its condition's first throw reloads absent. A throwing `derived` expression keeps its held value and key. A throwing handler returns no entries and is still charged. A throwing commit control supplies no replacement or reset. One report exists per declaration occurrence (for a condition clause: the authored clause at its evaluation occurrence, with the target only when the clause is evaluated per target; one failing evaluation gives one report however many targets or facets it gates), carrying its latest cause; a later successful evaluation of the same occurrence in the same operation removes it. The edge delivers the surviving reports with their declaration paths. The report and the form's degradation follow only the failures that survive the operation: an occurrence that threw and then succeeded in the same operation leaves neither. Nothing about a failure persists in `σ`, so every operation is judged on its own: a declaration whose failure survives a later operation is reported again in that operation and leaves the form degraded again. `declarationFailures.test.ts` checks this sequence:

```
gate:   { type: 'string' },
branch: { type: 'string', controls: { active: '@.permit(../gate)', inactiveValue: 'replacement' } }
context: permit(v) throws for 'fail', returns v === 'on'
load { gate: 'fail', branch: 'held' }  →  branch off, source 'held' kept, one report
write gate ← 'on'                      →  branch live, out = 'held', no report
write gate ← 'fail'                    →  branch leaves: source 'replacement', one report
```

<!-- MODEL:reactions -->
## Reactions

### Defaults, one at a time

A default fills only when a field appears: its instance was absent at operation entry (empty baseline in load scope) and its slot is unmarked. A place is empty when `raw(p)` is absent or not accepted, judged before child composition and output omission. A default fill replaces the source at its empty place. A live field that receives a rejected source reads it as absent and gets no new default opportunity. Selecting a default for an already live field opens no opportunity. A position's installed extent gives no evidence that its current field has received a default.

For newly appearing children of an opening branch, decide emptiness before masking from the supplied portion and its accepted kinds. Use the scope defined under A load. Narrowing a surviving child's kinds alone creates no appearance.

A replacement first receives any portion supplied by the current operation. In its absence the entering declaration supplies its own default and calculated values under the ordinary appearance rules. Only a load or reset supplies snapshot data.

A live pending field with a defined selected default is a candidate only if its permitted proposal is effective under How a write is judged, using the solved output and source at that path. In load scope an accepted compound source can receive default entries at empty places within its protected extent. If there are none, skip the field. Otherwise compare the supplied entries filled from the source of the current instance, within the permitted extent. Outside load scope compare the selected default itself.

Build the waiting relation on pending candidates and pending fields with a defined base default or a gate branch that supplies a default key. A pending field waits on every distinct pending field whose path contains its own or overlaps a read in the Solve dependency subgraph of its candidacy and permitted proposal, including transitive predecessors. Group mutually reachable fields. Inactive and equal-writing fields can carry a dependency through their group. A candidate is ready when no other reachable group contains a candidate. Choose the first ready field by declaration order, then nested array position. Mark it, charge its selected default, apply the write keeping descendants’ derived keys, protect its supplied entries in load scope, and solve again.

```text
properties: { a: { type: 'boolean' }, b: { type: 'number', default: 1, controls: { active: '../a !== true' } },
  e: { type: 'object', default: {}, options: { omitEmpty: false } }, c: { type: 'number', controls: { derived: '../b' } } }
allOf: [{ controls: { active: './e !== undefined' }, properties: { a: { default: true } } }]
load {} → e outputs {} already; b waits on a because its active reads a → a takes true → b leaves → { a: true, e: {} }
```
Only `a` has a mark. The gate reads `e`, but its group has no candidate. `equalReactionWrite.test.ts` checks the empty object’s output, absent source and absent mark.

### `injectTo`

`injectTo` runs only when no default candidate is left. A handler reads the solution after the last effective default. `x_seen` is the solved state this layer saw last (`x₀` at first). A rule instance, a pair (field instance, declaration), on a live field `n` fires when it is attached in `x` and was not attached in `x_seen` (the field appeared, or a gate attached the rule to a live field), or when its input differs between `x_seen` and `x`: the published reading at the address of `n`, which is always absent for a virtual group. Attachment is a reaction edge: a rule attached to an unchanged live field fires (`liveRuleAttachment.test.ts`).

A firing handler receives that input and a context with `dataPath`, `schemaPath`, `jsonSchema`, `parentValue`, `parentJSONSchema`, `rootValue`, `rootJSONSchema` and `context`, all from the same `x`. It returns an ordered list of `(path, value)`; an entry whose value is `undefined` writes nothing, and a handler that returns `null` or `undefined` supplies an empty list and still counts as a successful, charged firing. An entry's address follows the package's pointer convention relative to the firing field: an empty address is that field, an absolute address starts at the root, a `.` step is skipped, a `..` step stops at the root, `~1` and `~0` and the package's percent escapes decode to literal names, a numeric step is a property name under an object and a position under an array when it is a canonical non-negative integer. A remaining unescaped `@` or `*` refuses the whole return: all its entries are discarded and one `INJECT_TARGET_MISSING` report names the returned address and the firing field; other handlers' writes proceed. An address that resolves to no declared field, an untemplated key that `additionalProperties` permits included, refuses the whole return in the same way; a declared descendant of a `null` parent is a valid target and creates the parent (`engine-readings/injectionAddresses.test.ts`, `injectionReturns.test.ts`, `injectionTargetAvailability.test.ts`). A public write issued from inside a handler, a value write or a write of interaction state (`setState`, `setSubtreeState`, `clearSubtreeState`) alike, is refused with the same warning. All rules of a layer read the same `x`.

**Merge.** The writes of a layer are ordered by the declaration order of the rule, then the nested array position vector of its field, then the position in the handler's list, and applied in that order: the later decides an overlap, and a later whole write of an ancestor replaces earlier writes under it.

### How a write is judged

The writes of one step (one caller input; one default; a layer's writes in merge order) are applied in order. A write to a virtual group expands into its ordered member writes first. Each write is compared with the working value of its path: the output of the solved state the step started from, overlaid with what the earlier writes of the step wrote, taken as written: no liveness is guessed for what a write created.

At its addressed path (after virtual expansion and merge), a write is dropped as equal exactly when its value structurally equals the step's working value at the path and the target is not misfit there. Judge misfit against the working source at that address after the same earlier writes, with liveness and selected types from the complete solution that starts the step. An equal write leaves sources, retention records, marks, events and invalidations untouched.
- A whole object input recognizes declared own keys even when non-enumerable, and only enumerable unknown keys. A merge writes named keys only. A merge replaces the value when the patch is not a plain object. Otherwise it overlays the keys the patch names, applying the same rule to each key with the child field where one exists and through plain data where none does. It keeps every key the patch does not name and removes a key supplied as `undefined`. At a live terminal, overlay its working local reading. Where the patch reaches data with no field reading, overlay the corresponding supplied or retained portion. An absent or non-object base contributes no keys.
- An effective write to a descendant, by a caller, a returned handler entry or a merge naming that descendant, uses the [own-source rule](#objects) on its path. The stored tag determines whether a container exists. An object already stored gives access to its named children, and an array already stored grows when the index requires it. The children a new container admits appear and can take defaults. Load protection applies to those writes. An accepted loaded `null` stays protected and admits no child (`initializationDecisions.test.ts`).
- A whole write of an object sets the keys it names, recursively, clears the sources of live descendants it does not name, and keeps the sources of descendants that are not live. A whole write of any other value (a scalar, `null`, an array over an object, an object over an array) names none of the descendants that were live under the address: it clears their sources in the same way, so a later whole write does not bring them back; the sources of descendants that were not live are kept as before. An array's items are its membership: an item that the written value does not contain is removed with everything it owns, its inactive sources included.
- A write to an inactive field updates its kept source. Retention for descendants that were inactive applies to named properties of a surviving object. Replacement of the owning node type at commit discards the old subtree.
- An effective whole write invalidates its derived descendants exactly when its value differs from the path's output at the start of the step.
- A step whose writes were all dropped opens no further step.

### The budget, with lineage

The budget charges reactions and declaration-demanded recursive materialization; derivation costs nothing. A default given and an `injectTo` firing each cost one for their (field instance, authored declaration), a firing whose handler throws included. Recomputing a derived field in a later `Solve` of the same settlement is derivation and costs nothing. Materializing an instance of a recursive template because a selected declaration demands it costs one for (the nearest enclosing instance's lineage, the demanding declaration); a materialization that supplied input at that data path demands is free, and one demanded only by a formula's proposal is a declaration demand. Recursive discovery has no other limit.

```
cost(n, d) = max(own count of (n, d), inherited count of d along n's lineage) + 1
```

Detachment keeps counts. A new instance, an instance admitted by container creation, a replacement instance or a computed item included, inherits the coordinatewise maximum of the lineages of the writes or the charged materialization that created it. Each recursive use carries its authored template's declaration identity. The 65th attempt on a lineage ends the settlement in a budget error naming the repeated instances and the declaration; the layer that would exceed it is not invoked. One write may create many siblings on its lineage; their number adds nothing to a count. Each sibling that itself demands a recursive materialization pays its own charge. `budget.test.ts` checks this lineage, and `ruleLifetimeAndFormulaRecovery.test.ts` checks that 65 distinct defaults followed by a recomputed formula raise no error:

```
rows: { items: { controls: { injectTo: (v) => typeof v === 'number' ? { ['../' + (v + 1)]: v + 1 } : {} } } }
load { rows: [] };  push rows ← 0
  each item's rule creates the next item, which inherits the count of that declaration
  the rule on /rows/64 would be the 65th attempt  →  budget error naming /rows/64
  rows = [0]: the first solved state is committed;  64 handler calls ran
```

<!-- MODEL:settlement -->
## Settlement

```
Settle(σ, w):
  S := S₀ ⊕ w ;  P := x₀ ;  x_seen := x₀            -- both empty in a load scope
  L := ∅
  loop
    x := Solve(S, M, P) ;  P := x ;  L := L ∪ live(x)
    while a default candidate exists in x:
      mark the next candidate; if automatic writes are off: continue; otherwise charge it
      S := S ⊕ proposed default write ;  x := Solve(S, M, P) ;  P := x ;  L := L ∪ live(x)
    W := [] if automatic writes are off, otherwise injects(x_seen, x)
    if no write of W is effective:  break
    S := S ⊕ W ;  x_seen := x
  commit with L
```

In every Solve of the ordinary loop, compare the candidate with the live or retained strategy baseline in Objects. At a close, the staged payload is the branch composition of working S, solved as a branch for that host in the Solve that first reads it as terminal, using Output's local-reading rule. For a revived branch closing as terminal, solve its retained subtree this way in the revival Solve. Effective writes below the host in the same step are included. An effective whole replacement supplies the payload as written. At an opening, the entry value is the terminal host's working source after any effective write to that host in the same operation. Distribute the entry value to the outermost opening's child subtrees with empty initialization baselines for the newly appearing children. Apply load protection inside that Solve and its reactions, rechecking accepted portions and extent against the working kinds. Reuse the scope's input and marks across passes. A provisional switch stages the corresponding source representation without retiring committed descendants or destroying their memory. Select ownership, retirement and entry effects only for the chosen commit checkpoint. An intervening round trip to the committed strategy leaves independent effective writes in force and does not install a transition.

An input is a write, a change of the form context, or an updater applied to the presently readable value of its field. An updater reads the value its field's node publishes. Staleness applies whoever wrote the field: a caller that writes a derived field and one of its dependencies in one whole write gets the rule's value, under the ordinary mode and load filters. Rule kinds have no extra priority, and no iteration of the loop blocks a rule of another. The vocabulary has no `controls.unsetValue`. An updater whose instance is retired while it runs writes nothing: its result was read from a form that is no longer current.

### Automatic writes off

Each input uses its own override or the form default (`disableAutomaticWrites`). When automatic writes are off, conditions and types still solve, formulas hold their sources, defaults and injections write nothing, and departure replacement is skipped. Comparison keys, default eligibility and the injection baseline still advance, so turning the mode on again consumes only new changes (`automaticWrites.test.ts`).

### The budget error

A budget error selects a checkpoint. When the first `Solve` succeeded, the committed state is that first solved state: the caller's writes with every condition, type and derived value calculated, no default, no injection, memory as of that `Solve`. When the first `Solve` itself fails, the sources `S₀ ⊕ w` are stored, memory stays `M₀`, and `x₀` stays the baseline of the next settlement; the form publishes the diagnostic readings of the last complete sweep. An entering replacement selected by an exhausted loop is inactive in those readings. The error is reported either way.

### The commit

The `inactiveValues` reading enumerates retained sources of surviving owners.

Apply node-type replacement first. At the outermost same-type closure of the chosen commit checkpoint, install exactly the terminal payload's key membership or ordered extent. Retire every old descendant, including retained and unread sources and their inactive listings.

The commit stores `K`, marks and sources; marks and `K` of fields that are not live are forgotten. Then, in this order:

1. Consider every field instance with a stored source that is inactive both in `x₀` and at commit, within the ownership tree that survives in live or conditionally retained storage, after excluding subtrees retired by replacement or consumed by a same-type closure. If the instance is in `L`, restore its source from `S₀ ⊕ w`. If it is absent from `L`, keep its working source, including any effective default or `injectTo` write. `live(x)` records instance identities only after `Solve` completes. A provisional visit adds nothing. Restoring an array's extent restores its membership. Each surviving child's source follows its own liveness.
2. Each field becoming inactive within a live or conditionally retained ownership tree (live in `x₀`, not live now, outside a subtree consumed by a same-type closure) is treated separately, also one that returned and was written by a reaction earlier in the same operation, with the departure setting selected for it in `x₀` when it had one, otherwise the setting of its nearest departing ancestor that had one in `x₀`. A descendant already inactive in `x₀` keeps the source rule 1 gave it. A true `unsetOnInactive` clears the source; otherwise the treatment is the last defined result of the departing instance's ordered registered resolvers, with the authored `inactiveValue` as fallback, and an inherited container replacement supplies the part at the descendant's relative path. An own setting that supplies neither a clear nor a replacement keeps the source. A resolver (a function-valued `inactiveValue` or a registered one) receives the departing field's previously published value and the same eight context keys a handler receives, all from the preceding successful commit, its selected schemas included; a write inside one is refused. A throwing condition can cause an ordinary departure.

When a field stays hidden throughout an operation, a rule's write must be there when the field returns, just as a caller's write would be. Otherwise the field can display a value that disagrees with the rule that updated it.

```text
shipping: { controls: { active: '/open === true' }, properties: { city: { type: 'string' } } }
zip: { type: 'string', controls: { injectTo: v => v === 'B' ? { '/shipping/city': 'B' } : {} } }
open = true, city = 'A' → write open = false → write zip = 'B' → write open = true
```

Each arrow is a separate operation. During the zip write, `city` is absent from every completed solution. Reopening reads `'B'`. Now start closed with source `city = 'A'`. In one operation let a trigger's handler open `shipping`, its handler write `city = 'B'` when it reads `{ city: 'A' }`, and a handler on `city` close the section when it reads `'B'`. The open solution puts `city` in `L`. At commit it gets back `(S₀ ⊕ w)(city) = 'A'`. See `inactiveReactionWrites.test.ts` for the two liveness cases.

`departureSettingsByField.test.ts` checks the per-field treatment:

```
open: boolean,
box: { controls: { active: '../open', unsetOnInactive: true },
       properties: { clear: {}, replace: { controls: { inactiveValue: 'after' } },
                     keep: { controls: { unsetOnInactive: false }, properties: { x: {} } } } }
load { open: true, box: { clear: 'before', replace: 'before', keep: { x: 'kept' } } }
write open ← false;  write open ← true  →  box = { replace: 'after', keep: { x: 'kept' } }
```

A surviving moved instance has no departure. An installed empty non-nullable leaf position stores `null`: its local value is absent and its array position shows `null`.

### Interaction

Each attached `resetInteraction` predicate is evaluated once, on the committed state. When true, it clears Edited and Touched on a scoped load of its source, on entry or revival of its target, or when the same attached predicate was false at the preceding commit. The cleared instance is recorded for the edge; no value is written.

### A load

A load keeps the identity of an occurrence live before and after at the same node type. Under a load, appearance is judged against the empty baseline in its scope, so every admitted field appears for formulas, defaults, attached handlers and interaction under the input mode. A load protects the accepted portions of its initial values, including `null` when accepted and the data-declared extent of each accepted container. An initial value comes from the loaded data (`defaultValue`) or from a schema default given during the load. Acceptance uses the field's selected kinds before output omission. A rejected initial portion is empty for defaults, formulas and injections under their ordinary priority.

On a same-type opening of a live host, the initialization scope consists of its newly appearing children and their subtrees: the host stays live, receives no default or attachment firing from this opening, and keeps its interaction flags without a scoped-load reset. Distribute the entry value defined under Settlement, before whole-field omission, using each child's selected kinds for protection. Reading the host for this distribution leaves its stored source intact. The original reset snapshot and the ordinary baselines outside the scope remain in force. New children appear within that scope and its reactions share the operation's budgets and delivery.

- A derived field with a protected initial value at its own path holds it and advances its key.
- A derived field with an empty initial place and a selected default defers its formula until the default can be chosen under Reactions. With neither protected data nor a selected default, the staleness rule decides when its formula runs.
- An `injectTo` write fills unprotected places. For a compound proposal, accepted initial entries stay protected and rejected entries can be replaced.

A value a rule wrote into an empty place during the load is not an initial value; later rules of the same load may change it. After the load nothing of this rule remains.

**Nested initial values: outside first, inside fills only what is still empty.** The order is: the loaded data; a container's own `default`; the `default` of a property, a tuple position or a list item; then the values rules calculate. A place the schema declares (an object property, a `prefixItems` position) exists also when the data lacks it, as an empty place that can be filled. A place the data declares (an array position outside a fixed prefix: a list item, a templated tuple-tail item or an untemplated raw extra; an undeclared object key) exists only when a container value supplies it; a rule can create a container that is not installed, together with its own entries. During a load an accepted initial container keeps its data-declared places exactly: an array keeps its length and an object keeps its set of undeclared keys, while the schema-declared places inside are filled as anywhere else. For a tuple the kept length is that of its list tail after the fixed positions.

```
rows: { default: [{ qty: 1 }], items: { properties: { qty: { default: 5 }, price: { default: 10 } } } }
load {}                        →  source rows = [{ qty: 1, price: 10 }]
load { rows: [{ qty: 3 }, {}] } →  source rows = [{ qty: 3, price: 10 }, { qty: 5, price: 10 }]
load { rows: [{}] }            →  source rows = [{ qty: 1, price: 10 }]     -- the container default fills first
load { rows: [] }              →  source rows = [], length 0 protected;  out = {} under omitEmpty
```

`initialArrayLength.test.ts` checks these loads; `initialObjectPlaces.test.ts` checks the undeclared keys of objects. The original remains the supplied load data, including a rejected source that an initialization rule replaces.

### Resets

A public form reset is a load of the data its caller supplies. A subtree reset, also one at the root path, initializes the sources in its scope by loading the target slot’s original under the selection that settles for that reset. It protects accepted portions and treats unread portions as empty under the load’s appearance rules. A virtual group’s reset loads the original data of every member slot in one settlement, so no reaction runs between members (`virtualGroupReset.test.ts`). A subtree reset with no live target leaves the form unchanged: addressed through a held reference to an instance that has left it is refused like a held write, with the same warning, and a path that selects no live field is ignored (`detachedSubtreeReset.test.ts`). Outside the scope the preceding commit remains the baseline and rules react normally. Array edits leave the load data intact. Original data belongs to the membership slot: a named property lives with its parent slot and reads the parent’s object original at that name, while an array item has its own movable lineage. A name such as `'0'` and an item index such as `0` address different slots. A field type replacement leaves its own slot in place. A container’s original includes its loaded membership. An item slot’s original is the portion of the load data that created it, the value supplied at insertion, or absence for a slot created by a whole write, including every item of an array the write recreates. A scoped load restores descendant slot alignment from the original data in its scope (`snapshotReset.test.ts`, `itemFolds.test.ts`).

<!-- MODEL:edge -->
## Edge

### Batches

A batch is the fold of its writes: each member settles and commits at its call, with its own input mode, checkpoint rules, a fresh failure tracker and an initially empty `L`, exactly as outside a batch. A read inside the batch sees the published readings of the last completed member. Only the outermost batch's edge is delivered. A reaction to an intermediate value is not withdrawn when a later member restores the value:

```
a: { controls: { injectTo: 'v => ({ "../b": v === 1 ? 7 : undefined })' } },  b: {}
load { a: 0, b: 0 };  batch [a ← 1, a ← 0]
  member 1 commits a = 1 and its injection b = 7;  member 2 commits a = 0
  the edge compares { a: 0, b: 0 } with { a: 0, b: 7 }:  b changed, one onChange
```

`batchSettlement.test.ts` checks this batch; `batchSceneObservation.test.ts` checks that every batch reads like the same calls in sequence.

### The delivery

The edge compares the published readings at the first and last public boundary of the chain: the last successful commit, or the diagnostic sweep when the first `Solve` of that boundary's settlement failed. It delivers the pathwise difference of live values and outputs, the changes of liveness, and the type changes at paths live at both ends. Alongside the endpoints it carries the members' settlement failures, budget errors included, in call order, and the instances whose interaction flags were cleared, mapped to their current paths when still live at the end. A failed first `Solve` does not change the baseline of the next settlement: that stays `x₀` (`settlementBaselines.test.ts`, `edgeObservation.test.ts`, `settlementEdgeFailures.test.ts`).

Compare the live identity as well as the path: record listeners observe departure and entry for distinct endpoint instances at one address, and value and output listeners compare their respective endpoint readings.

Listeners read published states only. A listener's write starts a new settlement after the commit, inside the same chain. When feedback finishes, the edge compares the initial and final root output and, if it changed, delivers one `onChange` and requests validation in the configured mode. Feedback is bounded by 25 waves and `onChange` nesting by 25 calls, independently of the budget inside a settlement. Explicit validation, closing the delivery boundary, callback scheduling, payload packing and diagnostic transport are outside the settlement.

An optimized path (a static-first load, a scalar write, a skip, a memo) gives the full computation's observations for the same input, including fallbacks, budget errors and failure reports; reach counters and paired enabled and disabled probes test this. Validation mechanics and rendering are outside this model.

<!-- MODEL:properties-and-proofs -->
## Properties and proofs

| Property | Exact statement | Status | Reference test |
| --- | --- | --- | --- |
| T1 · C1 (determinism): `Solve` is a function | Compatible `Solve` schedules give the same solved state and the same failure reports. | Proved under H: the read relation contains every influence (the selected container shape, projection masks, placeholder kinds, key presence and both virtual readings included), instance identities and failure reports are allocated canonically, and the layout and candidate identity at every reached occurrence are deterministic functions of selection, committed alignment and supplied input. A throwing condition contributes the empty set; a throwing formula keeps its incoming key. | `scheduleIndependence.test.ts`; `solve-state.test.ts`; `mixedContainerChildren.test.ts`; `derivedFailureStaleness.test.ts` |
| T2 · C1 operation under permutation | Permuting handler invocation within a layer gives the same semantic result. | Proved, on the same authored schema with its declaration order and the presence of each key fixed before evaluation and reports normalized per occurrence; handler calls compare as a multiset per layer. | `scheduleIndependence.test.ts`; `handlerLayer.test.ts` |
| T3 · C2 (no glitch): reactions read complete solutions | Each reaction reads a completed solution of the equations with that settlement's memory, failure fallback, mode and load protection. | Proved under H: the read relation of T1, and the equations judged with that `Solve`'s incoming memory, mode and load filter. The group node's tuple and the absent group address read by expressions and handlers are distinct readings of the same solution. | `settlementSequence.test.ts`; `handlerLayer.test.ts`; `virtualGroups.test.ts` |
| T4 · C3 (termination) | For finite input and a finite authored template graph, a settlement ends in a commit or a budget error with the checkpoint of Settlement. | Proved under H: finite supplied input and branching, terminating declarations, lineage inherited through every causative creation (container creation included; a replacement at the same aligned occurrence inherits its causative lineage), and loop and array counts persisting through each `Solve`. Finiteness of discovery between charges is derived, not assumed. Unconditional termination is false (an object template whose always-active child refers back to it, loaded with `{}`, demands a new level forever without the declaration charge). | `referenceTemplates.test.ts`; `itemFoldLoop.test.ts`; `budget.test.ts` |
| T11 · C3 budget | The 65th charged attempt of one declaration along one lineage is the budget error naming that declaration; the number of siblings adds nothing. | Proved for defaults, handler firings and declaration-demanded recursive materialization, with inherited counts at created containers; loop and array caps keep their own units. Position alignment costs nothing; giving a default to its new field charges the declaration. | `budget.test.ts`; `defaultBudget.test.ts`; `arrayIdentityAndRuleBudgets.test.ts`; `ruleLifetimeAndFormulaRecovery.test.ts`; `exitPolicies.test.ts` |
| T5 · C4 (replay from the whole state) | Equal whole states produce equal observations on equal future inputs. | Proved with the seven-part whole state, which includes the departure settings selected at the last commit and the raw tuple extras in order; no condition decision is needed. | `stateReplay.test.ts`; `departureSettingsByField.test.ts`; `tuplePlaces.test.ts` |
| T6 · C1, C2 self-typing | An exact self-typing read has no edge from acceptance or publication. A loop requires another return path. | Proved under H: the read relation includes every path from selection back to the admitted raw source. | `typingGateReads.test.ts`; `scopedDeclarationFailures.test.ts` |
| T7a · C5 (load preservation and reload difference), part (a): reload keeps sources | A successful load preserves accepted initial portions and their data-declared extent while protected. | Proved, with or without loops. | `initialArrayLength.test.ts`; `initialObjectPlaces.test.ts`; `reloadAndDeclarationOrder.test.ts`; `tuplePlaces.test.ts`; `acceptanceFills.test.ts`; `generatedRejectedSources.test.ts` |
| T7b · C5(b) reload difference | On a loop-free form, with the same pure declarations, options and context, a reload's first difference starts at a fill or at information the saved projection loses (omitted empty strings or containers, array placeholders, trimmed extent, hidden, rejected or converted sources, retained sources of unadmitted children, instance identity); selection, interpretation and composition propagate it. | Proved under H for loop-free forms: a complete acyclic influence graph and a successful whole load. With a loop, the reload can settle on another stable solution. | `reloadAndDeclarationOrder.test.ts`; `reloadProjection.test.ts`; `outputProjection.test.ts`; `acceptanceFills.test.ts`; `generatedRejectedSources.test.ts` |
| T9′ · C9 (reload fixed point) | A successful reload of a loop-free saved output reproduces it when schema, options and context agree, the projection preserves every distinction that determines reads or fill eligibility, and no empty schema-declared place is fillable on that reload. | Proved under H, loop-free. Loop-freedom alone is not enough: `{ text: '' }` with the default `'D'` publishes `{}` under the ordinary `omitEmpty`, and `{}` reloads to `{ text: 'D' }`. | `reloadAndDeclarationOrder.test.ts`; `reloadOrdinaryForms.test.ts`; `reloadSavedValues.test.ts` |
| T8 initial values | With the input and the declaration order fixed, a load is determined: data first, an outer default fills what is empty, an inner default what remains, rules last. | Proved under H: anchors kept by a successful commit, the same input and order, and recursive protection under the selected kinds in one load scope (a path, or the union of a virtual group's member subtrees). Order independence needs the confluence of T10. | `initializationDecisions.test.ts`; `initialArrayLength.test.ts`; `loadDefinition.test.ts`; `virtualGroupReset.test.ts`; `acceptanceFills.test.ts`; `generatedRejectedSources.test.ts` |
| T9 · C6 (declaration order) | Under a permutation keeping declaration identities, a result can differ only at six causes: conflicting selections (an explicit `undefined` included), loop sweeps, ready defaults in a mutually reachable group or observed between incomparable writes, overlapping writes, the first authored candidate's placeholder at an unselected array position, and the node type and layout row of a field with several selected declarations, including the resulting preservation or loss of its value. | Proved under H: handlers and expressions do not observe `schemaPath`, `jsonSchema`, `parentJSONSchema` or `rootJSONSchema`, values are observed canonically, and disjoint structural effects commute, including their effects on retained sources and the completed-solution liveness used at commit. The first four causes suffice when the placeholder kind and the selected row are invariant under the permutation. A handler returning its `schemaPath` is outside this domain. | `reloadAndDeclarationOrder.test.ts`; `declarationOrder.test.ts`; `inactiveItemPlaceholders.test.ts`; `presentControlSettings.test.ts` |
| T10 · C6 default order | The waiting relation over pending places determines the next default uniquely for a declaration order. Within this relation, order can affect the result inside a mutually reachable group or when a non-default rule observes the intermediate solution between incomparable writes. | The finite group graph has a candidate group with no reachable candidate group. Each effective write consumes one mark and recomputes candidacy and proposals. Across incomparable groups neither write changes the other’s candidacy or proposal, so their disjoint source effects commute. Order independence also requires their intermediate solutions to be observationally interchangeable. | `defaultOrder.test.ts`; `defaultReadiness.test.ts`; `defaultDependencyOrder.test.ts`; `presentControlSettings.test.ts`; `acceptanceFills.test.ts`; `generatedRejectedSources.test.ts` |
| T12 · C8 (batch equivalence) | A batch and the same writes one by one give equal commits and readings at every prefix; the edge is a function of the first and last published readings, plus the failures in call order and the cleared interaction identities. | Proved for every fold on a fixed input stream; the same input means the same reset kind with the same data or scope, and a group reset is one member call. | `batchSceneObservation.test.ts`; `edgeObservation.test.ts`; `settlementEdgeFailures.test.ts` |
| C7 (incremental evaluation) | A cached or incremental evaluation is valid only when it reproduces full `Solve`, fallbacks, budget and failure observations included. Replaying a settlement must also reproduce `L` at commit. | An obligation resting on T1. | no test |

<!-- MODEL:proof-dependencies -->
## Definitions each proof depends on

A change to a definition in the right column means the theorem on the left is to be proved again.

| Theorem | Sections of this document it rests on |
| --- | --- |
| T1 | Objects (all); Derivation (all); Settlement: a load |
| T2 | Objects: declaration order; Derivation: a declaration that throws; Reactions: `injectTo`, merge, how a write is judged, the budget with lineage; Settlement: the loop, the budget error, the commit; T1 |
| T3 | Derivation (all); Reactions: defaults, `injectTo`; Settlement: the loop, automatic writes off, a load; T1 |
| T4 | Objects: templates, field instances, membership edits; Derivation: order of evaluation and loops; Reactions: defaults, `injectTo`, how a write is judged, the budget with lineage; Settlement: the loop, the budget error; T11; Derivation: selection and facets |
| T5 | Objects: field instances, membership edits, whole state; Derivation: a declaration that throws; Settlement: the budget error, the commit, interaction, resets |
| T6 | Derivation: selection and facets, output, the read rule, order of evaluation and loops; T1 |
| T7a | Objects: values, field instances and sources; Derivation: output; Reactions: how a write is judged; Settlement: the commit, a load |
| T7b, T9′ | T7a; Derivation (all); Reactions: defaults, `injectTo`; Settlement: a load |
| T8 | Derivation: selection and facets, virtual groups; Reactions: defaults, how a write is judged; Settlement: the budget error, the commit, a load, resets |
| T9 | Objects: declaration order, field instances; Derivation: selection and facets, virtual groups, output, loops, a declaration that throws; Reactions: defaults, `injectTo` (handler context), merge, the budget with lineage; Settlement: the commit |
| T10 | Derivation: selection and facets, virtual groups; Reactions: defaults; Settlement: the commit, a load |
| T11 | Objects: templates, field instances, membership edits; Derivation: order of evaluation and loops; Reactions: defaults, `injectTo`, the budget with lineage; Reactions: how a write is judged |
| T12 | Settlement: the loop, automatic writes off, the budget error, the commit, interaction, resets; Edge: batches, the delivery |

For T1, the solved output, source and selected types determine default candidacy in any compatible schedule. The addressed-path comparison preserves T2 because the merge order fixes both working inputs to equality. T3 still gives defaults and handlers complete solutions. T4 and T11 still bound default choices and handler firings: a default consumes a mark, and writing the same unread source again cannot by itself change the published input on which a handler fires. The working source and its selection are functions of the whole state and the ordered writes, so T5 needs no additional state. T7a and T8 still preserve accepted initial portions through the same load filter. For T7b and T9′, clearing a live misfit with `setValue(undefined)` removes a source that its output already omits, matching a fresh load of that output at the cleared field when the reload has no fill there. T9 uses the same six sources of order effects: writes that overlap can change each other's working sources, and defaults can affect another candidacy through its existing dependencies. T10 follows those dependencies and consumes the same per-slot marks. T12 still folds the same settlement over each write, with the comparison local to its step.

What an implementation must guarantee for each proof to apply:

| Proof | Obligation of the engine's code |
| --- | --- |
| T1 | Track every admission, selected shape, lifetime, raw source, acceptance, mask, placeholder, key-presence, watch and selection dependency, and keep the group tuple apart from the absent group address. Include the selected kinds that decide load protection in the formula’s inputs. Allocate identities and order reports canonically. |
| T2 | Fix the schema preorder before scheduling, determine the firing set before calling handlers, and merge the sorted tagged returns of a frozen layer. Use the working output and misfit at the addressed path in merge order, with liveness and selected types fixed for that layer. |
| T3 | Publish only complete solutions to reactions, with the mode, the failure fallback and protected initial values in their equations. |
| T4 | Charge declaration-demanded recursion, and keep loop and array counts through all structural discovery of one `Solve`, changes of candidate identity included. |
| T5 | Replay from the complete state, the retained hidden sources, the departure settings of `x₀` and the ordered raw extras included; keep the failed diagnostic view apart from the successful baseline and from per-operation reports. |
| T6 | Track the exact type target’s admission, candidate identity and own source supplier, together with indirect output dependencies. |
| T7 | Preserve accepted initial portions and their protected extent. Check omitted paths, projection losses and possible fills before asserting a reload fixed point. |
| T8 | Keep the original snapshot intact, align slots with their originals and protect accepted portions recursively through compound writes in the load scope. |
| T9 | Claim permutation independence only for handlers and expressions that do not observe `schemaPath`, `jsonSchema`, `parentJSONSchema` or `rootJSONSchema`, under corresponding identities and commuting disjoint structural effects, and count the first authored item candidate's placeholder as an order effect. |
| T10 | Recompute candidacy, permitted proposals and readiness after each effective default, following transitive Solve dependencies through latent places. For order independence, show that choices inside a group and intermediate solutions between incomparable writes give equivalent continuations. |
| T11 | Charge defaults, `injectTo` firings and demanded recursive materialization, never a derived recomputation, and propagate lineage coordinatewise through every causative creation. |
| T12 | Start each member with `L = ∅`, commit it with its own `L`, keep its reports and cleared identities, and deliver only the outer comparison of published endpoints. |

<!-- MODEL:limits -->
## Known limits

- The copying and equality of non-plain objects are outside the model.
- Reversing a trigger does not itself undo its reaction, in a batch or within one operation (see Batches). The target's source follows the commit rules. A derived field is writable, and a dependency that changes and comes back can still replace a manual value in the intermediate `Solve`.
- Selecting a default for a live field can leave a rejected source in place. Reloading the same source gives the appearing field its selected default, a fill under T7b (`acceptanceFills.test.ts`). A value that must follow other fields is written as `derived`.
- A loop that reaches an unchanged sweep is accepted. A loop can have several stable solutions; its sweeps start from held values and undecided gates, so reloading an output can select another solution than the one saved.
- An exact type selector at a container reads its own source. A selector that needs its children's outputs reads them separately.
- A type selector that reads a derived copy of its target, or reads the target through another gate, is an ordinary loop subject to convergence and exhaustion.
- When a type selector changes the identity that supplies its own raw read, the component is swept by the same loop rule. Declare a union when a value should select its interpretation.
- Saved output loses information: hidden sources, omitted empty strings and containers, container presence, array placeholders, trimmed extent, rejected sources, a union's stored source and instance identity. A source `'2'` published as the number `2` reloads as a number. The original load data and saved output serve different operations.
- An omitted empty list does not survive a reload. With `rows: { items: { type: 'number' }, default: [1] }`, loading `{ rows: [] }` publishes `{}` (zero length protected); reloading `{}` installs the default and publishes `{ rows: [1] }`.
- An omitted empty string is not in the saved output and takes its default at reload: `{ text: '' }` with the default `'D'` publishes `{}`, which reloads to `{ text: 'D' }`. A field that must save its empty string declares `omitEmpty: false`. (reading follows from the output and default rules; no reference test)
- A handler's write beneath an object whose source is `null` recreates the object outside a load; its other children then appear and can take their defaults. (reading follows from the output and default rules; no reference test)
- The placeholder of an array position where no item candidate is selected depends on the authoring order of the candidates (`inactiveItemPlaceholders.test.ts`).
- A handler can return its `schemaPath` or another schema metadata value. Moving its otherwise unopposed declaration to another `allOf` position then changes the field's value; the order guarantee of T9 does not cover such a handler.
- Ready defaults differ by order only inside a group of mutually reachable places or when a non-default rule observes the intermediate solved state between incomparable defaults (`defaultReadiness.test.ts`).
- A rule instance that inherits a count of 64 fails at its first firing.
- Supplied input is followed through a recursive template to a parent depth of 512; deeper input ends the operation with `RECURSIVE_SHAPE_DIVERGED`. This bounds the depth of recursive data and is separate from the budget, which counts repetition (`engine-readings/recursiveLoadDepth.test.ts`).
- The read relation is extracted from expression paths; a computed read such as `(../sub)[(../k)]` reads the whole container. A read the expression does not show (a path built inside a function call, an outside variable) is outside every guarantee above and is not rejected.

<!-- MODEL:change-permissions -->
## Change permissions

- **Always do**: state a new feature or a changed behavior in the terms of this model (which derivation, which reaction, which part of the state), put it into the reference interpreter first, run its property tests and read off the moved results before the engine changes; the procedure is the skill `engine-model-check`. Change this document in the same pull request, and redo the proofs that the dependency table names for each changed definition.
- **Ask first**: a new layer of reactions or a changed order of layers; new memory in the whole state; a changed budget or unit of charge; a new entry in the known limits; a second read rule.
- **Never do**: a reaction inside the derivation; a rule that reads an unsolved state; a verdict about a loop reached by reasoning instead of running it; an exception that exists only in the engine; a second write path; a remembered decision of a condition.
