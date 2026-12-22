import Wave.Schema.Declarations
import Checks.Recurrence.Inject.Selection

namespace Checks.Recurrence.Inject.Overlap

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence

variable {N I : Type} [DecidableEq N] [DecidableEq I]
  (g : Derived.Schema N) (s : Derived.State N) (source : String)
  (body : I → Option N → Inject.RootValue N → Inject.Ordered.Batch N)
  (prior : Option (I × Option N))

-- For one active source, resolve the last eligible declaration first.
-- Its request can be empty. Nothing then consults a shadowed declaration.
theorem selected {P : Type} (read : P → Option I) (base : Option I)
    (before after : List P) (part : P) (i : I) (here : read part = some i)
    (later : ∀ p ∈ after, read p = none) :
    let pick := (before ++ part :: after).foldl (fun acc p => read p <|> acc) base
    let call := fun j =>
      let previous := prior.bind fun p => if p.1 = j then some p.2 else none
      let h : Inject.Schema N := ⟨g, source, body j⟩
      (Inject.fires h ⟨s, previous⟩, Inject.writes h ⟨s, previous⟩)
    let v := g.read s.fields source
    pick = some i ∧
    pick.map call = some (decide (prior ≠ some (i, v)),
      if prior = some (i, v) then Object.empty else body i v (g.read s.fields)) := by
  intro pick call v
  have last : pick = some i := by
    unfold pick
    rw [Wave.Schema.Declarations.scan,
      Wave.Schema.Declarations.winner read before after part i here later]
    rfl
  have result := Selection.selected_call (⟨g, source, body i⟩ : Inject.Schema N) s prior i
  rw [last]
  exact ⟨rfl, congrArg some (Prod.ext result.1 result.2)⟩

-- If the branch inside a persistent handler would issue the very same
-- batch on this input, moving the branch still changes the trigger.
-- Compare just the next fields, not the identities of the observations.
theorem internal_branch (chosen branch : Inject.Handler N)
    (previous : Option (Option N))
    (sameBatch : chosen.eval (g.read s.fields chosen.source) (g.read s.fields) =
      branch.eval (g.read s.fields branch.source) (g.read s.fields)) :
    let a : Inject.Schema N := ⟨g, chosen⟩
    let b : Inject.Schema N := ⟨g, branch⟩
    let fresh : Inject.State N := ⟨s, none⟩
    let kept : Inject.State N := ⟨s, previous⟩
    let v := g.read s.fields branch.source
    let fields := (Derived.step g s).fields
    Inject.fires a fresh = true ∧
    (Inject.fires a fresh ≠ Inject.fires b kept ↔ previous = some v) ∧
    ((Inject.step a fresh).core.fields ≠ (Inject.step b kept).core.fields ↔
      previous = some v ∧ fields.overlay (branch.eval v (g.read s.fields)) ≠ fields) := by
  intro a b fresh kept v fields
  have fire := (Inject.first_observation a fresh rfl).1
  have write : Inject.writes a fresh = branch.eval v (g.read s.fields) :=
    (Inject.first_observation a fresh rfl).2.trans sameBatch
  refine ⟨fire, ?_, ?_⟩
  · rw [fire]
    change true ≠ decide (previous ≠ some v) ↔ _
    simp
  · change fields.overlay (Inject.writes a fresh) ≠ fields.overlay (Inject.writes b kept) ↔ _
    rw [write]
    by_cases eq : previous = some v
    · rw [Inject.skip_unchanged b kept eq, Object.overlay_empty, and_iff_right eq]
    · rw [Inject.fire_changed b kept eq]
      exact iff_of_false (fun h => h rfl) (fun h => eq h.1)

-- The list contains the already selected handlers in source field order,
-- each paired with its own carried reading. A missing key skips that key;
-- a present deletion is a write. All handlers read the same incoming core.
theorem target (xs : List (Inject.Handler N × Option (Option N))) (key : String) :
    let request := fun x : Inject.Handler N × Option (Option N) =>
      if g.active x.1.source then (Inject.writes ⟨g, x.1⟩ ⟨s, x.2⟩).read key else none
    let base := (Derived.step g s).fields
    let result := xs.foldl (fun fields x =>
      if g.active x.1.source then fields.overlay (Inject.writes ⟨g, x.1⟩ ⟨s, x.2⟩)
      else fields) base
    result.read key = ((xs.filterMap request).getLast?).getD (base.read key) := by
  intro request base result
  unfold result
  generalize base = initial
  induction xs generalizing initial with
  | nil => rfl
  | cons x xs ih =>
    rw [List.foldl_cons, ih, List.filterMap_cons]
    have localRead :
        (if g.active x.1.source then initial.overlay (Inject.writes ⟨g, x.1⟩ ⟨s, x.2⟩)
         else initial).read key = (request x).getD (initial.read key) := by
      cases on : g.active x.1.source <;> simp [request, on]
    rw [localRead]
    cases request x <;> cases xs.filterMap request <;> rfl

-- Compare already issued batches at a target. Changing the order of two
-- neighbors can matter only if no later request masks their disagreement.
omit [DecidableEq N] in
theorem swap_iff (base : Fields N) (a b : Inject.Ordered.Batch N)
    (later : List (Inject.Ordered.Batch N)) :
    (a :: b :: later).foldl Object.overlay base = (b :: a :: later).foldl Object.overlay base ↔
    ∀ k x y, a.read k = some x → b.read k = some y →
      x = y ∨ ∃ p ∈ later, (p.read k).isSome := by
  have atKey (xs : List (Inject.Ordered.Batch N)) (k : String) (fields : Fields N) :
      some ((xs.foldl Object.overlay fields).read k) =
        xs.foldl (fun acc p => p.read k <|> acc) (some (fields.read k)) := by
    induction xs generalizing fields with
    | nil => rfl
    | cons p rest ih =>
      rw [List.foldl_cons, ih, Object.read_overlay, List.foldl_cons]
      cases p.read k <;> rfl
  have same (k : String) :
      ((a :: b :: later).foldl Object.overlay base).read k =
        ((b :: a :: later).foldl Object.overlay base).read k ↔
      ∀ x y, a.read k = some x → b.read k = some y →
        x = y ∨ ∃ p ∈ later, (p.read k).isSome := by
    rw [← Option.some.injEq, atKey, atKey, ← Wave.Schema.Declarations.swap_iff
      (fun p : Inject.Ordered.Batch N => p.read k) later a b (some (base.read k))]
  exact ⟨fun eq k => (same k).mp (congrArg (fun o => Object.read o k) eq),
    fun h => Object.ext fun k => (same k).mpr (h k)⟩

#print axioms swap_iff
#print axioms target
#print axioms selected
#print axioms internal_branch

end Checks.Recurrence.Inject.Overlap
