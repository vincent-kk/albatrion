import Checks.Recurrence.Inject.Overlap

namespace Checks.Recurrence.Inject.RowOrder

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence

variable {A R N : Type}

-- Rows can be repeated. Only rows issuing a request contribute a
-- candidate. All writes in this proof have already been calculated.
theorem all_orders (emit : R → Option A) (rows : List R) (base : A) :
    (∀ order, rows.Perm order →
      ((order.filterMap emit).getLast?).getD base = ((rows.filterMap emit).getLast?).getD base) ↔
    ∀ r ∈ rows, ∀ s ∈ rows, ∀ x y, emit r = some x → emit s = some y → x = y := by
  constructor
  · intro same
    have last (r : R) (mem : r ∈ rows) (x : A) (hit : emit r = some x) :
        x = ((rows.filterMap emit).getLast?).getD base := by
      obtain ⟨l, t, eq⟩ := List.append_of_mem mem
      have perm : rows.Perm (l ++ (t ++ [r])) := by
        rw [eq]
        exact List.Perm.append_left l (List.perm_append_comm (l₁ := [r]) (l₂ := t))
      have h := same _ perm
      simpa [List.filterMap_append, List.getLast?_append, hit] using h
    exact fun r hr s hs x y a b => (last r hr x a).trans (last s hs y b).symm
  · intro agree order perm
    have empty : (rows.filterMap emit).getLast? = none ↔
        (order.filterMap emit).getLast? = none := by
      simp [perm.mem_iff]
    cases a : (rows.filterMap emit).getLast? with
    | none => rw [empty.mp a]
    | some x =>
      cases b : (order.filterMap emit).getLast? with
      | none => rw [empty.mpr b] at a; contradiction
      | some y =>
        obtain ⟨r, hr, hx⟩ := List.mem_filterMap.mp (List.mem_of_getLast? a)
        obtain ⟨s, hs, hy⟩ := List.mem_filterMap.mp (List.mem_of_getLast? b)
        exact agree s (perm.mem_iff.mpr hs) r hr y x hy hx

-- An issued deletion is some none. An omitted target is none.
theorem at_key (issued : R → List (Inject.Ordered.Batch N))
    (base : Fields N) (rows : List R) (k : String) :
    let emit := fun r => ((issued r).filterMap (fun p => p.read k)).getLast?
    ((rows.flatMap issued).foldl Object.overlay base).read k =
      ((rows.filterMap emit).getLast?).getD (base.read k) := by
  intro emit
  have one (xs : List (Inject.Ordered.Batch N)) (f : Fields N) :
      (xs.foldl Object.overlay f).read k =
        ((xs.filterMap (fun p => p.read k)).getLast?).getD (f.read k) := by
    induction xs generalizing f with
    | nil => rfl
    | cons x xs ih =>
      rw [List.foldl_cons, ih, Object.read_overlay, List.filterMap_cons]
      cases x.read k <;> cases xs.filterMap (fun p => p.read k) <;> rfl
  induction rows generalizing base with
  | nil => rfl
  | cons r rows ih =>
    rw [List.flatMap_cons, List.foldl_append, ih, one, List.filterMap_cons]
    unfold emit
    cases (List.filterMap (fun p => p.read k) (issued r)).getLast? <;>
      cases rows.filterMap (fun x => ((issued x).filterMap fun p => p.read k).getLast?) <;> rfl

theorem independent_iff (issued : R → List (Inject.Ordered.Batch N))
    (base : Fields N) (rows : List R) :
    let result := fun order : List R => (order.flatMap issued).foldl Object.overlay base
    let last := fun k r => ((issued r).filterMap (fun p => p.read k)).getLast?
    (∀ order, rows.Perm order → result order = result rows) ↔
      ∀ k, ∀ r ∈ rows, ∀ s ∈ rows, ∀ x y, last k r = some x → last k s = some y → x = y := by
  intro result last
  constructor
  · intro same k
    apply (all_orders (last k) rows (base.read k)).mp
    intro order perm
    have h := congrArg (fun f => f.read k) (same order perm)
    unfold result at h
    rw [at_key, at_key] at h
    exact h
  · intro agree order perm
    apply Object.ext
    intro k
    unfold result
    rw [at_key, at_key]
    exact (all_orders (last k) rows (base.read k)).mpr (agree k) order perm

#print axioms all_orders
#print axioms at_key
#print axioms independent_iff

end Checks.Recurrence.Inject.RowOrder
