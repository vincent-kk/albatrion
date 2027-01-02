import Wave.Algebra.Array.Laws

open Wave.Algebra
open Wave.Algebra.Array

#print axioms Wave.Algebra.Array.write
#print axioms fields_ofObject
#print axioms ofObject_fields
#print axioms Wave.Algebra.Array.ext
#print axioms length_write
#print axioms read_write
#print axioms read_write_of_ne
#print axioms write_read
#print axioms write_write
#print axioms write_idempotent
#print axioms write_comm

namespace Checks.Algebra.Array

private def vacant (n : Nat) : Wave.Algebra.Array Nat :=
  ofObject n Object.empty

-- Every index is strictly below the length, including when the length is zero.
example : ¬ Nonempty (Fin (vacant 0).length) := by
  rintro ⟨i⟩
  exact Nat.not_lt_zero _ i.isLt

-- No populated key witnesses the difference between [] and [undefined].
theorem lengthMatters :
    (∀ k, (vacant 0).read k = none) ∧
    (∀ k, (vacant 1).read k = none) ∧
    vacant 0 ≠ vacant 1 := by
  refine ⟨fun _ => rfl, fun _ => rfl, fun eq => ?_⟩
  exact Nat.zero_ne_one (congrArg Wave.Algebra.Array.length eq)

-- Clearing the only position recovers the array of length one with no bindings.
theorem clearOnlyPosition (x : Nat) :
    let k : Fin 1 := 0
    ((vacant 1).write k (some x)).write k none = vacant 1 := by
  intro k
  refine Wave.Algebra.Array.ext rfl (fun (j : Fin 1) => ?_)
  by_cases h : j = k
  · subst j
    exact read_write _ _ _
  · exact (read_write_of_ne ((vacant 1).write k (some x)) k none h).trans
      (read_write_of_ne (vacant 1) k (some x) h)

-- Clearing one slot preserves its neighbor.
example :
    let first : Fin 2 := 0
    let second : Fin 2 := 1
    let a := ((vacant 2).write first (some 7)).write second (some 8)
    let b := a.write first none
    b.length = 2 ∧ b.read first = none ∧ b.read second = some 8 :=
  ⟨rfl, rfl, rfl⟩

example (x y : Option Nat) :
    let i : Fin 2 := 0
    let j : Fin 2 := 1
    ((vacant 2).write i x).write j y = ((vacant 2).write j y).write i x :=
  write_comm (vacant 2) (0 : Fin 2) x y (j := (1 : Fin 2)) (by change (1 : Fin 2) ≠ 0; decide)

#print axioms lengthMatters
#print axioms clearOnlyPosition

end Checks.Algebra.Array
