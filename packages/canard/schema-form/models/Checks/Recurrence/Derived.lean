import Checks.Recurrence.Fragments.Derived.Laws
import Checks.Schema.Field

open Wave.Algebra Wave.Recurrence.Derived

#print axioms initial
#print axioms setValue
#print axioms mergeObject
#print axioms overwriteObject
#print axioms watch
#print axioms request
#print axioms writes
#print axioms step
#print axioms run
#print axioms read_inactive
#print axioms read_eq_of_active_eq
#print axioms request_eq_of_active_eq
#print axioms on_entry
#print axioms request_on_appearance_iff
#print axioms readings_eq
#print axioms read_watch
#print axioms watch_eq_iff
#print axioms same_subscription
#print axioms read_step
#print axioms skip_unchanged
#print axioms fire_changed
#print axioms request_after_step_iff
#print axioms fixed_iff
#print axioms fixed_ext
#print axioms fixed_after_edit
#print axioms edit_unwatched
#print axioms Ranked
#print axioms stable_at
#print axioms settled_by_rank

namespace Checks.Recurrence.Derived

open Wave.Schema.Controls (Unary)

-- An empty reference list has no incoming edge. A constant can still
-- write on entry, so an edge constraint alone would allow a false rank 0.
theorem constantOnEntry :
    let g : Schema Nat := {
      rule := Checks.Schema.Field.numeric
      formulas := Object.empty.write "c" (some ⟨[], fun _ => some 1⟩) }
    let s := initial (N := Nat) Object.empty
    s.fields.read "c" = none ∧ (step g s).fields.read "c" = some (.number 1) :=
  ⟨rfl, rfl⟩

#print axioms constantOnEntry

-- Non-vacuous simultaneous writes. The second formula must still see
-- the old value of the first, even though both are writing this wave.
private def pair : Schema Nat where
  rule := Checks.Schema.Field.numeric
  formulas := (Object.empty.write "b" (some (Unary.asFormula ⟨"a", id⟩))).write
    "c" (some (Unary.asFormula ⟨"b", id⟩))

theorem simultaneous :
    let start := initial (Object.empty.write "a" (some (.number 1)))
    let s := run pair start 2
    let prior := setValue (setValue s "a" (.number 3)) "b" (.number 2)
    (step pair prior).fields.read "b" = some (.number 3) ∧
    (step pair prior).fields.read "c" = some (.number 2) ∧
    (run pair prior 2).fields.read "c" = some (.number 3) :=
  ⟨rfl, rfl, rfl⟩

#print axioms simultaneous

end Checks.Recurrence.Derived
