import Checks.Recurrence.Inject.Overlap

namespace Checks.Recurrence.Inject.FieldOrder

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence

variable {N I : Type} [DecidableEq N] [DecidableEq I]
  (g : Derived.Schema N) (s : Derived.State N)
  (sources : List String) (pick : String → Option I)
  (body : String → I → Option N → Inject.RootValue N → Inject.Ordered.Batch N)
  (prior : String → Option (I × Option N))

-- Resolve the declaration at each existing field in place. Compare
-- applying all selected handlers with looking up only the actual requests
-- for one target in the original field order. In both cases a new
-- declaration at k has no previous reading, even if k stayed active.
theorem last_request (key : String) :
    let resolve := fun k => (pick k).map fun i =>
      let previous := (prior k).bind fun p => if p.1 = i then some p.2 else none
      ((⟨k, body k i⟩ : Inject.Handler N), previous)
    let base := (Derived.step g s).fields
    let fields := (sources.filterMap resolve).foldl (fun fields x =>
      if g.active x.1.source then fields.overlay (Inject.writes ⟨g, x.1⟩ ⟨s, x.2⟩)
      else fields) base
    let read := g.read s.fields
    let issued := fun k => (pick k).bind fun i =>
      if g.active k = true ∧ prior k ≠ some (i, read k)
      then (body k i (read k) read).read key else none
    fields.read key = ((sources.filterMap issued).getLast?).getD (base.read key) := by
  intro resolve base fields read issued
  unfold fields
  rw [Overlap.target, List.filterMap_filterMap]
  suffices eq : ∀ k, ((resolve k).bind fun x =>
        if g.active x.1.source then (Inject.writes ⟨g, x.1⟩ ⟨s, x.2⟩).read key
        else none) = issued k by
    rw [funext eq]
  intro k
  cases pickAt : pick k with
  | none => simp [resolve, issued, pickAt]
  | some i =>
    have call := (Selection.selected_call (⟨g, k, body k i⟩ : Inject.Schema N) s (prior k) i).2
    simp only [resolve, issued, pickAt, Option.map_some, Option.bind_some]
    rw [call]
    cases g.active k <;> by_cases same : prior k = some (i, g.read s.fields k) <;>
      simp [read, same]

-- The intermediate list of handlers and their carried readings can be
-- eliminated, including a gap caused by replacement at an earlier field.
theorem one_pass (initial : Fields N) :
    let resolve := fun k => (pick k).map fun i =>
      let previous := (prior k).bind fun p => if p.1 = i then some p.2 else none
      ((⟨k, body k i⟩ : Inject.Handler N), previous)
    let applyHandler := fun fields (x : Inject.Handler N × Option (Option N)) =>
      if g.active x.1.source then Object.overlay fields (Inject.writes ⟨g, x.1⟩ ⟨s, x.2⟩)
      else fields
    let read := g.read s.fields
    let now := fun k => if g.active k then (pick k).map (fun i => (i, read k)) else none
    let applyAt := fun (fields : Fields N) k =>
      match now k with
      | none => fields
      | some (i, v) =>
        if prior k = some (i, v) then fields else fields.overlay (body k i v read)
    (sources.filterMap resolve).foldl applyHandler initial =
      sources.foldl applyAt initial := by
  intro resolve applyHandler read now applyAt
  induction sources generalizing initial with
  | nil => rfl
  | cons k ks ih =>
    rw [List.filterMap_cons, List.foldl_cons]
    cases pickAt : pick k with
    | none =>
      have skip : applyAt initial k = initial := by
        simp [applyAt, now, pickAt]
      simpa only [resolve, pickAt, Option.map_none, skip] using ih initial
    | some i =>
      have call := (Selection.selected_call (⟨g, k, body k i⟩ : Inject.Schema N) s (prior k) i).2
      have chosen : resolve k = some (⟨k, body k i⟩,
          (prior k).bind fun p => if p.1 = i then some p.2 else none) := by
        simp [resolve, pickAt]
      rw [chosen]
      dsimp only
      rw [List.foldl_cons, ih]
      apply congrArg (fun fields => ks.foldl applyAt fields)
      unfold applyHandler
      rw [call]
      cases on : g.active k <;> by_cases same : prior k = some (i, g.read s.fields k) <;>
        simp [applyAt, now, read, on, same, pickAt]

#print axioms one_pass

-- Compare the core and the observation at each original source. Absent
-- selections count too: a disappearing handler leaves no observation.
-- Only the injection choices may vary here; Derived uses its usual watch.
theorem fixed_iff :
    let read := g.read s.fields
    let now := fun k => if g.active k then (pick k).map (fun i => (i, read k)) else none
    let applyAt := fun (fields : Fields N) k =>
      match now k with
      | none => fields
      | some (i, v) =>
        if prior k = some (i, v) then fields else fields.overlay (body k i v read)
    let d := Derived.step g s
    let next := {d with fields := sources.foldl applyAt d.fields}
    (next = s ∧ sources.map prior = sources.map now) ↔
      Derived.watch g s.fields = s.last ∧ ∀ k ∈ sources, prior k = now k := by
  intro read now applyAt d next
  rw [List.map_eq_map_iff]
  constructor
  · exact fun h => ⟨congrArg Derived.State.last h.1, h.2⟩
  · rintro ⟨watch, same⟩
    have idle (ks : List String) (keep : ∀ k ∈ ks, prior k = now k) :
        ks.foldl applyAt d.fields = d.fields := by
      induction ks with
      | nil => rfl
      | cons k ks ih =>
        have skip : applyAt d.fields k = d.fields := by
          unfold applyAt
          rw [keep k (by simp)]
          cases now k <;> simp
        rw [List.foldl_cons, skip]
        exact ih fun j hj => keep j (List.mem_cons_of_mem _ hj)
    refine ⟨?_, same⟩
    unfold next
    rw [idle sources same]
    exact (Derived.fixed_iff g s).mpr watch

-- The set of present sources can be supplied in any order. Even when
-- the earlier observations differ, equal trigger decisions at the
-- currently selected sites suffice for equality of the entire next object.
-- The selector, current read and schema field order are held fixed.
theorem same_calls (other : String → Option (I × Option N))
    (arrivals : List String)
    (present : ∀ k ∈ sources, g.active k = true → k ∈ arrivals)
    (calls : ∀ k ∈ sources, g.active k = true → ∀ i, pick k = some i →
      (prior k = some (i, g.read s.fields k) ↔ other k = some (i, g.read s.fields k))) :
    let read := g.read s.fields
    let applyAt := fun (old : String → Option (I × Option N)) (fields : Fields N) k =>
      match (if g.active k then (pick k).map (fun i => (i, read k)) else none) with
      | none => fields
      | some (i, v) =>
        if old k = some (i, v) then fields else fields.overlay (body k i v read)
    let base := (Derived.step g s).fields
    (sources.filter fun k => k ∈ arrivals).foldl (applyAt prior) base =
      sources.foldl (applyAt other) base := by
  intro read applyAt base
  generalize base = initial
  induction sources generalizing initial with
  | nil => rfl
  | cons k ks ih =>
    have tail := ih (fun j h => present j (List.mem_cons_of_mem _ h))
      (fun j h => calls j (List.mem_cons_of_mem _ h))
    cases on : g.active k with
    | false =>
      by_cases here : k ∈ arrivals <;> simpa [here, applyAt, on] using tail initial
    | true =>
      have here := present k (by simp) on
      have eq : applyAt prior initial k = applyAt other initial k := by
        cases chosen : pick k with
        | none => simp [applyAt, chosen]
        | some i => simp [applyAt, on, chosen, read, calls k (by simp) on i chosen]
      simpa only [List.filter_cons, decide_eq_true here, ite_true, List.foldl_cons, eq]
        using tail (applyAt other initial k)

#print axioms same_calls
#print axioms fixed_iff
#print axioms last_request

end Checks.Recurrence.Inject.FieldOrder
