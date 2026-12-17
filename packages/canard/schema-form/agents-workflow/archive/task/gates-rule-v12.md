# Gates on the contract path, class GA: the rule, version 12 (formal; replaces version 11; not reviewed)

Read, nothing run. Code lines are arr-merge12. Counts are read from the file named beside them, counted with python over `arr-g0/scratchG0/roots-full.jsonl`, or counted with grep where said. `[v9]`, `[v10]`, `[v12]` mark a changed line inside a part that neither reviewer refuted in the round named (round 8 for `[v12]`: section 1, R1, R2, R3, R4, R7, R8, R9).

## 0. Notation
```
N = step-engine/arr-merge12/settle    P = verify/packages/canard/schema-form/src/core/engine    REF = P/__tests__/step-reference    MODEL n = P/assets/MODEL.md line n    T = the task directory
u         address unit: the candidate edges of one name under one parent node type (formInput.ts:236, 258-265); cand(u) in fold order; C(u) their contributions in total order (formInput.ts:277); static(u) = ⋃ shape.kinds
occ(u,τ)  the occurrence of u with node type τ ∈ NT(u); the occ(u,·) are twins on one slot (Graph.twinsBefore/twinsAfter, Graph.slot);  L(o), O(o): the liveness and the output of a field occurrence o
i, m      an instance of u under a parent instance; its instance map (inst);   g a condition occurrence (kind GATE);   s a selection occurrence (kind SEL, new)
z         an address slot (twins share it; an item's slot is at its current position);  path(z) its address
Pub, t    the last publication; the solved state being published;  L_Pub, L_t their live lifetimes;  x0 the state at the entry of baselineOp (MODEL 95, 345)
state     per-occurrence state is a column of OccurrenceTable listed in OCCURRENCE_COLUMNS (occurrenceTable.ts:135); form-level state is a member of FormLevelState (formLevelState.ts)
decisions (a) REF judges the engine where a MODEL sentence or the product differs on an observable;  (c) V18 is inside GA;
          (b) the order inside an inactive list is a contract parameter orderPolicy ∈ {layout, product} that the OWNER sets; it is not set. layout ⇒ R6-A's ORDER. product ⇒ every form with a gate keeps today's refusal
              until R6-B (appendix) is specified and reviewed. Nothing here approves layout. U1 and U6 do not start before the owner sets it
```

## 1. Class GA
```
hasGate(F) ⇔ ∃ c: c.gates ≠ ∅.    ¬hasGate(F): today's scope and path, unchanged (every unit has one key, §2 M1; no field is ever non-live, so R6-A lists nothing).
[v12] orderPolicy = product ∧ hasGate(F): refused `gate`, as today.   orderPolicy = layout:
GA(F) ⇔ hasGate(F) ∧ G1 ∧ … ∧ G7, decided by compileFormInput from F alone; the first failing conjunct names the refusal.
G1  J(F) has no component with > 1 member and no self-edge.  Nodes: L(o), O(o) of every field twin; GATE; SEL; FLAG; CELL.  a ⇒ b: a is settled before b.
    The class is CONSERVATIVE: G1 ⇒ REF's components() has no loop component (REF/components.ts:30-137); the converse is not claimed.
    J1  O(r) ⇒ x, x reads the output at r's path by a kind (iii) read of R2: a GATE (a guard: each of its `names` under h, else h), the O of a leaf through a derived candidate, a FLAG, a CELL
                                                                         `a.derived = ../b`: O(b) before O(a);   an `if` with names [tag]: O(h/tag) before the guard            (MODEL 162, 212)
    J2  O(child) ⇒ O(parent)                                             a reader of /box sees x composed into it: O(box/x) before O(box)
    J3  L(parent) ⇒ L(child)   (isLiveAt.ts:23; collectGateChain.ts:12-13 walks the ancestors' gates today)     hide box: L(box) before L(box/x)
    J4  L(o) ⇒ O(o)                                                      a hidden x outputs ⊥: L(x) before O(x)
    J5  g ⇒ s for g ∈ Coord(u(s));    J6  p ⇒ g for p ∈ pre(g)           x's `active` before x's SEL;  an outer `if` before the condition nested in it
    J7  s ⇒ L(occ(u,τ)) ∀τ  ⇔ affL(u):  |NT(u)| > 1 ∨ Adm(u) has no ungated member                                   the tag's SEL before the string or number twin is live
    J8  s ⇒ O(leaf twin of u) ⇔ affO(u):  affL(u) ∨ a gated c ∈ Typed(u) ∨ a gated c stating `derived` ∨ a gated c stating `nullable`      a narrowing before the value is read
        (J7, J8 cover REF's `changes`, declarations.ts:143-152: its type test is true only when the declaration sets types (REF/canChangeTypes.ts:13-22, read by the verifier of gates-v9-check-3.md), so "c ∈ Typed(u)" is a superset;
         `nullable` is named apart; its other members, omitEmpty, omitTrailingEmpty and a strategy statement, are refused by G4.  A facet-only patch on a base field changes nothing, so a discriminator's tag with a base declaration is no loop)
    J9  s(t) ⇒ f and L(t) ⇒ f, f a flag cell of t                        a flag is evaluated where its field selects it and is live                          (REF/components.ts:148-160)
    J10 a kind (i) read (R2: guarded ∧ no names ∧ type effect ∧ target = host):  L(occ(h,τ)) ⇒ g ∀τ;  s(d) ⇒ g for every unit d below h with q_d > 0 and no ungated typed declaration;  no edge from a descendant's output
                                                                         the gate that types a typeless /h/v before the `if` that types h                    (REF/affectsRaw.ts:16-17; MODEL 156-158)
    J11 a kind (ii) read of t by g:  L(occ(t,τ)) ⇒ g;  O(t) ⇒ g when t has a derived candidate;  no edge from s(t) itself          t's admission before the type gate that reads t's own source   (REF/components.ts:113-121, affectsRaw.ts:18-25)
    no twin-to-twin edge; no edge for `required`; CELL edges: R6 of T/position-readers-rule-v7.md
    refused beyond REF's loops, by family:  X1 a unit with affL or affO and another gate of its Coord that only adds facets while reading at, below or above the unit (one SEL node) ·
        X2 a kind (ii) type gate on a target with a derived candidate, where REF has the back edge only under its load test (components.ts, the reader-derived clause)
    refused WITH REF (its loops):  an `if` that reads O(h) or a named child and admits, types or binds a formula to what it reads or to a unit below it (declarations.ts:143-152 with components.ts:92-110). `names` (U2) is required for the class to serve `if` forms
    refusal `gate-loop` (NEW; today the form stops at `gate`; a loop without a gate keeps running)                      decided by the components of N/propagation/graph/utils/finalize.ts on J(F)
G2  no node of an item or prefix template reads a late outer field (what rankCrossLoops refuses):  `gate-late-read` (NEW; today classifyRankingRefusal.ts:10 gives `loop`)
G3  no edge passes isReferenceEdge:  `ref` (exists, compileField.ts:35; one name for a holder and for recursion)
G4  no contribution member of X = { options.terminal :19, controls.injectTo :20, controls.watch :21, forbidding :18, controls.resetInteraction :24, options.omitEmpty :25, options.omitTrailingEmpty :26,
    options.propertyOrder :27, addressedControl :13, virtualGroup :28 and compileField.ts:34 }   (names exist: readContributionFeature.ts at the line shown);  router `disableAutomaticWrites` stays (harness/router.mts:58)
G5  ∀u:  ∀ c ∈ Typed(u): readKindBits(c.kinds.names) is bits;  and ( readKindBits(static(u)) is bits ∨ ¬reachesStatic(u) )
      Adm(u) = { c : role = declaration };  Shapes(u) = { c ∈ Adm(u) : ¬admissionOnly };  Typed(u) = { c ∈ C(u) : c.kinds }
      reachesStatic(u) ⇔ ¬ ∀ a ∈ Adm(u) ∃ y ∈ Typed(u):  gates(y) ⊆ gates(a) ∧ ( y.declarationContext = conjunction ∨ ∀ y' ∈ Shapes(u)∖{y}: excl(y, y') )
      excl(y, y') ⇔ ∃ G ∈ gates(y), G' ∈ gates(y'):  (one occurrence by R2 ∧ negated differs) ∨ (discriminators of one host and property with disjoint values)
    refusal: the name readKindBits returns (`noType` :15, `array` | `union` :16, `nullableArray` :17, `nullableObject` :19; exist)
G6  as today, per unit:  `arrayProperties`, `tuple`, `bareArray`, `derivedItemRoot` (compileTemplates.ts:20-21, 38), `containerDefault`, `derivedContainer` (bindFieldRules.ts:33, 35), `dependency` (resolveRead.ts:31);
    `derivedWithDefault` (bindFieldRules.ts:34) when C(u) holds a `derived` and a `default` contribution, whatever their gates
G7  position reads: class P1a with its (iv) restated without `gate`: no array and no item-template node of a cell's chain OTHER THAN its target belongs to a unit with q_u > 0 or |NT(u)| > 1, and the target has |NT(u)| = 1:
    `position-gated-chain` (NEW);  a gated scalar target is inside, in an item template too;  the three names of resolvePosition.ts:24-48 stay
LIFTED inside GA (each refused today): `gate` :12 · `overlay` :14 · `fragment` :15 · `declarationContext` :16 · `admissionOnly` :17 · `controls.inactiveValue` :22 · `controls.unsetOnInactive` :23 ·
    `severalBindings` (compileChildren.ts:20, compileTemplates.ts:22) · `typeConflict` (compileField.ts:42) · `severalDerived`, `severalFlagExpressions` (bindFieldRules.ts:29, 42) · router `unsetOnInactive` (router.mts:59)
CHECK KG1 `outer.active = './mid/c === "go"'` over outer/mid/c: refused `gate-loop`                                     fails under: J(F) without J3
      KG2 on every form of the generator and every schema hash: G1 ⇒ REF's components() has no loop component; the forms with ¬G1 and no REF loop are counted per family X1, X2     fails under: an edge of REF's relation missing from J
      KG3 a discriminated oneOf whose tag has a base declaration: inside GA;  x: ['string','null'] with a fragment gated by `typeof ./x === 'string'` adding type null: inside GA
      KG4 h: `if` without names typing h, then: { properties: { d: { type: 'string' } } } with d undeclared at the base: refused `gate-loop`, as REF
      KG5 `if` at h with names ['a'], then: a new property d: inside GA;  the same without names: `gate-loop`
      KG6 h: tag derived 'a'; `if` with names [tag], then: { type: 'object', properties: { tag: { derived: 'b' } } }: refused `gate-loop`, as REF      fails under: a host-typing `if` with names read as kind (i)
      KG7 x: string derived `../a`; a fragment gated by `../x === null` states `nullable: true` on x: refused `gate-loop`      fails under: J8 without the `nullable` clause
```
Counting rule (unchanged): scope A = the 2,560 tests whose first refusal is `gate` (T/gates-test-count.md:22). A test is served by a set of lifted names when every refused root of the test has its names inside the set; `array` is dropped on a root that has `virtualGroup` (a probe artifact). certain = every such root has loop false; upper = loop false or undetermined. Every figure below is under orderPolicy = layout; under product it is 0.

| name | exists today | decision | GA with it (certain / upper) | GA without it |
|---|---|---|---|---|
| `gate` and nothing else | yes | — | 339 / 501 | 0 / 0 |
| `overlay` · `fragment` (by construction) | yes | lift | 756 / 1,619 | 339 / 654 · 366 / 828 |
| `declarationContext` · `admissionOnly` · `severalBindings` (by construction) | yes | lift | 756 / 1,619 | 670 / 1,471 · 670 / 1,472 · 756 / 1,345 |
| V10: `controls.inactiveValue`, `controls.unsetOnInactive`, router `unsetOnInactive` | yes | lift (M3, R6-A) | 756 / 1,619 | 756 / 1,430 |
| V2 with V3, visible only as `typeConflict` | yes | lift, as twins (M2) | 756 / 1,619 | 756 / 1,590 |
| V18 | no name | inside GA (decision c) | — | — |
| V11 · V12 · V19 · `addressedControl` | yes | keep refused | 756 / 1,683 · 757 / 1,631 · 756 / 1,691 · 756 / 1,662; all four 757 / 1,821 | 756 / 1,619 |
| `ref` without recursion | yes | keep refused; its own unit after §6 | 894 / 1,769 | 756 / 1,619 |
| `union` · `options.terminal` · `controls.injectTo` · `controls.watch` | yes | keep refused | 759 / 1,713 · 756 / 1,718 · 756 / 1,700 · 756 / 1,636 | 756 / 1,619 |
| `gate-loop`, `gate-late-read`, `position-gated-chain` | no | new names | 36 tests have a loop root, 52 a recursion root | — |

Recommendation unchanged: the lifted rows. The figures are those of the probe's loop flag, which was not built on J(F): J1's guard edges, J3, J8's `nullable` clause, X1, X2 and G6's per-unit `derivedWithDefault` can only lower them. 282 tests of scope A carry an `if` gate (counted); how many stay inside is not in the data (open point 2).

## 2. State
Existing state read unchanged: solved, live, stored (the value as written at a slot: installValue.ts:48, 57, 78), holder, holderEntry, holderOp, members (occurrenceTable.ts:68), pos, wasLive, baseFlipAt, inLAt, itemsAt (notifyItems.ts:17), appearedAt, markedAt, initialHeld (columns); items; flipped (recordFlip.ts:18 appends), retiredNow (retireItem.ts:18 appends), sourceTouched and sourceBefore (markSource.ts:24 appends, undone by the journal), appeared, supplied (installValue.ts:41), asides, loadData (form level); FailureSink.causes. `extrasList` is not read by any rule here: it is filled only for a live OBJECT (readExtras.ts:14-25, called from buildOutput.ts:47).

| piece | state | kind | lives in | written by | removed or cleared | journaled |
|---|---|---|---|---|---|---|
| M0 | one GATE occurrence per id(G); value ∈ {T, F, N, ⊥} | instance structure; value: rule state (solved; MODEL 98 keeps it out of σ) | Graph; column solved | compile; decide.ts | value ⊥ at unattach; with its instance | value: yes |
| M0 | one SEL occurrence per unit with q_u > 0; value = a Facts record | same | Graph.selOf, reads = Coord(u); column solved | compile; R4 | with its instance | value: yes |
| M0 | Store_u (key → Facts), Canon_u (sel → Facts) | de-duplication mark | CompiledForm, per unit | R3 at a miss | never | no (pure in the key) |
| M1 | rows at indices ≥ rowBase(T) = T.count + \|T.externals\| of the Graph columns accept, defaults, unset, inactiveValue, hasInactiveValue, formula, reads | de-duplication mark | Graph | R3 at a miss | never | no |
| M1 | row[id] | instance structure | new column | instantiate (= local); R4 for the twins of a gated unit | with its instance | yes |
| M2 | occ(u,τ) for τ ∈ NT(u) = { nodeType(c.kinds) : c ∈ Typed(u) } ∪ { nodeType(static(u)) when reachesStatic(u) } | instance structure | Graph.twinsBefore/After, slot, ntype | compile | — | — |
| M3 | exitAtBase[id], exitBaseAt[id]: the departure setting of x0 | rule state, MODEL 95 item 6, with its stamp | new columns | D10 at the first change since baselineOp (as wasLive, recordFlip.ts:15-18) | superseded when the stamp is older than baselineOp | no (stamp-guarded) |
| M4 | K(p) = (d, c): key[p] gains d; the list `detached` | rule state, MODEL 202; operation scratch | column key; form level | the end of a Solve; D8 appends | key: D8 and unattach; detached: emptied at each Solve's end | key: yes |
| M4 | Graph.wake[t], Graph.flagName[f], Facts.flagCells as lists | instance structure | Graph, Facts | compile | — | — |
| M5 | Facts.requiredNames of the parent; the child holds nothing | part of the M0 record | — | R3 | — | — |
| V18 | Facts.activeGatedBranches; the publisher's warning keys | part of the M0 record; de-duplication mark | Facts; the product runtime's `warningKeys` | R3; the publisher (D18) | keys: with the form runtime | no |
| R2 | Graph.srcReaders[l]; EngineState.guard (createPropagationEngine.ts:40-47 keeps services.context only) | instance structure | Graph; EngineState | compile; mount | — | — |
| R4 | loadInitial: slot → the value the load or a default of the load installed there | operation scratch of a load scope (MODEL 387, 395) | form level | installInitial.ts:39 and writeDefault.ts:32, nothing else: not a formula's result | where protectedSlots is cleared (createForm.ts:33, resetSubtree.ts:82) | undone with the journal |
| R5 | lastFlips = flipped read before applyCommitRules.ts:46 empties it; nextRef for every lifetime; listedOp[ref], arrivedOp[id] | operation scratch; instance structure; marks | form level; EngineState | recordFlip.ts:18; admitLifetime; L1, L2 | emptied at the commit; never; superseded | no |
| R5 | Aside gains (array occurrence, its item list, its member count, and the slot's keptCount and lastBranch) | operation scratch | Form.asides | L4's discard | resolveAsides at the commit; takeBackAside restores all of it (REF bindCandidate.ts:42-44, 70) | as the Aside (journalCall) |
| R6-A | callerMark: the journal position after the caller's input is installed, before the first Solve | operation scratch | form level | the operation, once | with the journal | — |
| R6-A | keptCount[z], z with an ARRAY twin [REF `retainedItemCount`, types.ts:305-306] | rule state, MODEL 84 "position memory", 349 rule 2 | new column | RC (REF/retire/applyDepartureSources/retainDepartureContainers.ts:30-34) · PS1: the value at callerMark, or none (REF restoreSource.ts:18) · writeSource.ts:392 ⌀ injectTo | := none wherever REF calls replaceOwnSource (replaceOwnSource.ts:16) on the slot. The callers are 17 (grep over REF, tests excluded), each a row: INSTALL a (writeSource.ts:185, 186), c (:244, 295), d (:314), e (:342), its omission (:386), a position step (:100), a name step (:139) · an array verb, insert, push or remove (editArray.ts:53) · a reset, at every slot the reset covers (settleInput.ts:338) · a formula's result stored at the slot (advanceDerived.ts:43) · PS2 at the item's own slot (retire.ts:64) · PS1 (restoreSource.ts:17, then :18 writes it) · T0's assertion site (installTerminalSources.ts:40, not reached: L4) · ⌀ injectTo (:391) · ⌀ tuple (editArray/editTuple.ts:94). And L4's replacement (bindCandidate.ts:64) | the commit's writes: no; the clears: with stored's journal |
| R6-A | keptItem[item root] [REF `isRetainedItem`, types.ts:307-308]; only at a slot that has BOTH an OBJECT and an ARRAY twin (REF/createSlot.ts:63-64: `itemChildren`) | rule state: PRUNE reads it, so it decides which item sources exist | new column | W1 and W2 of L5's INSTALL (writeSource.ts:137-138, 222-229 with :419-431) | never reset on the item; ends with the item's instance | with stored |
| R6-A | lastBranch[z] [REF `lastStrategy` = branch] | rule state; read by T0's assertion only | new column | := true at the commit while an OBJECT or ARRAY twin is live at z (REF/retire/installTerminalSources.ts:31-37) | := false at L4's replacement (bindCandidate.ts:66), restored with the Aside | no: written at the commit |
| R6-A | block[r]: the entries at or below a hidden root r, in ORDER; prev: Map<path, entry>; list[ref] | rule state, MODEL 349, with the entry and list identity; block is a function of r's subtree | EngineState | RECOMPUTE at each commit, for the closed sets R_t and O_t only | block: when r stops being a hidden root; prev := the entries of every block; list: at the owner's departure | no |
| R7, R8 | childAt[p]; topoAt; Graph.anyDefault[l] | stamps; instance structure | new column; form level; Graph | recordFlip for parent(x), any parent kind; recordFlip, notifyItems, R4; compile | superseded | no |
| removed | Graph.ownGate, branchGates, gated: readers move to selOf (collectGateChain.ts:12-13, decide.ts:26, isEligible.ts:19-21, reachMembers.ts:58-59, collectGateStart.ts:21-22); EngineState.assembled as the source of a non-live slot | — | — | — | — | — |

Dropped since version 11: the column `opaque` (T0 proves it constant false and asserts it) and the read of `extrasList`. keptCount's readers: the count of an array when it is live again (REF/project.ts:477-483), PS2 (REF/retire.ts:54-63), PRUNE (pruneCapacity.ts:14), an array verb's length max(ext, keptCount) (editArray.ts:31-34, settleInput.ts:365-368).

M1, the reader rule: every reader of an M1 column X (the 41 rows marked M1) reads `X[row[id]]` where it reads `X[local[id]]` today, in a load scope too (installInitial, resetSubtree.ts:56, activate). A unit with q_u = 0 has no SEL and row[id] = local[id] for its whole life. A gated unit keeps the neutral values of addOccurrence.ts:19-23 at index local and one appended row per reached sel. Static consumers (finalize, rankCrossLoops, instantiate's registration of external reads, retireItem.ts:27-33) keep index local, where reads[local] is the union of the candidates' reads and the test is `reads[local].length` in place of `T.formula[i]`.

## 3. Rules
```
R1 ATTACH                                                                                                              (not refuted in round 8; unchanged)
DEFINE A1  a gate g:   att(g) ⇔ ∃ binding G of g: ∀ p ∈ pre(G): att(p) ∧ pass(p)        no test of the liveness of its host, its target or a parent
           (decision (a): REF/solve.ts:392-406 stops only under a terminal ancestor, and a terminal of GA is a leaf; REF/declarations.ts:69-94; an occurrence of a retired item is not attached: isAttached.ts)
       A2  a flag cell f of t:   att(f) ⇔ live(t) ∧ f ∈ Facts(t).flagCells                                         (REF/solve.ts:309-315)
       A3  a derived candidate d of leaf t:   att(d) ⇔ live(t) ∧ Facts(t).derived = d                               (propagate.ts:43 skips a leaf that is not live)
RULE   propagate evaluates x only while att(x).
       unattach(x) [a pop with ¬att(x); x ∈ wake[t] when relive turns t off; D6, D8]:  key[x] := ⊥ (journaled);  a GATE: decide(x, ⊥);  a FLAG: its neutral value (D6);  a leaf: D8.
           The failure x recorded earlier in this operation STAYS: only a normal evaluation of x removes it (REF/settleInput/createFailureTracker.ts:39-47)
       attach(x) [x ∈ wake[t] with att(x) when relive turns t on; D6, D8; a prerequisite turning to pass, reached through J6]:  forcedAt[x] := revision; enqueue(x)
PROVE  MODEL 110, 214, 208, 228. The code differs: activate.ts:16-26 queues every formula whatever its host; R9 keeps that set and A2, A3 decide at the pop.
COST   |wake[t]| per liveness change of t;  O(|pre(G)|) per pop
CHECK  KA1 `x: string, active: context.on`, mount on = false, setContext(on = true): arrivals = [x] (134, 142, 161);   KA2 a throwing inner condition under a failing prerequisite: reports = [] (135; describeGates.ts:30-39)
       KA3 `if a === 2 then x.controls.disabled = throwing`, a = 1: reports = [], flag evaluations 0 (143);   KA4 a hidden box whose child has an own gate that throws: gate evaluations 1, reports 1, arrivals = [] (96, 113)
       KA5 a flag that throws while selected, then is deselected in the same operation: reports = 1 (144)

R2 ONE CONDITION, ONE OCCURRENCE                                                                                       (not refuted in round 8; unchanged)
DEFINE id(G) = (schemaPath, condition shape, resolved host occurrence, rawTarget)   (formInput.ts:64-67; P/settle/solve/utils/selection/bindGate.ts:62 `key`; REF's failure key createFailureTracker.ts:26-30)
       one GATE per id in the template of its host (of its target when rawTarget is set); `then`, `else` and every bound contribution are coordinates (g, negated) of it
       val(g): expression → truthy T, falsy F · literal → T | F · guarded → EngineState.guard(G, value): true T, false F, undefined N, no guard service N · discriminator → T iff the tag value ∈ values, `unreachable` F ·
               ANY shape that throws → N, with its report (REF/solve.ts:558-562; MODEL 228).  The code differs: evaluate.ts:29 returns `!!value` and :33 THREW, read as false by readDecision.ts
       outcomes:  T: every non-negated coordinate passes ·  F: every negated coordinate passes ·  N: none passes ·  ⊥ (unattached): none passes
       reads(G), by shape (bindGate.ts:40-46):  expression: its ReadInputs resolved at the host ·  discriminator: [host/property] ·  guarded ∧ names: [host/name …] ·  guarded ∧ no names: [host]
       rawTarget(G) = target ⇔ perTarget ∧ target ∈ reads(G), else none (bindGate.ts:47-48; perTarget = hasTypeEffect: describeEdge.ts:34).   The input of read j, each case a conjunction:
         (i)   guarded ∧ no names ∧ rawTarget = host:  the stored view of the host, MODEL 156-160 (bindGate.ts:69 `readsStoredHost`; REF/declarations.ts:158-160);  markSource enqueues the guards of Graph.srcReaders
         (ii)  ¬(i) ∧ reads(G)[j] = rawTarget:  the target's admitted source, ⊥ while it is not live (MODEL 162; REF/declarations.ts:139-143)
         (iii) ¬(i) ∧ reads(G)[j] ≠ rawTarget:  solved at the read (MODEL 162)
       the value a guard receives (P/settle/solve/utils/selection/evaluateCondition.ts:78-93):  no names: its one input ·  names: the object { name: input j } over the inputs that are not ⊥, so {} for a host that is not live
       staleness: isStale.ts:17-21 with tuplesAgree.ts:12-14: containers by content, leaves by Object.is, which is REF/decisionFactsAgree.ts:15-35; a rebuilt value of equal content is not stale
       failure: one entry per id; Report {failure, subject gate | guard, host, target iff rawTarget} (operationOutcome.ts:180); order MODEL 432 over current positions, ties in order of first failure
COST   per kind (i) guard reached: Θ(|S_host|) to build and compare the view;  a kind (iii) read of h reads the host's produced output (Ou);  evaluations ≤ |{ g : att ∧ stale }| per layout
CHECK  KC1 a guard returning undefined over then/else facets: selections hold neither (100);   KC2 one throwing `if` with then and else: reports = 1 (100);   KC3 the example of MODEL 164-172: types(p) = ['number'], receipt live (172)
       KC4 two failing item gates, then insert at 0: report order = position order (97);   n items with local tags: evaluations n, Store entries ≤ 2 (12, 117)
       KC5 `if` throwing, then: x default 'T', else: x default 'E'; load {}: x is not admitted, reports 1;   KC6 a guard reached with a rebuilt value of equal content: evaluations 0, values as REF
       KC7 `if` without names, not typing its host, over {a: derived, b: hidden with a kept source}: the guard receives out(h), without b and with a's derived value
       KC8 h: tag derived 'a'; `if` with names [tag], then: { type: 'object', properties: { b: string } }: the guard receives { tag: 'a' } and b is admitted      fails under: kind (i) for a host-typing `if` with names
       KC9 the same `if` on a host that is not live: the guard receives {}, never undefined                               fails under: solved[h] passed for a guard with names

R3 KEY AND STORE                                                                                                       (not refuted in round 8; unchanged)
DEFINE Coord(u) = the distinct (g, negated) over c ∈ C(u), gates(c) and their prerequisites, in total order;  q_u = |Coord(u)|
       σ(i) = (val(m[g]))_{Coord(u)};   sel(i) = { c ∈ C(u) : every G of gates(c) and of its prerequisites is attached and passes };   sole(i) ⇔ |sel(i) ∩ Shapes(u)| = 1   (selectFacets.ts:10-14)
       outcomes of |sel ∩ Shapes|:  0: no declaration-context shape supplies; conjunction facets still do ·  1: that shape supplies facets and kinds ·  ≥ 2: no declaration-context shape supplies facets or kinds (MODEL 110)
       key(i) = (σ(i), sole(i));   Store_u(key) = Canon_u(sel) = Facts(u, sel), frozen, computed once per sel by the existing reducers:
         selections = sel in total order (the object edge.contributions when |cand(u)| = 1 ∧ sel = C(u): describeSchema.ts:19) · facets = selectFacets · (kinds, conflict) = solveKinds(facets, static(u)) ·
         ntype = nodeType of the FIRST typed facet's kinds, of static(u) when none (MODEL 84, 112) · accept = the mask of the solved kinds.   The code differs: compileField.ts:52 takes ntype from the solved kinds; MODEL 112 is the rule, for q_u = 0 too ·
         flags = readStaticFlags · flagCells = the cells of every facet stating a flag expression, per name · default, derived, unset, inactiveValue = the last facet containing the key; a winning `{ value: undefined }` supplies none (MODEL 112; bindFieldRules.ts:28-33) ·
         requiredNames (compileField.ts:65) · admitted = sel ∩ Adm(u) ≠ ∅ · edge = the first candidate with a selected declaration · typedEdge = the candidate of the first typed facet, when ≠ edge (formEngine.ts:41-44) ·
         activeGatedBranches = the groups { schemaPath, branches } with > 1 branch over the selected c that carry `gatedBranch` (P/settle/solve/utils/view/readActiveGatedBranches.ts:33-63); absent when none · row
       G3  equal key ⇒ the same Facts object;  equal sel ⇒ the same Facts object (readingChanges compares with Object.is, operationOutcome.ts:123-124)
       SEL s(i): reads = Coord(u) (an outer gate is an external, registered in extReaders by instantiate and removed by retireItem.ts:27-33);  ranked by finalize on J(F);  q_u = 0: no SEL, Facts = the compile-time record
       Store_u lives with the CompiledForm and is never dropped.  The publisher keeps one effective schema per `selections` identity (in place of one per edge, publishSchemaFields.ts:20-27) and drops them at interactionResets.scope = form (operationOutcome.ts:79-82)
PROVE  MODEL 110, 112, 114, 116; every reducer reads `selections` only, so Facts is a function of sel.
COST   key O(q_u);  lookup O(q_u);  miss O(|C(u)| + mergeCost(sel));  engine merges ≤ Σ_u H_u per compiled form, H_u = |{sel reached}| ≤ min(reached keys, 2·Π_i |A_i|);  publisher merges ≤ (1 + form resets)·Σ_u H_u
CHECK  KK1 n items alternating two selections: Store entries 2, engine merges 2, schema merges 2 (14, 27);   KK2 a unit holding only `else` facets, guard true → undefined: readingChanges ∌ the unit
       KK3 an outer gate retitles x in n items: SEL evaluations n, readingChanges n (101, 116);   KK4 two same-typed shapes both selected: the facets of neither (21, 30, 84, 119, 148);  R form resets over one key: engine merges 1, publisher merges 1 + R
       KK5 x: nullable string first, a context-gated in-field `type: null` overlay; load x = null, enable it: kinds [null], the same ref, departures 0

R4 DISPATCH ON A CHANGED GATE                                                                                          (not refuted in round 8; unchanged)
GIVEN  s popped by propagate;  F = solved[s];  F' = Store_u(key(i))
RULE   F' ≡ F ⇒ verify(s), nothing else.   Otherwise solved[s] := F' (journaled); row[every twin of i] := F'.row (journaled); then, in this order: D2, PROT, D1, the rest:
       ∀ member v of Facts with F.v ≢ F'.v:  ACTION[v], which is: for every row of the generated DEP table (T/gates-tables.generated.md, 110 rows, authored again in U3) whose variable is v's, the row's action.
       a missing row fails the build: ACTION is typed Record<keyof Facts, …> (tsc); T/scripts/gates_tables.py exits 1 on a member outside the map (:100-103), a reader with no authored row (:162), a row with no reader (:165);
       a fact left out of Facts is caught by the script's C lines and by the differential "after a gate-only operation every reading equals a fresh mount's at the same state"
D2  V2 ntype, admitted (23 rows; the 19 compile-only rows hold because kind is fixed per twin):  relive(occ(u,τ)) ∀τ with isEligible(occ(u,τ)) ⇔ F'.admitted ∧ F'.ntype = τ.
    The code differs: isEligible.ts:19-21 (ownGate, branchGates) and isLiveAt.ts:24-27 (first eligible twin); MODEL 112 is the rule
PROT load protection, its own step: inside a load scope, when F.admitted, F.ntype, F.accept or F.derived differs (not only V1), after D2 and before D8 can evaluate, for the twin o that is live:
    owns(o) ⇔ readAccepted under F'.accept of loadInitial[slot(o)] ≠ ⊥;   initialHeld[o] := owns(o) ∧ F'.derived ≠ ⊥;   protectedSlots has slot(o) ⇔ owns(o);   no twin live: neither.
    Never from stored[slot]: a formula's result written into an empty initial place is not initial data (MODEL 395; REF/solve.ts:445-447 `owns`; store.ts:31 writes the result into stored).
    F' ≡ F (a continuing instance): installInitial.ts:42-43, activate.ts:19-24 and resetSubtree.ts:56 decided it at the install, from the installed value and accept[row], formula[row] of Pub (M1)
D1  V1 accept, kinds (27 rows, 1 OUT injectTo):  the live leaf twin: setLeaf(readAccepted(stored)), markChanged;  kinds and isMisfit: reading candidate
D3  V3 conflict:  reading candidate (buildReading.ts:48 hard-codes false);  Report typeConflict {ref, schemaPath of F'.conflict, isNew = ¬Pub.hasTypeConflict} for a live field (operationOutcome.ts:226; MODEL 112)
D4  V4 strategy (4 rows):  no action; fixed per twin while `options.terminal` is refused.      D5  V5 static flags (3 rows):  reading candidate
D6  V6 flag cells (4 rows):  f ∈ F'.cells∖F.cells: attach(f);  f ∈ F.cells∖F'.cells: unattach(f);  reading candidate.   Outcomes of a cell, by Graph.flagName[f] (readDecision.ts:18 reads flagOf[owner] today):
    visible: false ⇒ not visible; true, thrown, unattached ⇒ nothing ·  readOnly, disabled: true ⇒ locked; false, thrown, unattached ⇒ nothing   (MODEL 38, 116, 228; buildReading.ts:51-53 with lists)
D7  V7 default (4 rows):  nothing (MODEL 245); the fill reads defaults[row]
D8  V8 derived (21 rows):  F'.derived ≠ F.derived:  F'.derived ≠ ⊥ ⇒ enqueue(leaf); isStale decides with K(p) = (d, c) (MODEL 202-203).   F'.derived = ⊥ ⇒ setLeaf(readAccepted(stored)), markChanged, leaf ∈ detached.
    At the end of the Solve (propagate.ts:66-76): ∀ p ∈ detached still unbound: key[p] := ⊥ (journaled) (REF/advanceDerived.ts:35-37).   A leaf with formula[row] = null is never evaluated
D9  V9 requiredNames (3 rows):  ∀ name ∈ F.req Δ F'.req: the live twin of childByKey(name), if any, is a reading candidate;   isRequired(child) = Facts(parent).requiredNames ∋ key, read in buildReading.ts:54
D10 V10 exit (1 row):  at the change: exitBaseAt[id] < baselineOp ⇒ exitAtBase[id] := F's setting (unset, inactiveValue, whether it has one), exitBaseAt[id] := operation.  Nothing else here.
    The departure is R6-A's DEPART rows PS4 to PS6 with RD on exitAtBase (stamped since baselineOp) or the current row.  The code differs: findDepartureOwner.ts:25-26 climbs to the nearest ancestor whose CURRENT row has a setting and
    applyDeparture writes one slot; REF/retire/applyDepartureSources.ts:37-67 is the rule
D15 V15 selections, edge, typedEdge (3 rows):  reading candidate; the publisher delivers the schema and binds the row again when edge or typedEdge differ (bindLifetimeRecord.ts:35 runs on entry only: installLifetimeReading.ts:25)
D18 V18 activeGatedBranches (new rows: buildReading, isSameReading, the publisher):  reading candidate.  Delivery, at publication: for every record the publication changed that is live and whose reading has groups, one warning
    MultipleGatedBranchesActive per (record path, group schemaPath) not yet in the runtime's warning keys, only while the error reporter has a consumer: P/settle/publish/utils/warnings/reportActiveGatedBranches.ts:16-35
—   V13 (5 rows) and V19 (12 rows): OUT by G4.   V11, V12, V14, V17: no reader exists and G4 refuses them.   V16: inputs of sel.
COST   per s with F' ≢ F:  |NT(u)| + |{v : differs}| + |F.cells Δ F'.cells| + |F.req Δ F'.req|
CHECK  KD1 gate a `minimum` facet onto derived p after write p ← 99: p = 99, evaluations 0 (9, 32);   KD2 case 163: x = 198;   KD3 detach d: evaluations 0, value = readAccepted(stored); reattach with equal c: evaluations 1 (103, 118, 149)
       KD4 an overlay stating `disabled: true` is selected: readingChanges = [x], evaluations 0 (99);  two selected `visible` expressions, true and false: isVisible = false (175);   KD5 required marks 0, lookups k + 1 (15, 38, 53, 65)
       KD6 a root gate retitles n live children: schemas delivered n, lifetimes ended 0, evaluations 0 (51);   KD7 x.inactiveValue 'A', `if m === 'b' then x.inactiveValue 'B'`; write {m: 'b', on: false}: stored x = 'A'
       KD8 two oneOf branches gated inside themselves by context, both made true: warnings 1; off and on again: 0 more;   KD9 x: `if flag then {string, derived "D"} else {number}`; mount {flag: true, x: 'init'}; load {flag: true, x: 'loaded'}: x = 'loaded'
       KD10 box: inactiveValue {a: 'P'} at x0, a gate removes that setting in the operation that hides box and its child a: stored a = 'P'
       KD11 f: default true; x: ['string','null'], derived `../f ? 'B' : 'A'`; a fragment active on f adds type string to x; mount {}: x = 'B'      fails under: protection read from stored
       KD12 f selects only x's derived declaration (no kind, no admission change); from a state with f = false, load {f: true, x: 'loaded'}: x = 'loaded'      fails under: protection run only under V1

R5 LIFETIMES FROM FLIPS, AND THE INSTALL
GIVEN  lastFlips;  wasLive (recordFlip.ts:15-18);  retiredNow;  the began and ended item roots of a verb or a whole write (the inputs of diffLifetimes today)
DEFINE Dep = { x ∈ lastFlips, a field : wasLive[x] ∧ ¬live[x] };   Arr = { x ∈ lastFlips, a field : ¬wasLive[x] ∧ live[x] };   wasLive = live: in neither
       R_D = ancestor-minimal(Dep ∪ ended item roots ∪ replaced subtrees) in Pub's tree (the root's parent is a sentinel);   R_A = ancestor-minimal(Arr ∪ began item roots) in t's tree
L1  departures = ONE preorder walk of Pub's tree (Pub.childRefs) from R_D in Pub layout order, each ref once (listedOp), each with the original of its previous address (operationOutcome.ts:86-99)
L2  arrivals = ONE preorder walk of t's tree from R_A in new layout order over every live node below a root, emitting a node iff it held no ref in Pub (arrivedOp per node, never per root)
L3  every admission takes a fresh ref: nextRef++ for every lifetime, the form graph's fields and the root included; rootRef reads the root's current ref.
    The code differs: admitLifetime.ts:14 (ref = id) and createPropagationEngine.ts:48 (root 0); MODEL 100 and formEngine.ts:10-12 are the rule. Without a gate the refs given at mount equal today's
L4  a node type change at one address = D2 turning occ(u,τ) off and occ(u,τ') on: τ and its subtree in Dep, τ' in Arr with a fresh ref.  admitInstance(τ'), by held = the holder at operation entry:
      held = τ': takeBackAside ·  held = −1 ∧ |NT(u)| = 1: nothing ·  held = −1 ∧ |NT(u)| > 1: the slot is τ''s, with what is stored at and below it (MODEL 84 "a supplied portion at a never-held address belongs to its first
      admitted field"; REF bindCandidate.ts:33-40 sets the node type and replaces nothing) ·
      held ≥ 0 ∧ held ≠ τ': the discard below for every twin, τ' included, and τ''s own slot unless this operation supplied it (admitInstance.ts:35-38; bindCandidate.ts:42-72); keptCount := none and lastBranch := false at the slot (§2)
    discard(an OBJECT twin o) clears exactly the slots z of o's descendants with (stored[z] ≠ ⊥ ∨ holder[z] ≥ 0) ∧ z ∉ supplied: stored := ⊥, holder := −1, recorded in the Aside (setAside.ts:24-42)
    discard(an ARRAY twin o): the Aside records (o, items[o], members[o]); items[o] := [] and setMembers(o, 0), both journaled; setAside(item root, true) for every recorded item; NO retireItem here: retireItem.ts:15-35 neither pops the list nor
      can be undone before freeRetired.ts:9-17, so resolveAsides retires the recorded items at the commit, and takeBackAside (held = τ' again in the same operation) restores the list, the count and the slots
    the twins of an occurrence are m[twinsBefore[l] ∪ twinsAfter[l]], at the root and at an item root too; admitInstance.ts:30-34 reads the parent's childByKey, absent at both
L5  INSTALL: every install is REF/writeSource.ts (read whole: the path part :52-151, `replace` :161-361, `omit` :370-410, `retainOutOfExtentItems` :419-431; REF/writeSource/clearArrayMembership.ts whole).  REF binds one template to
    an address, so a write names the declared children of EVERY twin of the slot (installInitial.ts:80-81 and installValue.ts:83-88 reach every twin of a key today).  No install discards a twin's descendants because another twin is live;
    only L4 does.  "before" = the reading of the slot's field at the entry of the step; the fill and merge modes are today's (:170-174, 179-185, 262, 330-339, 351) and "ordinary" = neither of them nor a departure.
    INSTALL(z, v), by cases in this order; each sets keptCount[z] := none:
    a :178-187 a terminal or opaque slot: ⌀ in GA (G4; T0)
    b :204-231 z has an OBJECT and an ARRAY twin:  v an array ∧ the live value before was a record ∧ ordinary: each declared name's child that was not live before and whose key the previous record had: INSTALL(child, ⊥), each other: omit ·
        v no array: ordinary ∧ ( the live value before was an array ∨ the field before was a live LEAF ) → clearMembership;  otherwise W2: keptItem := true on every item at a position < ext ·   then c or e
    c :232-238 z has an ARRAY twin ∧ ( no OBJECT twin ∨ v is an array ∨ ( v is no record ∧ ( the field before was an array ∨ ( it had no container type ∧ own(z) is an array ) ) ) ):
        v an array (:241-287): own := [], ext := |v|; for each place p < max(prefix, |v|): the existing instance is kept when p < |v| ∨ p ≥ the old ext, else a fresh one; INSTALL(item, v[p]) when p < |v|; the items at or past that bound leave the list ·
        else (:288-299): ordinary ∧ no OBJECT twin → clearMembership;  own := v, ext := ⊥
    d :302-318 z declares no name: own := v (a record at an object-typed reading loses its undefined entries; an array at an array-typed reading is copied)
    e :320-361 otherwise: own := v when v is no record, else the undeclared keys of v with defined values.  Then, ordinary, for each declared name's child:
        the key is an own property of v, ALSO with value undefined → INSTALL(child, v[name]) ·  absent ∧ the live value before was a record with that own key ∧ the child was not live before → INSTALL(child, ⊥) ·  absent otherwise → omit(child)
    omit(c) :370-410:  c was live before as the same instance ∨ c has no reading before ∨ the write is at a field that was a live LEAF (:189, 378) → own(c) := ⊥, and for a slot with an ARRAY twin clearMembership, an array-only slot stopping here ·
        otherwise c is untouched (the layer of :389-398 ⌀ injectTo) ·  then omit every child slot of c, named and positional
    clearMembership (clearArrayMembership.ts, whole): every item leaves the list (a prefix place ⌀ tuple); ext := ⊥.     W2 (:229 with :419-431): as in b.
    a write below z (:62-150), per step down:  a position step ⇔ z has an ARRAY twin ∧ the token is a canonical index p ∧ ( no declared name equals it ∨ the field before was an array ∨ ( no container type before ∧ own is an array ) ):
        own := [] when it was no array, ext := max(ext, p + 1), keptCount := none when either changed, the missing instances from min(|items|, the old ext) to p created (:96-134) ·
        a name step: own no record → W1: keptItem := true on every item at a position < ext that was not live before (:137-138), then own := {} (:139) ·  then INSTALL at the target (:150).
    The code differs: isNamed.ts:18 tests `supplied !== undefined` on installValue.ts:85's readOwnKey, where e tests the own key; REF is the rule.
    suspensions = resumptions = ∅ (G1: no checkpoint is diagnostic);  reloads and relocations as today
PROVE  MODEL 84, 100, 278-281, 289; an off-and-on inside one operation leaves wasLive = live.
COST   Θ(s_off + s_on) + O(x log x), x = |R_D| + |R_A|, + Σ_{ℓ ∈ departures} depth(ℓ) + Σ_{retired items} |T_item| + Tw (§4)
CHECK  KL1 a discriminator switches /v from string to number: departures 1, arrivals 1, new ref ≠ old (1, 24, 114, 124);   KL2 close the root by a context gate and open it: the whole tree departs, then arrives under a new rootRef (104, 121, 173)
       KL3 write('/', {arr: [], flag: false}) over {arr: [{x: 'a'}], flag: true, box gated by flag}: every ref once, previous-layout preorder (122, 150, 166, 167);   KL4 push({on: false, c: 'x'}) where a default sets `on`: arrivals ∋ c (123, 151);  one walk for nested tops (107)
       KL5 {mode: 'str', v: {a: 'kept'}}; write /v ← 'ok'; write mode ← 'obj': /v/a absent (111, 141, 160): e's omit clears a because the write is at a live LEAF;   KL6 box: {x gated off} with a dormant string twin; load {box: {x: 'kept'}}; write box ← 7; enable x: x = 'kept' (omit leaves a hidden child)
       KL7 a root and an item root whose type one `if` switches: no throw, lists as KL1 for the subtree;   KL8 write /v ← 'a', /v ← 'b' with an object twin holding no source: slots visited per write = the twin's declared children, one level
       KL9 v: `if mode === 'arr' then {x: string}[] else string`; mount {mode: 'arr', v: [{x: 'kept'}]}; write mode ← 'str'; write mode ← 'arr': v = [], no freed occurrence is revived; arr → str → arr inside one operation: v = [{x: 'kept'}]
       KL10 box: {x: string active on}; mount {on: false, box: {x: 'A'}}; write('/box', {x: undefined}): stored x = ⊥ and R6-A lists no /box/x      fails under: `named` by value ≠ undefined
       KL11 v: by context either {a: string} or string; mount with the string selected and never the object; write /v ← {a: 'x'} while v is a live string: stored[v/a] = 'x', own(v) = {}, and root lists /v/a = 'x' at once
            fails under: version 11's discard at a live LEAF twin (codex, round 8).  The product discards it: "Product differs" 7

R6-A THE INACTIVE LISTING AS A FUNCTION OF THE COMMITTED STATE, AND THE DEPARTURE      (orderPolicy = layout; the product's record bookkeeping is parked: appendix R6-B)
GIVEN  the committed state t, after DEPART and PRUNE;  every address slot z ≠ root that exists in it, with its unit instance i
DEFINE the members REF/readReferenceInactiveSources.ts:18 reads of a path's committed reading (one reading per path), each from the state of §2:
 record   = a non-null object whose prototype is Object.prototype or null (REF/isRecord.ts:8-11, whole); an array, a Date, a Map and a class instance are not records
 live(z)  [isLive]  ⇔ some twin of z is live (column live)
 nt(z)    [nodeType, REF/project.ts:371-377]  = Facts(i).ntype of R3, whatever the liveness:  the node type (REF/readNodeType.ts, whole: null dropped, integer as number, more than one kind `union`, none `null`) of the FIRST typing
          contribution of sel in total order, the base declaration at its own order (project.ts:181-189, 223-234, 296-302); with none, of the static kinds (:373-374; REF/readStaticAddressKinds.ts, whole).
          REF selects facets and typing contributions for every field, live or not (project.ts:163-176, 196-234)
 strat(z) [keptStrategy, project.ts:388-390]  ≠ terminal for every z of GA (REF/compileSchema.ts:318-342 with G4; installTerminalSources.ts:31-37 writes `branch` only), so the test at :29 is constant
 exists(z) [the reading survives REF/settleInput/refreshSources.ts:23-35, whole]  ⇔ z is the slot of a declared name of an existing parent ∨ z is the slot of an item in items[o] after PRUNE
 own(z)   [slot.raw], from stored[z] alone:  z's unit declares names (in any twin) ∧ stored[z] is a record → { k: stored[z][k] } over its own enumerable keys k that are no declared child name of any twin of z and whose value is not
          undefined (INSTALL e, writeSource.ts:320-327) ·  otherwise stored[z]
 ext(z)   [slot.itemCount]:  members[o] when z has an ARRAY twin o ∧ stored[z] is an array ·  else ⊥.  Written by INSTALL c, a position step, an array verb (REF/editArray.ts:53: the new item count), PS1; every other own-source write gives ⊥
 kept(z)  [keptSource of a reading that is not live = keptSource(slot, false) on the committed sources: refreshSources.ts:26-32; REF/keptSource.ts:12-28, whole; :14 opaque ⌀ T0; project.ts:439-440 ⌀ options.terminal], by cases:
   K2 stored[z] is an array ∧ ext(z) ≠ ⊥    → [ whole(the slot of items[o][p]) : p < ext(z) ]           (:15-21; in GA every place below ext has an item instance, G6 refuses `tuple` and `bareArray`, so no raw extra is read)
   K3 otherwise                             → own(z)                                                    (:22)
   whole(c) [keptSource(child, true), :22-28]:  K2 as above ·  own(c) no record → own(c) ·  else { …own(c), name: whole(child) } over EVERY declared child slot of c, a child with whole = ⊥ left out; the keys after own's,
            in the unit's declared name order (formInput.ts:236; REF/createSlot.ts:65-66, whole: `template.properties`; open point 5 is the run that compares the two orders)
LIST   Listed_t = the existing slots that pass E1 ∧ E2 ∧ E3, decided in ascending order of path length (:14-16), so an ancestor before what is below it:
 E1 ¬live(z) ∧ kept(z) ≠ ⊥                                                                                              (:20; a virtual node ⌀ virtualGroup)
 E2 ¬( kept(z) is a record ∧ nt(z) ∈ {object, array} )         a branch record is scaffolding for the sources below it      (:23-30; a union ⌀ G5)
 E3 ¬covered(z);  covered(z) ⇔ ∃ a proper ancestor a ≠ root, a ∈ Listed_t:  kept(a) is a record  ∨  ( kept(a) is an array ∧ the token of path(z) just below a is a canonical index < |kept(a)| )      (:31-44, 46-47)
 entry(z) = (path(z), kept(z)).  So: a hidden array with a source is ONE entry holding the whole array and no entry below its length; a hidden object is no entry and each kept source below it is one; a record at a leaf-typed address is one
 entry and hides what is below it; a Date or a Map at an object-typed address is an entry and hides nothing
BLOCK  a hidden root r = an existing slot with ¬live(r) ∧ live(parent(r)).  block_t(r) = [ entry(z) : z ∈ Listed_t, z at or below r ] in ORDER.  It is a function of the state of r's subtree ALONE: every proper ancestor of r is
       live, and a live slot is neither listed (E1) nor covers (E3).  Every listed slot lies in exactly one block (J3: below a hidden slot nothing is live)
OWNER  list_t(a), for every live lifetime a = ⊕ over the child slots c of a, in layout order:  list_t(c) when live(c) ·  block_t(c) otherwise.   This is [ entry(z) : z ∈ Listed_t ∧ path(a) a proper prefix of path(z) ]: the nearest live
       ancestor of z and every live ancestor above it list the entry (MODEL 349; formEngine.ts:327 "its own and its descendants'"; P/settle/publish/utils/record/publishInactiveRecords.ts:64-71).  A root that is not live: no list.
       P findInactiveSourceOwner.ts:16-70, read whole, as far as it picks the owner:
 FO1 :23 below a terminal source → none: ⌀ in GA (G4) ·  FO2 :33-37 the owner = the first live host met climbing = the nearest live ancestor ·
 FO3 :36 the climb ends at a missing parent record before a live host → none: no counterpart; with a live root every chain reaches a live host (J3) ·  FO4 :50-60, 64-65 inside the length of a hidden array → none: E3 ·
 FO5 :39-49, 66-68 the retained-extent tests decide WHETHER a source beyond an array's length is listed, by the product's retention marks: here the item exists or not after PRUNE (exists, E1) ·  FO6 :69 otherwise the owner
ORDER  the layout preorder of the entries' addresses in t: an ancestor before what is below it, names in the unit's declared name order (formInput.ts:236), positions ascending; OWNER's concatenation yields it.  History-free.
       formEngine.ts:331: "@returns The entries in address order".  The product's order is the insertion order of its source map (publishInactiveRecords.ts:44) and differs: KO1, KO2.  REF's own map is in path-length order (:14-16)
IDENT  prev: path → the entry of the last publication.  entry_t(path) = prev(path) ⇔ prev(path) exists ∧ sameValue(prev(path).value, kept(z));  otherwise a NEW frozen { path, value }, arrays and plain objects copied and frozen
       at every level, any other value by identity (P/settle/publish/utils/record/reuseInactiveEntry.ts:14-23, freezeValueCopy.ts:13-21).  Every new block of a commit is compared with the prev of BEFORE the commit; then prev := the entries of
       all blocks: a path that is covered or not listed forgets its entry.  (The product also remembers a masked entry, publishInactiveRecords.ts:59-62: not reachable in GA, one slot per path.)
       sameValue (P/utils/compute/sameValue.ts:10-45, whole), by cases:  S1 :10 identical by === (so −0 and 0) ∨ both NaN → equal ·  S2 :12-19 either null, either not an object, or one an array and the other not → unequal ·
       S3 :20-25 two arrays: equal ⇔ equal length ∧ every element equal (a hole reads undefined) ·  S4 :26-33 two non-arrays: unequal when the prototypes differ or the prototype is neither Object.prototype nor null ·
       S5 :34-44 unequal when the counts of own enumerable keys differ, a key differs at the same index (key order counts) or a value is unequal ·  S6 :45 otherwise equal
       list identity (reuseInactiveList.ts:10-21):  empty → the shared empty list when a list existed, else none ·  equal length ∧ the same entry object at every index → the previous list ·  else a new frozen list
       inactiveChanges_t = { a ∈ L_Pub ∩ L_t : list_t(a) ≢ list_Pub(a) };  an arrival is never in it (operationOutcome.ts:65-69, 126)
RECOMPUTE at the commit, after PRUNE.  Nothing is patched: a block or a list is either kept whole or computed again whole from its definition, over two closed sets.
 inputs, each with every writer (table LST, generated like DEP by T/scripts/gates_tables.py from the engine's source and authored again in U6 with "the slot it puts in Trig"; the script fails on a writer site without a row):
   stored[z] (own, kept): 10 direct writes and 15 calls of setStored, each paired with markSource → sourceTouched ·  items[o], members[o] (exists, ext, K2): 4 and 3 direct writes, 5 calls of setMembers, 5 of notifyItems → itemsAt;
   PRUNE's retirements ·  pos (path): 5 writes → the moved item roots ·  live (hidden root, E1): 7 writes → lastFlips ·  solved at a SEL (nt, E2): R4 with F.ntype ≢ F'.ntype → the unit instance's slot ·
   declared names and twins: static ·  prev: written here only.     (counts: grep over N/propagation, tests excluded, of `form.<column>[…] =`, journalWrite(form, form.<column>, and the helper's call sites)
 Trig = the slots those writers name in this operation.   top_t(z) = the highest slot at or above z that is not live in t (found by climbing while the parent is not live).
 R_t  = { top_t(z) : z ∈ Trig ∧ ¬live_t(z) } ∪ { top_t(x) : x ∈ Dep } ∪ { c : c a child slot of x, ¬live_t(c), x ∈ Arr ∨ (x ∈ Trig ∧ live_t(x) ∧ its path changed) } ∪ the hidden child slots of every live item root a verb moved, found by one walk
        of the moved items' live subtrees.      block[r] is computed again for r ∈ R_t, each by one top-down pass over r's subtree (LIST, IDENT); the blocks of slots at or below a member of R_t ∪ Arr that are no hidden roots of t are dropped
 O_t  = computed deepest first: seed = { the live parent of r : r ∈ R_t or r's block was dropped } ∪ Arr ∪ { a live p whose child slots or their order changed: childAt[p] = operation ∨ itemsAt[p] = operation };
        each member's list is computed again by OWNER and compared by list identity; when it differs from list_Pub (always for a member of Arr), its live parent joins O_t.  Every other list and block is unchanged BY CONSTRUCTION:
        a block's inputs lie in its subtree and none is in Trig; a list's inputs are its child slots, their liveness, and their lists and blocks
 mount: Trig = every slot: one full pass
DEPART at the commit, in place of applyCommitRules' source part, in REF's order (REF/retire.ts:44-77, read :40-80; REF/settleInput.ts:656-679).  Decision (a): each row states REF; where the product acts otherwise, see "Product differs"
 T0  retire.ts:44 (installTerminalSources.ts:14-46, whole): lastBranch[z] := true while an OBJECT or ARRAY twin is live at z.  REF sets `isOpaque` for a live field that cannot branch on a slot with lastStrategy = branch (project.ts:403-408).
     In this rule that state cannot occur: a LEAF twin becomes live at a slot a container held only through L4, which sets lastBranch := false, and takeBackAside restores true only with the container live again.
     The commit ASSERTS ¬( a LEAF twin live at z ∧ lastBranch[z] ) and fails the operation with the internal error `opaque-in-GA` otherwise; no value is staged.  K1, INSTALL a are ⌀ by it; KI19 checks REF never sets the flag either
 PS1 retire.ts:46-47 (restoreMiddleSources.ts:14-37 and restoreSource.ts:12-53, both whole; MODEL 349 rule 1): only when some lifetime was live in a completed solution of this operation and is live neither at x0 nor at the commit (:24-26).
     For every slot of such a lifetime (:31-33), with c = its state at callerMark, or nothing when the slot did not exist then:  stored := c's and ext := c's (:17) ·  keptCount := c's (:18) ·  holder := c's (:19), −1 for nothing ·
     for a slot with an ARRAY twin, items := the caller's list, each position holding the current instance when it is the same instance as the caller's and the caller's instance otherwise (:21-34, 43-53); nothing: the empty list ·
     for a slot with an OBJECT and an ARRAY twin, the named child slots likewise (:30-33).   The code differs: applyCommitRules.ts:30-40 restores stored only; REF is the rule
 PS2 retire.ts:49-65, for every live field, automatic writes on or off: an item root with stored = ⊥, at a position below max(ext, keptCount) of its array, whose solved types hold none of null, object, array (REF/isArrayLeaf.ts:8-14, whole): stored := null
 PS3 retire.ts:66-68: automatic writes off, or no baseline: PS4 to RC do not run
 PS4 applyDepartureSources.ts:37-40: departing = live at x0 and not now, visited parent first
 PS5 :41-54 the decision of a departing field:  own (RD on exitAtBase) when it is not `none` ·  else its departing parent's decision: a value ⇒ { value: its part at the field's last token } ·  `retained` ⇒ `retained` ·
     else the form option unsetOnInactive ⇒ { value: ⊥ } ·  else `none`.    REF/retire/applyDepartureSources/ownDeparture.ts:19-46, whole, has RD's three outcomes: no setting and no resolver → none; unset → { value: ⊥ };
     a defined resolved value → { value }; else `retained` with a setting, none without; and a child takes a part only from a parent that wrote (:47-54)
 PS6 :55-66 a decision with a value v (⊥ included): INSTALL(z, v) of L5 as a departure (`preserveChildSources`, before = the field's reading of x0), which changes exactly this:  b: always W2, never clearMembership ·
     c, v an array: EVERY existing item instance is skipped, with or without a source (:276), and stays in the list; a place below max(prefix, |v|) with no instance gets one, installed by an ordinary INSTALL when p < |v| (:277-283) ·
     c, v no array: no clearMembership ·  e: NO child is touched (:343): each departing child has its own decision by PS5, a child not live at x0 keeps its source (MODEL 349 rule 2)
 RC  :68 when PS6 wrote anything (retainDepartureContainers.ts:11-44, whole), over every field, deepest first:  keeps(f) ⇔ own(f) ≠ ⊥ ∨ some child keeps (:38-42).  For a field PS6 wrote, with
     itemsMode ⇔ own is an array ∨ ( ARRAY twin ∧ no OBJECT twin ) ∨ ( own = ⊥ ∧ the field was an array at x0 ) (:21-25):  for each item child at position p that keeps, when itemsMode ∧ ¬( own ≠ ⊥ ∧ own is no array ) (:28-29) ∧ ext ≤ p (⊥ as 0, :30):
     keptCount := max(keptCount, p + 1)
 PRUNE settleInput.ts:671 (pruneCapacity.ts:9-21, whole), at EVERY commit, after DEPART and before the committed readings are refreshed (:673-679): at every slot with an ARRAY twin, each item at a position ≥ max(ext, keptCount, prefix)
     without keptItem is retired with its sources.  So: after a scalar or other non-array value at an array-only slot, every item is gone; after ⊥, the items up to the last one that keeps a source stay
 RD  the own decision, P/settle/commit/utils/controls/readDeparture.ts:26-142, three outcomes { value } | `retained` (null) | `none` (undefined):  :58-63 unset true, or a true exit expression (evaluateCommitPredicate.ts:28-34: its reads on x0's
     output and context) ⇒ { value: ⊥ } ·  :64-70 its throw: Report exitPolicy, go on ·  :75-105 each registered resolver of the ref, in order: a defined result replaces the earlier one; a cyclic one is refused; a throw: Report resolver ·
     :106 a result ⇒ { value } ·  :107-137 else inactiveValue, a literal or a resolver: a defined copy ⇒ { value }; a cyclic one ⇒ `retained`; a throw: Report resolver ·  :141 else `retained` when the field has an own setting, `none` otherwise.
     The handler context is read OUTSIDE the try (:81, :114): its throw is an internal failure with no Report, not reachable while the departing field is live at x0 ·  a copy copies arrays and plain objects only; any other value is passed by
     identity (P/settle/utils/writes/copyCallerInput.ts:65; both read by the verifier of gates-v9-check-2.md, not by me)
PROVE  MODEL 349, 84, 100, 355, 356; decision (a): the listing and the departure are REF's functions; the proof of the engine-state mapping is KI0a, and of RECOMPUTE's closed sets KI0c.
COST   Dx and Li of §4
CHECK  KI0a after every operation of the differential, mount included, for every live a: list_t(a) = one full pass of REF/readReferenceInactiveSources over the committed readings, filtered to the paths strictly below a and put in ORDER; values deep-equal      fails under: a wrong case of own, kept, exists, E1-E3
       KI0b on every operation of the differential, per live node: the SET of (path, value) of the product's `inactiveValues` equals list_t(a)'s, except on the forms of "Product differs", which are listed with both sets; an entry object is the same as at the previous publication exactly where the product's is.  Order is not compared
       KI0c after every operation: every block and every list, as objects, equal what one full pass from the previous publication's prev gives      fails under: a writer missing from LST, a member missing from R_t or O_t
       KO1 x, y: string, each `active: context.on`; mount {} with on = false; write y ← 'B'; write x ← 'A':  layout gives root [/x, /y]; the product gives [/y, /x], y's record being inserted first (closeSettlement.ts:42-47; publishInactiveRecords.ts:44).  Expected by reading only
       KO2 t: default 'o'; v: `if t === 'o' then {a: string, default 'D', active: context.on} else string`; w: string, `active: context.on`; mount {t: 'o', v: {a: 'x'}, w: 'W'} with on = true; load {w: 'W'}; on ← false:  layout gives root [/v/a, /w];
           the product gives [/w, /v/a]: the record of /v/a is deleted in the first Solve and set again by a later fill, and its layers are applied one after the other (gates-v9-check-1.md §3; operation.ts:270, 371, 396-408; closeSettlement.ts:28).  Expected by reading only
       KI1 hide live /box/x = 'A': inactiveChanges ∋ root, box (3); readmit a box holding a retained x: box ∈ arrivals ∖ inactiveChanges (50, 62)                                                                      OWNER, list identity
       KI2 arr: [{g: false, x: 'keep'}], then clear | pop | remove(0) | a whole write []: the lists of root and arr drop /arr/0/x (137, 152);  KI3 remove(0) before an item holding an inactive x: its entry is at the new path, a new object (106, 126, 170)      E1, IDENT, R_t's moved items
       KI4 arr hidden with [{x: 1}]; write /arr/0/x ← 2: root's /arr entry holds [{x: 2}], a new object (158);   KI5 an off-and-on flip, a hidden branch whose source is an empty object: inactiveChanges = [] (128); carriers (108, 129)      K2, E2
       KI7 arr gated by context with unsetOnInactive, its item an object whose x is already inactive; mount [{x: 'keep'}]; close arr: keptCount = 1, /arr/0/x stays listed, alone                               PS5, PS6, RC, PRUNE, E3
       KI10 box: {x: active on}; mount {on: false, box: {x: 'keep'}}: root lists /box/x and not /box      E2 with nt from the first typing contribution, not from holder
       KI11 v: active on, `if mode === 'arr' then string[] else {a}`; mount {on: false, v: ['A']}: the list holds /v = ['A']      K2 at a slot never held
       KI12 box: active on {a: string}; mount {on: true, box: ['misfit']}; on ← false: the list holds /box = ['misfit']      K3, ext = ⊥ with no ARRAY twin
       KI13 two items each holding a hidden x = 'k'; remove(0): the entry at /arr/0/x is the SAME object as before the verb (IDENT is by path, against the prev of before the commit)      fails under: identity by slot
       KI14 v: active on, `if mode === 'obj' then {a} else string`; mount {on: false, mode: 'str', v: {a: 'x', k: 1}}: own(v) = {k: 1} from stored[v], nt(v) = string, so root lists /v = {k: 1} and E3 hides /v/a      fails under: own from extrasList (antigravity 1, form 1)
       KI15 a hidden array of one item that declares n absent properties, one write below it: its block is computed once, n declared children visited; a commit that touches nothing in that hidden subtree visits none of it
       KI16 arr: {x: string active ../../g}[] with inactiveValue 'gone', gated by context; mount {g: false, arr: [{x: 'keep'}]}; close arr: own = 'gone', keptCount none, the item is retired by PRUNE, root lists [/arr = 'gone'] and no /arr/0/x      PS6 c, RC :29, PRUNE
       KI17 arr of two existing items, item 1 with stored ⊥, inactiveValue ['n0', 'n1']; close arr: item 1 is NOT installed (it exists), the departing items take 'n0' and 'n1' only through PS5      PS6 c :276
       KI18 p: active on, type object with no declared name; mount {on: true, p: new Date(0)}; on ← false: root lists /p with that Date (not a record, so E2 does not skip it)      fails under: record as any non-array object
       KI19 REF's `isOpaque` logged at every commit of the differential's GA forms: never set; the engine's assertion `opaque-in-GA` never fires      fails under: a REF path that sets the flag where L4 did not run
       KI20 arr: active on {a: string}[]; mount {on: false, arr: [{a: 'x', k: 1}]}: root lists /arr = [{k: 1, a: 'x'}]      fails under: own from extrasList (antigravity 1, form 2)
       KI21 root > box: active context.show {x: string, never active}; mount {box: {x: 'k'}} with show = false; show ← true: box arrives and list(box) = [/box/x], the SAME entry object root lists      fails under: lists built only where an entry changes (codex 2); box ∈ Arr ⊆ O_t
       KI22 v: active on, `if mode === 'obj' then {x: active g} else string`; mount {on: true, g: false, mode: 'obj', v: {x: 'keep'}}; write /v ← 'hello'; on ← false; mode ← 'str'; write('/', {v: {k: 1}}): root lists /v = {k: 1} and no /v/x
            fails under: descendants decided again only on a change of membership or length (antigravity 2); v ∈ Trig, its whole block is computed again
       KI23 h live object ancestors over a hidden v, `if m then {n hidden strings} else string`, object selected; select string: each of the h lists goes from n entries to 1; visits counted = n + Σ_h (children + n + 1)      Li's owner term (codex 4)
       KI24 arr: active on {x: active ../../g}[], unsetOnInactive; mount {on: true, g: false, arr: [{x: 'keep'}]}; on ← false (keptCount 1); on ← true; insert(0, {}): keptCount none, ext 2      keptCount's clear at a verb (antigravity 4)
       KI25 v inactive at x0 and last held by its object twin; a reaction admits its string twin and a second reaction hides v in the same operation: holder[v] is the object twin again, and an array slot's item list is the caller's      PS1 (antigravity 3)

R7 READING CANDIDATES AND CHILD LISTS                                                                                 (not refuted in round 8; unchanged)
DEFINE Cand = collectChanged's set with every touched slot mapped to the live twin at that slot ∪ the candidates of D1, D3, D5, D6, D9, D15, D18 ∪ ChildDirty.   The code differs: collectChanged.ts:24 adds the slot's first occurrence; MODEL 126 is the rule
       ChildDirty = { parent(x) : x ∈ Dep ∪ Arr }, an array parent included;   childRefs(p) is rebuilt ⇔ (kind[p] = ARRAY ∧ itemsAt[p] = operation) ∨ childAt[p] = operation
       (buildReading.ts:60 tests itemsAt for an array and `!form.flipped.length` for the rest today);   readingChanges = { a ∈ Cand ∩ L_Pub ∩ L_t : buildReading(a) ≢ Pub(a) } in new layout order
COST   |Cand|, each built even when equal, + Σ_{p ∈ ChildDirty} |declared children(p)|
CHECK  KR1 n unconditional children and x gated by context, open x: arrivals 1, Pub[root].childRefs has n + 1 entries, child-list work = declared children(root), counted;   KR2 box ∈ readingChanges with childRefs [c] (165);   KR3 the object twin's source
       KR4 arr of items whose root is `if m then string else {a}`; flip m: childRefs(arr) holds the new twins' refs, none departed

R8 THE DEFAULT FILL UNDER GATES                                                                                        (not refuted in round 8; unchanged)
DEFINE P = { p ∈ appeared : appearedAt[p] = op ∧ markedAt[p] ≠ op ∧ Graph.anyDefault[p] }   (fillWaitingDefaults.ts:45-61, with anyDefault in place of the test at :49-50);  a field that did not appear is never pending (MODEL 245)
       candidate(p) ⇔ live(p) ∧ defaults[row] ≠ ⊥ ∧ its place is empty ∧ the proposal is effective (readCandidacy);   what depends on a gate, by the DEP rows: V7 (4 rows) defaults[row] · V1 accept[row] · V8 formula[row], reads[row]
       reach: collectGateStart.ts:18-23 and pushGates (reachMembers.ts:53-60) push m[selOf] of the field and of each ancestor in place of ownGate and branchGates;  reachMembers.ts:46 follows reads[local] for a SEL and a GATE, and reads[row] for a leaf
       with formula[row] ≠ null;  the reads[local] of a GATE are R2's reads(G), never empty: a guard's `names` children, else its host h (whose children reachMembers.ts:43 then follows)
RULE   every row reads at the pass (action "nothing" at the gate change);  the fill state is rebuilt when P grew (fillWaitingDefaults.ts:55-61) or topoAt > the revision it was built at;  the order of ready defaults is compareMergeOrder, unchanged
PROVE  MODEL 245-253, 397.
COST   per rebuild |P| · reach (one search per pending field, buildFillState.ts:25-26);  each fill runs a Solve, counted apart
CHECK  KF1 cases 58, 73: waiting pairs added in the growth = n · q;   KF2 `if a === 'y' then x.default 'D'`: load {a: 'y'} gives x = 'D', load {a: 'x'} leaves x absent;   KF3 fill order a[0], a[1], b[0], b[1] (95)
       KF4 x: default 1 and a context-gated title overlay; mount, clear x, flip the title gate: x stays empty;   KF5 pending p whose unit's SEL holds a gate reading pending q: p waits on q
       KF6 h: `if` without names, then: b default 'B'; properties arr: {a: default 'go'}[], b: p = h/b waits on the pending a of each item

R9 MOUNT                                                                                                               (not refuted in round 8; unchanged since version 10)
RULE   allocateForm;  instantiate every occurrence of the form's graph, dormant twins and branches, GATE, SEL and FLAG included (the owner's decision for GA);  row := local;  installInitial by L5, recording loadInitial;  enqueue every GATE and SEL
       and the formulas and flags of ungated units (the set of activate.ts today); att is tested at the pop, the cells and formulas of gated units are attached by D6 and D8;
[v9]   first Solve (PROT decides protection from loadInitial);  commit;  arrivals = L2 from the root;
[v10]  the listing is R6-A's LIST, one full pass over the mounted state (a declared field the data omits holds no source, so E1 lists nothing for it)
CHECK  KM1 createForm({}, {on: true}) with x gated by context.on: x is live (161);  a root with k gated-off children: gate evaluations k (43, 71)
       KM2 {show: false, box: {a: 'kept'}}, box gated by show: root's inactive list ∋ /box/a; open: a = 'kept' (159);   KM3 b dormant branches of s fields: occurrences allocated = N_decl, reported against Θ(s + b + k) (17, 22, 98, 112, 115)
```

## 4. Cost
```
terms    F = forced: by the model, by an immutable contract value, by an owner's decision, or by the reference's observable content;  O = owed: an index named in §2 with its writers would avoid the visit;
         M = the work of the mechanism specified here, not a lower bound for every implementation.   Every term counts what the specified pass VISITS; no bound below the pass is claimed.
E    Σ_{layouts} Σ_{x reached} (1 + |reads(x)|) + Σ_{evaluated} evalCost(x)        F: MODEL 212, 216-220; in GA an occurrence is evaluated at most once per layout; a guard's and a resolver's running time is its author's
Gd   Σ_{kind (i) guards reached} |S_host|                                          F: MODEL 156-160
Ky   Σ_{s reached} q_u + Σ_{Miss} (|C(u)| + mergeCost(sel))                        F per reached instance, also when F' ≡ F; misses ≤ Σ_u H_u per compiled form
Dp   Σ_{s: F' ≢ F} (|NT(u)| + |Δ members| + |Δ cells| + |Δ req|)                   F
Rv   Σ_{containers x that flip} |declared children(x)|                             F: Ω(live children);  O: declared − live (allocation at first admission)
Lf   s_off + s_on + x log x + Σ_{ℓ ∈ departures} depth(ℓ) + Σ_{retired items} |T_item|      F; the depth term is an upper bound
Tw   Σ_{admissions with held ≥ 0 ∧ held ≠ τ'} |declared subtrees of the twins| + Σ_{whole installs} |declared children of every twin, one level, and what omit descends|      F: Ω(sources discarded or named);  O: declared − stored
Ou   Σ_{a ∈ A_out} w(a)                                                             F: A_out = the ancestors of changed occurrences whose output differs, and the host of every kind (iii) read of a host
Rd   |Cand| + Σ_{p ∈ ChildDirty} |declared children(p)|                             F: every candidate's reading is built; Ω(live children(p));  O: declared − live
Dx   per commit:  |lastFlips| (T0, PS1's test, PS4) + |live item roots in Trig| (PS2) + Σ_{slots of PS1's lifetimes} (1 + |items|) + Σ_{departing} (1 + |resolvers| + the size of its install) + RC + PRUNE.
     RC, as REF runs it, visits EVERY field when PS6 wrote anything, and PRUNE every array at every commit.  Specified here over the same results with these visits:
     RC: the fields PS6 wrote, their item children and, per child, its subtree until a source is found (keeps) ·  PRUNE: the arrays whose ext, keptCount or items changed in this operation (itemsAt, sourceTouched, RC).
     F: the written fields and the retired items.  M: keeps' walk below an item
Li   per commit after mount, the visits of RECOMPUTE:
     |Trig| + Σ_{z ∈ Trig ∪ Dep} (the climb to top_t(z)) + Σ_{moved items} |its live subtree| + Σ_{x ∈ Arr} |child slots(x)|                                             finding R_t
   + Σ_{r ∈ R_t} ( |sub_t(r)| + asm(r) + Σ_{entries of block_t(r)} |kept| )            sub_t(r) = the existing slots at or below r; asm = every declared child slot whole() visits, the absent ones included; |kept| pays sameValue and,
                                                                                        when unequal, the frozen copy, each Θ(size)
   + Σ_{a ∈ O_t} ( |child slots(a)| + |list_Pub(a)| + |list_t(a)| )                     one concatenation and one identity comparison per owner computed again
     F: a changed entry, its frozen value and a changed list are immutable contract values, and every live ancestor of a changed entry holds a changed list: Σ over those owners of |list_t(a)|.
     M: |sub_t(r)| for a block of which one slot changed; |list_Pub(a)|; the child-slot walks.  O: asm's absent children.  No term in the number of all slots, all sources or all owners.
     h live ancestors over a hidden slot whose n listed children become one entry: n + Σ_h (children + n + 1), which is Ω(h·n) (KI23), counted.
     Mount: one full pass, Θ(Σ_{hidden roots} (|sub| + asm + Σ |kept|) + Σ_{a live} (|child slots(a)| + |list_t(a)|)).
     The product spends its whole source map per publication and size × depth per changed value (shareUnchangedEntries.ts:18, 22, 33; gates-v9-check-3.md); R6-A calls neither
Fl   |P| · reach per rebuild of the fill state                                       O: one search, O(|V_dep| + |E_dep| + |P|·|E_dep|/w);  F: Ω(waiting pairs added)
C1 an operation in which some val(g) changes     W = E + Gd + Ky + Dp + Rv + Lf + Tw + Ou + Rd + Dx + Li, + Fl per rebuild when defaults fill
C2 an operation in which no val(g) changes        W = today's write + |srcReaders(z)| re-checks (F) + Gd + Tw's install part + Li + PRUNE's part of Dx + the Lf of what the write itself retires;  Ky = Dp = Rv = 0.   A form without gates: every added term is 0
C3 an array verb under gates                      W = today's verb (T/array-cost-bounds.md) + Θ(|T_item|) per created item (O above its live part) + E and Ky of the item's gates and SELs + its external reads registered (F) + Li, whose moved-item term is the verb's
C4 mount                                          W = Θ(N_decl + |data|) (O: Θ(N_live + g_elig + k)) + E + Ky + Θ(N_live) + Li's full pass
width after mount, all of it named:  Rv, Rd, Tw (declared children or subtrees; the O parts), asm (O), |sub_t(r)| and keeps (M), Gd (F), Ou (F)
```

## 5. Coverage of the 178 cases
| covered by | cases |
|---|---|
| R1 attach · R2 condition | 96, 113, 134, 135, 142, 143, 144 · 12, 68, 91, 97, 100, 117, 172 |
| R3 key and store | 11, 13, 14, 21, 27-31, 52, 64, 84, 101, 116, 119, 148 |
| R4 dispatch | 9, 10, 15, 32, 36, 38, 51, 53, 65, 67, 99, 103, 118, 149, 163, 168, 175, 177 |
| R5 lifetimes and install | 1, 2, 24, 57, 104, 107, 111, 114, 121-124, 141, 150, 151, 160, 166, 167, 173 |
| R6-A listing and departure | 3, 26, 50, 62, 106, 108, 126, 128, 129, 137, 152, 158, 170 |
| R7 · R8 · R9 | 165 · 16, 39, 55, 58, 69, 73, 92, 95, 109, 110, 133, 169 · 17, 22, 43, 71, 98, 112, 115, 139, 156, 159, 161 |
| §4 cost terms | 7, 8, 34, 35, 37, 44, 45, 47, 60, 75, 76, 78, 82, 83, 85, 88, 89, 93, 176 |
| §1 class (J(F), G7) | 174, 178 |
| outside GA, `gate-loop` (GB) | 5, 18, 23, 41, 48, 49, 54, 59, 61, 66, 79, 80, 86, 90 |
| outside GA (GB): `gate-late-read` · `ref` recursion · suspension, checkpoints, budgets | 87 · 40, 72, 155 · 4, 6, 33, 42, 56, 70, 81 |
| outside GA: `options.terminal` · `controls.injectTo` · `containerDefault` | 63, 125, 136, 145 · 74, 140, 147 · 131, 132 |
| outside GA: `virtualGroup` · `addressedControl` · either | 25, 46, 77, 105, 127, 153, 171 · 94, 102 · 20, 130 |
| outside GA: `controls.resetInteraction` · `options.omitEmpty` · `union` or `array` by G5 | 157 · 120 · 19, 138, 146, 154, 162, 164 |

125 inside under orderPolicy = layout, 53 outside, none uncovered; under product all 178 are refused. The 13 cases of R6-A are covered as sets and identities; a case row whose expectation fixes an order among several entries is judged by ORDER, and one whose expectation is the product's on a form of "Product differs" is judged by REF (not counted: no case row was re-read for either). Round-8 forms: codex 1 → orderPolicy; 2 → KI21; 3 → KL11; 4 → KI23 and Li; antigravity 1 → KI14, KI20; 2 → KI22; 3 → KI25; 4 → KI24.

## 6. Build order
U1 and U6 do not start before the owner sets orderPolicy; U2 to U5 do not depend on it. Before any unit: the differential generator produces GA gate forms (every `if` with `names`) and compares each operation with REF, its readings and its inactive listing, and with the product's `inactiveValues` as sets per owner; the expected value of each GA case row is confirmed by a run on the product (T/gates-cases.md:1). Units U1 to U8 unblock 0 product test files: the engine answers `gate` while hasGate(F) until U7, and the router refuses until U9.

| unit | stage | change | PASS, each a check that can fail | leaves refused |
|---|---|---|---|---|
| U1 | contract (after the owner's decision) | `orderPolicy: 'layout' \| 'product'`, a compile option fixed by the entries, not by a form; under layout: formEngine.ts:328-329 becomes "one entry object per listed path, the same object while an entry is listed at that path at consecutive publications with equal values" (IDENT; publishInactiveRecords.ts:57-58), and :331 "in address order" is defined by ORDER; in both: formInput.ts:289-292: the guard's value by R2, and undefined, a throw or no guard select neither; formEngine.ts:41-46 live candidate, same sel ⇒ same `selections`; operationOutcome.ts:86-99, 65-69; rootRef (formEngine.ts:335). Members added: `ContributionInput.gatedBranch?`, `SchemaSite.activeGatedBranches?`; the three new names | tsc over the four stages; the suites of the 4,368 roots on the new path unchanged; with orderPolicy = product every root with a gate still answers `gate` | everything |
| U2 | blueprintInput | `names` of a guarded condition (required by G1); a guard builder for MountServices.guard; `gatedBranch` by readActiveGatedBranches.ts:17-52 | on the generator's forms the guard equals the product's evaluateCondition on the same value; `names` equal the product's ifNames; `gatedBranch` groups equal the product's | everything |
| U3 | propagation, compile | units, twins (M2), GATE and SEL (M0), J(F), G1 to G7, the static columns of §2, the readers of ownGate/branchGates/gated moved to selOf | KG1 to KG7; over the 900 loop-free and 868 undetermined schema hashes: the counts per refusal name and per family X1, X2 (the recount of §1); the 49 loop roots give `gate-loop`, the 54 recursion roots `ref`; an ungated form compiles to the same columns as before, except ntype under KK5's rule; gates_tables.py exits 0 with its rows authored again | the engine still answers `gate` |
| U4 | propagation, solve | R1 to R4 with M0, M1, M4, M5, V18, loadInitial | differential on values, outputs, Reading members and reports: 0 disagreements; KA, KC, KK, KD; the 48 case rows of R1 to R4; evaluation counts of the ungated differential unchanged | the same |
| U5 | propagation, lists and install | R5 with L5's INSTALL, R7 | differential on sources after every write, on departures, arrivals and their order, readingChanges, childRefs; KL, KR; the 20 case rows | the same |
| U6 | propagation, commit and listing (after the owner's decision; layout only) | R6-A: own, kept, exists, LIST, BLOCK, OWNER, ORDER, IDENT, RECOMPUTE with the table LST; DEPART T0 to PRUNE with callerMark, keptCount, keptItem, lastBranch; D10 with M3 | KI0a, KI0b and KI0c on every operation and at mount; KI1 to KI5, KI7, KI10 to KI25, KD7, KD10; KO1, KO2 and every form of "Product differs" run on the product and on REF, their observations recorded; gates_tables.py exits 0 on LST; the 13 case rows of R6-A and case 177 | the same |
| U7 | propagation, react and mount | R8, R9; the hasGate guard removed under layout | KF, KM; the 23 case rows; the whole differential: 0 disagreements; relive visits, lifetimes ended and started and re-checks equal across forms of 64, 256 and 1,024 fields; Li's visits per operation equal across those widths for one hidden write outside any wide hidden subtree | §1's names only |
| U8 | publish | a step for inactiveChanges in outcomeSteps.ts; one schema per `selections` identity; reports for gate, guard, typeConflict, exitPolicy, resolver (publishOutcomeReports.ts:27 throws today); the row bound again when edge or typedEdge differ; D18's delivery | the records and warnings after publication equal the product's on the generator's forms, inactive lists as sets; KK1's schema merges; KD8; case rows 27, 51 | §1's names only |
| U9 | entries and router | orderPolicy passed as the owner set it; the guard passed (attachEngineBinding.ts:17); the resolvers passed (runEngineOperation.ts:23 passes `resolvers: []`); the router lifts `unsetOnInactive` and routes the new names to the product | under layout: of the 2,560 tests of scope A, at most 1,619 and, after U3's recount, a stated certain number run on the contract path; each passes or is listed with its first differing observation, an inactive list's order and a form of "Product differs" among them; every refused root carries a name of §1 | §1's names |

## 7. Class GB
```
GB(F) ⇔ hasGate(F) ∧ G4 ∧ … ∧ G6 ∧ ¬(G1 ∧ G2 ∧ G3 ∧ G7): a loop component (REF's, and the families X1, X2 until J is made exact), a late outer read, a recursive reference, or an owed position read
state added:  Susp (lifetimes kept at a diagnostic checkpoint, MODEL 96) · a register per loop member (decision E) · charge counts (MODEL 224) · L, the instances live in any completed solution (inLAt) · instance components for the joint ranking
rules added:  G1' and G2' of T/gates-bounds-v5.md:71-75 · B7 and B8 (:76-78) · the run of a loop with direct gates undecided and suppressed and overlay gates contributing nothing (MODEL 222) · the joint ranking over the joint condensation of
              the outer graph and every template · recursion: allocation at first admission with the lineage budget (MODEL 287-301) · the commit of a failed first Solve (MODEL 345) ·
              the four owed classes of position reads (T/position-readers-rule-v7.md:3): a reader inside an item of the same array, inside an item of another array (both `position-reader-inside`), a container or
              undeclared-key target (`position-container`), feedback through a position read (`position-feeds-items`)
reused unchanged:  R1 · R2 · R3 with the store, SEL and the rows · the ACTION table of R4 · L3, L4, L5 · R6-A · R7 · R8 · M0 to M5 · J(F) as the relation whose components are the loops
changed:  a SEL inside a component is swept, not popped once per layout · L1 and L2 read liveness from the state and from Susp · R9 allocates at first admission · O4 of T/gates-bounds-v5.md:89 is settled by a run
```

## Appendix: R6-B, parked (orderPolicy = product)
The exact reproduction of the product's listing order (its source map and every edit of it) is specified as far as version 9's R6 (T/gates-rule-v9.md) read together with T/gates-v9-check-1.md, -2.md and -3.md,
which correct about fifteen of its rows (two reaction layers with their own rollback, lifetime identity and itemMembership, the template rewritten after each Solve, the provenance log, forceLoad on list verbs).
Until it is specified and reviewed, orderPolicy = product keeps every form with a gate refused; no state, rule or check of this document depends on it.

## Product differs from the reference (each with the observable and its check; the differential against the product expects a difference exactly here)
1. Order inside an inactive list: the product's is the insertion order of its source map; layout's is ORDER. Observable: the index of entries in `inactiveValues`. Check: KO1, KO2.
2. An array departure value: the product installs a place whose record is missing and skips a place that has a record (P installRawSource.ts:270); REF skips every existing item instance (writeSource.ts:276). Observable: the source of an existing empty place after the departure, and the array's value when it is live again. Check: KI17.
3. A scalar or other non-array departure value on an array-only address: the product discards no item (P installRawSource.ts:160-166) and lists what its retention marks keep; REF raises no count (retainDepartureContainers.ts:29) and PRUNE retires every item. Observable: the entries below the array after the departure, and the item sources when it is live again. Check: KI16.
4. An item a departure creates: in the product it keeps only its undeclared keys (the early return at P installRawSource.ts:123, per gates-v10-check.md); in REF it takes its value by an ordinary install (writeSource.ts:277-283). Observable: the declared children of such an item. Check: KI17 with a third value.
5. The count kept across a departure: the product drops `retainedItemCount` and keeps `itemBindingCount` at a departure install (P withOwnSource.ts:28-35, per gates-v10-check.md); REF clears keptCount at PS6 and raises it in RC. Observable: the length of the array when it is live again. Check: KI7 followed by reopening.
6. A source beyond a hidden array's length: the product lists it only when its marks say so (FO5); REF lists every item source that survives PRUNE. Observable: expected equal sets, except where 3 applies. Check: KI0b.
7. A record written at a slot whose live twin is a LEAF and that has an OBJECT twin: the product discards the object twin's descendants at the write (P installTerminalSource.ts:26-34); REF stores the named children (writeSource.ts:320-350). Observable: immediately after the write, /v/a in the inactive list and its source; a later switch to the object twin can hide it. Check: KL11.
8. PS1: the product's engine path restores the stored source only (applyCommitRules.ts:30-40 is the new engine's; the product's own restore is R6-B material); REF restores the holder's node type and an array's item list too. Observable: the node type a later admission meets and the array's items. Check: KI25.
Items 2 to 5 and 7 are expected by reading only; U5 and U6 run each on both and record what is observed.

## Changes to parts not refuted in round 8
- Section 1, one line `[v12]`: under orderPolicy = product a form with a gate keeps today's refusal. Forced by codex 1 and the coordinator's decision 1. The counting paragraph and §5 say the figures are under layout.
- R1, R2, R3, R4, R7, R8, R9: none. R9 keeps its `[v9]` and `[v10]` lines.

## Findings not taken, and instructions not followed as worded
- Round 8: none not taken. Codex 2 and 4 and antigravity 2 are taken by replacing MAINT with RECOMPUTE (decision 3's first way): blocks and lists are computed whole over closed sets, so no patch rule can miss a case; their corrections to the patch rule (OwnerDelta, Down's third clause) have no line to land on, and their forms are KI21, KI22, KI23.
- Version 10's "the entries … that no nearer live owner between takes" stays unwritten (publishInactiveRecords.ts:64-71; formEngine.ts:327).
- Version 11 held `opaque` as a column. Version 12 drops it: T0 derives from L4, a rule of this document, that the writer's condition cannot hold, and turns it into an assertion with a named internal error, so no staged value is left for a builder to choose. `lastBranch` stays for the assertion. KI19 checks REF.

## MODEL sentences owed
- MODEL 110, 214: a gate is evaluated wherever its prerequisites hold, whatever the liveness of its host, target or parent, except under a terminal ancestor (REF/solve.ts:392-406, 540-551; declarations.ts:69-94).
- MODEL 156, 162: which read a condition makes is decided by its `names` too: an `if` with names reads its named children's outputs and never the stored host view (P bindGate.ts:40-48, 69; evaluateCondition.ts:78-93).
- MODEL 220: "a reading that is a new object with equal content evaluates the decision again": REF/decisionFactsAgree.ts:15-35 and tuplesAgree.ts:12-14 hold the result.
- MODEL 432, 228: a recorded failure stays until its occurrence evaluates normally (REF/settleInput/createFailureTracker.ts:39-47).
- MODEL 202-208: a live field that ends a Solve with no selected formula forgets its key (REF/advanceDerived.ts:35-37).
- MODEL 349, 351: which retained sources are entries (a hidden array whole, a branch record none, a covered path none: REF/readReferenceInactiveSources.ts:20-44), that every live ancestor lists them, the order inside a list, the identity of an entry, and that a non-array departure value on an array ends its items (pruneCapacity.ts:12-19 with retainDepartureContainers.ts:29).
- MODEL 278-281: a record written at a live leaf of an address that also declares names installs the named children (REF/writeSource.ts:320-350), and an omitted hidden child is cleared when the write is at a live leaf (:189, 378).
- MODEL 349 rule 1: the restore of a middle-solution field covers the holder's node type and an array's item list (REF restoreSource.ts:17-34).
- MODEL 222: a whole-host `if` that admits a field below its host is a loop of one member (REF/declarations.ts:143-152, components.ts:92-110).
- MODEL has no sentence for the warning of more than one gated oneOf branch (P reportActiveGatedBranches.ts:11-36).

## Sweeps (run again where the text changed: section 2, L4, L5, R6-A, section 4's Dx and Li)
- swept: (ii) state, 20 rows checked, 2 removed (`opaque`; the read of `extrasList`), 2 added (callerMark; block with prev and list), 2 changed (keptCount: its clear sites are now the closed list of REF's 17 callers of replaceOwnSource, each mapped to a row or a ⌀ with its name; lastBranch: read by the assertion only), 1 extended (the Aside).
- swept: (v) rules that clear, retire or replace, 9 checked: L4's four cases (the never-held case no longer discards: bindCandidate.ts:33-40), INSTALL b, c, e, omit, clearMembership, W1, W2, PS1's item list, PRUNE; 3 corrected (L4 never-held, L5's discard removed, PS1).
- swept: (vi) values with more than two outcomes, 9 checked: INSTALL (5 cases, b with 2 and c with 2), e's three key cases, omit (2), a step below (2), own (2), kept (2), RD (3), PS5 (5), PS1's restored members (5); 2 corrected (own, PS1), 3 new (e's key cases, omit, the step below).
- swept: (vii) functions reproduced. Read whole by me this round: REF/writeSource.ts (:52-151 completed, with :161-361, :370-410, :419-431 from version 11), writeSource/clearArrayMembership.ts, retire/restoreMiddleSources.ts, its restoreSource.ts (:12-53), isArrayLeaf.ts, retire/applyDepartureSources/ownDeparture.ts; and the lines editArray.ts:28-56, settleInput.ts:326-340, 362-370. Read whole in version 11 and still reproduced: readReferenceInactiveSources, keptSource, isRecord, replaceOwnSource, readNodeType, readStaticAddressKinds, createSlot, refreshSources, pruneCapacity, installTerminalSources, applyDepartureSources, retainDepartureContainers, bindCandidate, P sameValue, findInactiveSourceOwner, publishInactiveRecords. Read in part, with the lines: REF/project.ts :137-312, 352-448, 470-520, 596-660; REF/retire.ts :40-80; REF/settleInput.ts :253, 326-340, 362-370, 644-700; REF/editArray.ts :28-56. Not read, one line each, and what rests on it: the caller of bindCandidate (KI19 checks it; no row rests on it) · REF compileSchema's order of `template.properties` and `staticNodeTypes` (open point 5) · REF shouldUnsetOnDeparture, resolveInactiveSource, readDepartureSettings (RD states the product's readDeparture; open point 6 is the run that compares) · the fill and merge branches' helpers mergeValue and fillMissing (today's modes, unchanged). No † in R5 or R6-A.
- swept: (viii) definitions by cases against the reference's own split, line by line: 13 checked: INSTALL a-e (writeSource.ts:178, 204, 232, 302, 320), e's child loop (:344-359), omit (:376-409), the step below (:86-143), clearMembership, own (:320-327), kept K2, K3 (keptSource.ts:15-21, 22), E1-E3, PS1 (restoreMiddleSources.ts:24-36; restoreSource.ts:17-34, 43-53), PS2 (retire.ts:54-63; isArrayLeaf.ts:9-13), PS5 (ownDeparture.ts:25-45), RC, PRUNE; 4 corrected (own, PS1, PS2's predicate, L5), 4 new (e's loop, omit, the step below, clearMembership).
- swept: (iii) cost, Dx and Li only: Li is rewritten as RECOMPUTE's visits with the owner term codex 4 asked for; Dx gains PS1's slots and items; each term is marked F, O or M.
- Not swept again (text unchanged since version 11): (i) outside the lines newly cited, (iv).

## Open points (none leaves a builder a choice: each is a decision of the owner or a run that confirms a stated rule)
1. The owner sets orderPolicy (the coordinator asks). Until then U1 and U6 wait. KO1 and KO2 state the difference; one run of each on the product confirms their product side.
2. The counts of §1 on J(F): how many of the 282 `if` tests and of the other served tests stay inside, and the sizes of X1 and X2: U3's compile and REF's components() over the 900 + 868 schema hashes (KG2).
3. KI19: that REF never sets `isOpaque` on a GA form (its caller of bindCandidate is not read). The rule is fixed either way: the engine asserts. A REF run that sets the flag is a refutation of T0's proof and is reported, not patched by a builder.
4. Closed by reading (decision 2): L5 follows REF; the product's difference is "Product differs" 7 with KL11.
5. That the engine's declared name order (formInput.ts:236) equals REF's `template.properties` order, and that static(u) equals REF's readStaticAddressKinds. The rule is the engine's order and static(u). Run: KI0a with key order compared on a hidden array whose item has two properties declared by different contributions; the differential's nodeType member on fields with no typing contribution.
6. PS1's walk and PS2's predicate are closed by reading. Left: RD states the product's readDeparture, and REF's three helpers behind ownDeparture are not read. Run: the differential's sources after departures with unset, a resolver, an inactiveValue and the form option, compared with REF.
7. First-Solve budgets other than a loop's (array expansion 64, candidate rebinding 64) cannot exhaust in GA: a form at each guard's edge, as T/gates-bounds-v5.md:112 requires.
8. What a budget error in the fill leaves in lastFlips and exitBaseAt after the rollback is assumed net: an operation with a default-budget error, its lists compared with REF.
9. The expected values of the 125 GA case rows are the reviewers' claims until run on the product (T/gates-cases.md:1); cases 108 and 129 disagree on carriers and R6-A takes REF's function.
