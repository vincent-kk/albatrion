import Checks.Recurrence.Fragments.Single.Laws
import Checks.Schema.Field

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Single

#print axioms numericReading
#print axioms Wave.Recurrence.answer
#print axioms number
#print axioms enabled
#print axioms watch
#print axioms visible
#print axioms Wave.Schema.Controls.merge
#print axioms reconcile
#print axioms reconcile_same
#print axioms reconcile_other
#print axioms reconcile_entry
#print axioms reconcile_from_active
#print axioms Wave.Schema.Controls.mergeControlled_omitted
#print axioms watch_write_target
#print axioms watch_active
#print axioms initial
#print axioms submit
#print axioms request
#print axioms step
#print axioms inactive
#print axioms on_entry
#print axioms resume_populated
#print axioms skip_unchanged
#print axioms fire_changed
#print axioms fixed_iff
#print axioms settled_after_step

namespace Checks.Recurrence.Single

-- A numeric gate stays true as it changes from 1 to 2. Only the source
-- subscription can overwrite a manual edit during continued activity.
private def copy : Binding Nat where
  rule := Checks.Schema.Field.numeric
  target := "target"
  active := ⟨"gate", Option.isSome⟩
  derived := ⟨"source", id⟩

private def base : State Nat :=
  initial ((Object.empty.write "gate" (some (.number 1))).write "source" (some (.number 3)))

private def put (s : State Nat) (key : String) (x : Input Nat) :=
  submit copy s (Object.empty.write key (some x))

theorem independentSubscriptions :
    let edit := put (step copy base) "target" (.number 99)
    let gate := put (step copy edit) "gate" (.number 2)
    let change := put (step copy gate) "source" (.number 4)
    request copy edit = none ∧ request copy gate = none ∧
    visible copy (step copy gate).fields = some (.number 99) ∧
    request copy change = some (some 4) ∧
    visible copy (step copy change).fields = some (.number 4) :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

-- A conversion can keep a subscription unchanged. Losing its reading
-- invokes the identity formula, which explicitly clears the target.
theorem skippedVsCleared :
    let same := put (step copy base) "source" (.string "3")
    let missing := put (step copy same) "source" .undefined
    request copy same = none ∧ request copy missing = some none ∧
    (step copy missing).fields.read "target" = none :=
  ⟨rfl, rfl, rfl⟩

#print axioms independentSubscriptions
#print axioms skippedVsCleared

end Checks.Recurrence.Single
