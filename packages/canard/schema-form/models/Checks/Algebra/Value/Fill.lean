import Wave.Algebra.Value.Fill.Laws
import Wave.Algebra.Array.Methods.Basic

open Wave.Algebra
open Wave.Algebra.Value

#print axioms fill
#print axioms fill_missing
#print axioms fill_no_fallback
#print axioms fill_self
#print axioms fill_object
#print axioms read_fill_object
#print axioms fill_of_not_object
#print axioms fill_idempotent

namespace Checks.Algebra.Value.Fill

-- Both operations can supply y. They give opposite priority to the two x values.
theorem mergeAndFill :
    let x1 := some (Value.number 1)
    let x2 := some (Value.number 2)
    let y3 := some (Value.number 3)
    let first := Object.empty.write "x" x1
    let second := (Object.empty.write "x" x2).write "y" y3
    (Input.ofValue (.object second)).merge (some (.object first)) = some (.object second) ∧
      fill (some (.object first)) (some (.object second)) =
        some (.object (first.write "y" y3)) := by
  intro x1 x2 y3 first second
  change fill (some (.object second)) (some (.object first)) = _ ∧ _
  constructor
  all_goals
    rw [fill_object]
    congr 2
    apply Object.ext
    intro k
    rw [read_fill_object]
    by_cases hy : k = "y"
    · subst k
      rfl
    by_cases hx : k = "x"
    · subst k
      rfl
    simp [fields, first, second, Object.read_write_at, hy, hx]

-- Explicit deletion is a write instruction. A missing received value takes the fallback.
example (v : Value Nat) :
    Input.undefined.merge (some v) = none ∧ fill none (some v) = some v :=
  ⟨rfl, rfl⟩

-- Only the two values are supplied here. No schema chooses the fallback.
theorem fillMissingKey :
    let k := Object.empty.write "k" (some (Value.number 1))
    let received := Object.empty.write "h" (some (Value.number 3))
    let fallback := k.write "h" (some (Value.number 9))
    fill (some (.object received)) (some (.object fallback)) =
      some (.object (k.write "h" (some (.number 3)))) := by
  intro k received fallback
  rw [fill_object]
  congr 2
  apply Object.ext
  intro j
  rw [read_fill_object]
  by_cases h : j = "h"
  · subst j
    rw [show received.read "h" = some (.number 3) from rfl, Object.read_write]
    rfl
  · simp [received, fallback, fields, Object.read_write_of_ne _ _ _ h]

example (fallback : Option (Value Nat)) :
    let a := Wave.Algebra.Array.ofItems [none]
    fill (some (.array a)) fallback = some (.array a) := rfl

-- Combining three sources in a different order of grouping can change the result.
theorem fillNotAssociative :
    let a : Option (Value Nat) := some (.object Object.empty)
    let b := some (Value.number 0)
    let c := some (Value.object (Object.empty.write "x" (some (.number 1))))
    fill (fill a b) c ≠ fill a (fill b c) := by
  intro a b c eq
  have h := congrArg (fun s => (fields s).read "x") eq
  change some (Value.number 1) = (none : Option (Value Nat)) at h
  cases h

#print axioms mergeAndFill
#print axioms fillMissingKey
#print axioms fillNotAssociative

end Checks.Algebra.Value.Fill
