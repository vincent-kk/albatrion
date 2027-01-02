import Wave.Algebra.Value.Laws
import Wave.Algebra.Array.Methods.Laws

open Wave.Algebra
open Wave.Algebra.Array

#print axioms Value.present_ne_absent
#print axioms Value.object_eq_iff
#print axioms Value.array_eq_iff

namespace Checks.Algebra.Value

variable {Number : Type}

-- Each constructor can occur at a field. The number type needs no equality test.
example (n : Number) :
    let a := ofItems [some (Value.number n), some (.string ""), some (.boolean false),
      some .null, some (.object Object.empty), some (.array (ofItems [])), none]
    a.length = 7 ∧ a.read (3 : Fin 7) = some .null ∧ a.read (6 : Fin 7) = none :=
  ⟨rfl, rfl, rfl⟩

-- The same name accepts every value and can be cleared again.
theorem objectRoundTrip (k : String) (v : Value Number) :
    let o := Object.empty.write k (some v)
    o.read k = some v ∧ Value.object o ≠ Value.object Object.empty ∧
      Value.object (o.write k none) = Value.object Object.empty := by
  intro o
  refine ⟨Object.read_write _ _ _, ?_, Value.object_eq_iff.mpr ?_⟩
  · intro eq
    have h := Value.object_eq_iff.mp eq k
    simp [o] at h
  · intro j
    simp only [o, Object.read_write_at, Object.read_empty]
    split <;> rfl

-- Replacing an entire inner array keeps its outer position.
theorem replaceInner (before after : Wave.Algebra.Array (Value Number)) :
    let outer := ofItems [some (Value.array before)]
    let updated := outer.write (0 : Fin 1) (some (.array after))
    updated.length = 1 ∧ updated.read (0 : Fin 1) = some (.array after) :=
  ⟨rfl, rfl⟩

-- A moved object retains every nested value, even one containing arrays.
theorem moveObject (v : Value Number) :
    let child := Value.object (Object.empty.write "child" (some v))
    let a := ofItems [none, some child]
    (a.remove 0).items = [some child] := by
  intro child a
  simp only [a, remove, items_ofItems]
  rfl

-- Equal values in two positions can still be updated independently.
example (v : Value Number) :
    let a := ofItems [some v, some v]
    (a.write (0 : Fin 2) none).read (1 : Fin 2) = some v := rfl

example : (Value.array (ofItems []) : Value Nat) ≠ Value.array (ofItems [none]) := by
  intro eq
  obtain ⟨len, _⟩ := Value.array_eq_iff.mp eq
  exact Nat.zero_ne_one len

#print axioms objectRoundTrip
#print axioms replaceInner
#print axioms moveObject

end Checks.Algebra.Value
