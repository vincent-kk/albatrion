import Checks.Recurrence.Fragments.Inject.Ordered.Laws

namespace Checks.Recurrence.Inject.History

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Wave.Recurrence.Inject.Ordered

variable {N : Type} [DecidableEq N] (g : Derived.Schema N) (s : Derived.State N)

-- A formula's target key addresses its observation even if the other
-- declarations and the visible source values have changed.
theorem formula_continues (old : Derived.Schema N) (fields : Fields N)
    (k : String) (e : Formula N) (prior : s.last = Derived.watch old fields)
    (before : old.formulas.read k = some e) (now : g.formulas.read k = some e) :
    Derived.request g s k ≠ none ↔
      ∃ j ∈ e.sources, old.read fields j ≠ g.read s.fields j := by
  have same : e.readings (old.read fields) = e.readings (g.read s.fields) ↔
      ∀ j ∈ e.sources, old.read fields j = g.read s.fields j := by
    unfold Formula.readings
    exact List.map_eq_map_iff
  simp only [Derived.request, now, Option.bind_some, prior, Derived.read_watch,
    before, Option.map_some, answer, Option.some.injEq, Option.isSome_some, Bool.true_or,
    ↓reduceIte]
  split
  · rename_i eq
    exact iff_of_false (fun h => h rfl) (fun ⟨j, mem, ne⟩ => ne ((same.mp eq) j mem))
  · rename_i ne
    refine iff_of_true (Option.some_ne_none _) ?_
    apply Classical.byContradiction
    intro absent
    exact ne (same.mpr fun j mem => Decidable.byContradiction fun diff => absent ⟨j, mem, diff⟩)

theorem formula_returns (old : Derived.Schema N) (fields : Fields N)
    (k : String) (e : Formula N) (prior : s.last = Derived.watch old fields)
    (absent : old.formulas.read k = none) (now : g.formulas.read k = some e)
    (on : g.active k = true) :
    Derived.request g s k ≠ none ↔ Wave.Schema.Field.read g.rule (s.fields.read k) = none := by
  have fresh : s.last.read k = none := by rw [prior, Derived.read_watch, absent]; rfl
  rw [(Derived.on_entry g s k e now on fresh).1]
  cases Wave.Schema.Field.read g.rule (s.fields.read k) <;> simp

-- Splitting a list is exact if the histories are split at the same position.
-- Both computations use the same incoming object, including dynamic targets.
theorem split_at (left right : List (Wave.Recurrence.Inject.Handler N))
    (prior : List (Option N)) :
    collect g s (left ++ right) prior =
      collect g s left (prior.take left.length) ++
      collect g s right (prior.drop left.length) := by
  induction left generalizing prior with
  | nil => simp [collect]
  | cons h rest ih =>
    cases prior <;> simp [collect, ih]

theorem at_position (hs : List (Wave.Recurrence.Inject.Handler N)) (prior : List (Option N))
    (i : Nat) (h : Wave.Recurrence.Inject.Handler N) (atIndex : hs[i]? = some h) :
    (collect g s hs prior)[i]? =
      some (Wave.Recurrence.Inject.writes ⟨g, h⟩ ⟨s, prior[i]?⟩) := by
  induction hs generalizing prior i with
  | nil => simp at atIndex
  | cons first rest ih =>
    cases i with
    | zero =>
      simp at atIndex
      subst first
      cases prior <;> rfl
    | succ i =>
      simp at atIndex
      cases prior <;> simp [collect, ih _ i atIndex]

-- A recording of an active missing value is some none. Only the outer none
-- denotes the lack of a previous observation.
omit [DecidableEq N] in
theorem representable_iff (size : Nat) (wanted : Nat → Option (Option N)) :
    (∃ prior : List (Option N), ∀ i, i < size → prior[i]? = wanted i) ↔
      ∀ i j, i < j → j < size → wanted i = none → wanted j = none := by
  constructor
  · rintro ⟨xs, same⟩ i j lt bound noneAt
    rw [← same _ (Nat.lt_trans lt bound)] at noneAt
    rw [← same _ bound]
    exact List.getElem?_eq_none (Nat.le_trans (List.getElem?_eq_none_iff.mp noneAt)
      (Nat.le_of_lt lt))
  · induction size generalizing wanted with
    | zero => exact fun _ => ⟨[], by simp⟩
    | succ n ih =>
      intro noGap
      cases first : wanted 0 with
      | none =>
        refine ⟨[], fun i hi => ?_⟩
        cases i with
        | zero => exact first.symm
        | succ i => exact (noGap 0 (i + 1) (Nat.zero_lt_succ _) hi first).symm
      | some x =>
        obtain ⟨xs, same⟩ := ih (fun i => wanted (i + 1))
          (fun i j lt bound => noGap _ _ (Nat.succ_lt_succ lt) (Nat.succ_lt_succ bound))
        refine ⟨x :: xs, fun i hi => ?_⟩
        cases i with
        | zero => exact first.symm
        | succ i => simpa using same i (Nat.lt_of_succ_lt_succ hi)

-- The declaration order of the writes is unchanged across the split.
theorem split_writes (left right : List (Wave.Recurrence.Inject.Handler N))
    (prior : List (Option N)) :
    (step ⟨g, left ++ right⟩ ⟨s, prior⟩).core.fields =
      (collect g s right (prior.drop left.length)).foldl Object.overlay
        ((collect g s left (prior.take left.length)).foldl Object.overlay
          (Derived.step g s).fields) := by
  simp only [step, batches, split_at, List.foldl_append]

-- Compare the predicate in Inject.fires at every possible current reading.
-- A fabricated recording may work for one input and fail on the next.
theorem same_trigger_iff (a b : Option (Option N)) :
    (∀ v, decide (a ≠ some v) = decide (b ≠ some v)) ↔ a = b := by
  constructor
  · intro same
    cases a with
    | some v =>
      symm
      simpa using same v
    | none =>
      cases b with
      | some v => simpa using same v
      | none => rfl
  · rintro rfl v
    rfl

theorem all_triggers_iff (size : Nat) (wanted : Nat → Option (Option N)) :
    (∃ prior : List (Option N), ∀ i, i < size → ∀ v,
      decide (prior[i]? ≠ some v) = decide (wanted i ≠ some v)) ↔
      ∀ i j, i < j → j < size → wanted i = none → wanted j = none := by
  simp only [same_trigger_iff, representable_iff]

#print axioms split_writes
#print axioms same_trigger_iff
#print axioms all_triggers_iff

#print axioms formula_continues
#print axioms formula_returns
#print axioms split_at
#print axioms at_position
#print axioms representable_iff

end Checks.Recurrence.Inject.History
