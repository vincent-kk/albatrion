import Checks.Recurrence.Fragments.Inject.Laws
import Checks.Schema.Field

namespace Checks.Recurrence.Inject

open Wave.Algebra Wave.Recurrence Wave.Recurrence.Inject

#print axioms initial
#print axioms rootValue
#print axioms reading
#print axioms fires
#print axioms writes
#print axioms step
#print axioms run
#print axioms writes_eq_of_active_eq
#print axioms first_observation
#print axioms fires_after_step_iff
#print axioms skip_unchanged
#print axioms fire_changed
#print axioms overlay_comm_iff
#print axioms read_omitted
#print axioms read_injected
#print axioms triggers_derived
#print axioms no_writes
#print axioms fixed_iff
#print axioms fires_after_edit_iff
#print axioms writes_after_edit
#print axioms settled_after_step_iff
#print axioms settle_empty

-- A named missing value clears x. An omitted key preserves it.
-- The observer sees the change in the following wave.
private def graph : Schema Nat where
  derived := {
    rule := Checks.Schema.Field.numeric
    formulas := Object.empty.write "y" (some ⟨["x"], fun args => args.head?.join⟩) }
  handler := ⟨"source", fun n _ => Object.empty.write "x" (some (n.map Value.number))⟩

private def ready : Derived.State Nat :=
  Derived.step graph.derived (Derived.initial (Object.empty.write "x" (some (.number 1))))

theorem historyMatters :
    let changed : State Nat := ⟨ready, some (some 2)⟩
    let same : State Nat := ⟨ready, some none⟩
    step graph same = same ∧
    (step graph same).core.fields.read "x" = some (.number 1) ∧
    (step graph changed).core.fields.read "x" = none ∧
    (step graph changed).core.fields.read "y" = some (.number 1) ∧
    Derived.request graph.derived (step graph changed).core "y" = some none ∧
    (run graph changed 2).core.fields.read "y" = none := by
  refine ⟨?_, rfl, rfl, rfl, rfl, rfl⟩
  apply (fixed_iff _ _).mpr
  refine ⟨(Derived.fixed_iff _ _).mpr ?_, rfl⟩
  apply Object.ext
  intro k
  change (Derived.watch _ _).read k = (Derived.watch graph.derived _).read k
  apply Derived.same_subscription
  intro expr eq key mem
  by_cases h : k = "y"
  · subst k
    simp [graph] at eq
    subst expr
    simp at mem
    subst key
    rfl
  · simp [graph, Object.read_write_at, h] at eq

#print axioms historyMatters

end Checks.Recurrence.Inject
