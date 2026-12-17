# Position reads, rule version 7: class P1a only (formal; converged in review round 6)

Round 4 refuted P1 on six points, three of them on container targets. A count of the product's tests and documents (79 expression lines with a numeric position, 46 files, lower bounds) gives: reader outside every array, scalar target, no feedback: about 50 lines in about 30 files, and the only shape of the differential generator; reader inside an item of the same array: about 15 lines; inside an item of another array: 3 to 4; container or undeclared-key target: at most 5; feedback: 2 to 3. Version 5 states only the first class, with the corrected formulas of round 4. Every other class stays refused by name.

```
CLASS P1a (decided at compile; everything else is refused by name)
  (i)    every r ∈ rd(c) is a node of the outer graph:  graph(r) = graph(c)                 (round 4: a reader inside another array's item is not P1a)
  (ii)   q, the target, is a declared scalar leaf, or the item itself when the items are scalars;  no remaining steps (ρ = ∅)
  (iii)  Reach(c) ∩ ⋃ { nodes(T) : T any item template of the form } = ∅  in the joint template graph
         (round 6: a cell whose reader feeds an item of ANY array needs the joint ranking; such a form is refused `position-feeds-items`)
  (iv)   as today: no array on the chain has omitTrailingEmpty, a terminal option or a gate;  `watch` and `injectTo` stay refused (readContributionFeature.ts:20-21)
  readers admitted:  derived values, the flags visible / readOnly / disabled, context calls: all bind through bindExpression.ts:19 → resolveRead
  flush point:  the entry of solve/utils/propagate.ts, before the heap is popped (every input phase and every reaction passes it);  pending cells are kept in a dirty list, never found by a scan
  refusal names:  `position-reader-inside` (i),  `position-container` (ii),  `position-feeds-items` (iii; it covers a loop through a position read)

GIVEN
  t                 index of a solved state
  a                 = /A_1/k_1/π_1/…/A_m/k_m/π_m        k_j ∈ ℕ;  π_j (j < m) ends at the array A_{j+1};  the templates on the chain include every prefix template of a tuple
  chain_t(a)        I_1 fixed by the owner of the read;  o_j = items_t(I_j)[k_j] or ⊥;  I_{j+1} = occurrence at π_j in o_j or ⊥;  q_t = occurrence at π_m in o_m (o_m when π_m = ∅), or ⊥
  pub_t(o)          the value buildOutput places for child o in its parent's output (output, placeholder or absent), by one function extracted from
                    buildOutput.ts:34-39 (array child) and 52-59 (object child) and called by buildOutput itself
  F_t, at           the form's published output;  JSON pointer lookup
  c = c(I_1, a)     one cell per (I_1, a);  val_t(c);  chain(c) = the stored (I_2..I_m, q) of its last resolution (journaled)
  ext_t(o)          registrations at an occurrence (form.extReaders)
  watch_t(I)        position-indexed map k ↦ cells at an array instance (new; journaled)
  pending(c)        ∈ {1..m} ∪ {∞}, the lowest level whose membership changed since the last flush (operation scratch)

DEFINE
  R1   val_t(c) := at(F_t, a);     evaluation:  ⊥ if q_t = ⊥, else pub_t(q_t)
  R2   c ∉ Fields;  c ∉ changed_t ∪ commit_t ∪ notify_t ∪ loop reports;  no budget charge;  no load protection;
       its own branch in propagate (never evaluate, setLeaf, readView, markChanged);  live_t(c) = live_t(I_1);  enqueued at creation and at every rebind
  R3   ∀t ∀c ∀o :  c ∈ ext_t(o) ⇔ o = q_t(a_c)
  R4   ∀t ∀c ∀j ≤ m ∀I :  c ∈ watch_t(I)[k_j] ⇔ I = I_j(t) ≠ ⊥                             (holds after each flush)
       Δ(I) := positions whose occupant an assignment of items(I) changed
       notify(I, Δ) :  for k ∈ Δ (or the keys of watch(I), whichever is smaller), c ∈ watch(I)[k] at level j :  pending(c) := min(pending(c), j)
       flush :  after all membership assignments of an input phase and before propagation starts:  for each c with pending(c) < ∞ :  rebind(c, pending(c));  pending(c) := ∞
       rebind(c, j) :  from chain(c) drop watch at levels > j and ext at q;  resolve from level j;  store chain(c);  register;  enqueue(c)       (journaled)
       notify is called once by each statement that assigns items(I):  insertItem.ts:58, removeItem.ts:42, installValue.ts:87-98, installInitial.ts:48-62, shiftTemplates.ts:26
       instantiate.ts:66 and createForm.ts:58 create an empty list;  undoEntry.ts:17 and rollback.ts:55,73 restore items, ext, watch, chain from the journal and call no notify
  R5   staleness of readers:  the existing rule (isStale.ts:13-16, tuplesAgree.ts:10-13), unchanged;  val(c) is replaced and rd(c) enqueued when the existing sameness test says different
  R6   rank(c) := max( lateBase, 1 + max{ rank(v) : v a node of a template on c's chain } ),  computed after rankCrossLoops;
       then the condensation of the outer graph is ranked again downstream of c:  for every edge u → v between components reachable from c,  rank(v) > rank(u),  whole components moved together
       (round 5, both reviewers: z = (/r ?? 0) + 1 with r = /A/0/p must rank after r)

PROVE
  C    ∀t :  val_t(c) = at(F_t, a)
        (1) F_t is assembled by buildOutput from pub of each child;  q is a scalar, so at(F_t, a) = pub_t(q_t) when the chain resolves and every container between o_m and q
            is present in its parent's output;  when one is absent or not a container, q is not live or its output is ⊥, so pub_t(q_t) = ⊥ = at(F_t, a)
        (2) pub_t(q) ≠ pub_{t-1}(q) with the same q  ⇒  q's output or liveness changed  ⇒  setLeaf or relive calls enqueueReaders(q) ∋ c
        (3) q_t ≠ q_{t-1}  ⇒  an assignment of some items(I_j) changed position k_j  ⇒  notify, flush, rebind, enqueue(c)
        (4) c is evaluated after q by R6, and before its readers
  Δ    pre-edit extent n :  insert(k) [k, n]   remove(k) [k, n-1]   push {n}   pop {n-1} (∅ at n = 0)   clear [0, n-1]   update(k) ∅
       load, reset, whole write n → n' :  { k < max(n, n') : occupant differs }
  W_leaf(o)     = |ext_t(o) ∩ Cells| · E + Σ_{c ∈ ext_t(o), val changed} |rd_stale(c)|;      E = 1 enqueue + 1 evaluation + 3 journal entries (solved, changedAt, verifiedAt)
                = 0 when no cell is registered at o
  W_member(I,Δ) = min(|Δ|, |keys(watch_t(I))|) + Σ_{c rebound} ( (2 (m - j) + 3) journal entries + (m - j + 1) array steps + |π_j..π_m| string steps + E ) + Σ_{c rebound, val changed} |rd_stale(c)|
                = O(1) when watch_t(I) is empty
       a notification is charged per assignment (insertItem and shiftTemplates both notify on a tuple shift);  a rebind is charged once, at the flush
       no term in n, in |Fields|, or in cells outside Δ;  the verbs' own cost (list copy, renumbering) is unchanged and not counted here
  T(m) m inserts at 0, read positions p_1..p_R of one array, extent n_0 before :
       T(m) = Σ_{assignments} min(|Δ|, |keys(watch)|) + Σ_{i=1..m} |{ j : p_j ≤ n_0 + i - 1 }| · (4 + |π| + E) + Σ rd_stale

CHECK (counts a run evaluates; each an equality)
  Q1   leaf write at o with no cell, n = 1,024 :  cell enqueues 0;  watch lookups 0;  reader evaluations 0
  Q2   push, no watched position = n :  rebinds 0.   One cell at k = n :  rebinds 1;  cell evaluations 1
  Q3   insert(k) :  rebinds = |{ c ∈ watch(I)[p] : k ≤ p ≤ n }| = cell evaluations;  reader evaluations = |{ r : stale(r) by the existing rule }|
  Q4   whole write or load n → n' < n :  rebinds = cells at positions whose occupant differs;  cells at p ≥ n' read ⊥
  Q5   a of 1,000 items, outer r reads /a/0/b/1/c :  insert into a[500].b : watch lookups 1, rebinds 0;  insert(0) into a[0].b : rebinds 1;  insert(0) into a : rebinds 1 from level 1
  Q6   A of non-nullable strings, r = (/A/0 === null), load {A:[null]} :  r = true
  Q7   tuple A with two object prefix templates each declaring p, load [{p:10},{p:20}], outer r reads /A/1/p, insert {p:30} at 0 :  r reads 10
  Q8   the generator's shape, sum = (/a0/0/p0 ?? 0) + 1 :  runarr seeds 1, 3, 5, 8 run on the contract path with 0 disagreements
  Q9   after an operation undone by the journal :  ext, watch, chain equal those before;  after a failed first Solve :  R3 and R4 hold in the kept state
  Q10  a form outside P1a (reader inside an item; container target; feedback) :  refused with its name, served by the product

COUNTEREXAMPLE (the form of a refutation)
  a form F inside P1a, a sequence σ and a t with val_t(c) ≠ at(F_t, a);  a step of PROVE C that does not follow;  a count above its formula;  a form the class test admits that needs more than these rules
```

Convergence: round 6, Antigravity "P1a NOT REFUTED"; Codex refuted only the class condition (iii) and wrote (iii') as above, choosing R6 as written; with (iii') neither refutes. Both rejected the alternative statement of R6 (an order-only predecessor edge), each with a form on which the existing ranking places the cell before the item's target.
