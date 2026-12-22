import Wave.Algebra.Value.Basic
import Wave.Algebra.Object.Laws

namespace Wave.StepWave.Activity.Extras

open Wave.Algebra

variable {N S : Type}
abbrev Extras (N : Type) := Object String (Value N)

-- The set of collisions can vary arbitrarily. No rule in this
-- interval creates extras, changes their originals or moves keys.
section
variable (xs : Nat → Extras N)
  (erase : ∀ n k, (xs (n+1)).read k = none ∨ (xs (n+1)).read k = (xs n).read k)
include erase

theorem gone (start : Nat) (k : String) (missing : (xs start).read k = none)
    (n : Nat) (later : start ≤ n) : (xs n).read k = none := by
  obtain ⟨d, rfl⟩ := Nat.exists_eq_add_of_le later
  clear later
  induction d with
  | zero => exact missing
  | succ d ih => exact (erase (start+d) k).elim id (fun eq => eq.trans ih)

#print axioms gone
end

-- A collision drops the original. All other keys are untouched.
def clean (xs : Extras N) (fields : Object String S) : Extras N :=
  xs.overlay ⟨fields.toDomain, fun _ _ => none⟩

theorem read_clean (xs : Extras N) (fields : Object String S) (k : String) :
    (clean xs fields).read k = if fields.has k then none else xs.read k := by
  rw [clean, Object.read_overlay]
  cases h : fields.has k <;> simp [Object.read, h]

-- Deleting all collisions preserves the current parent reading.
-- Hiding these fields later cannot reveal any deleted value.
theorem parent (xs : Extras N) (fields : Object String (Option (Value N))) :
    (clean xs fields).overlay fields = xs.overlay fields ∧
      ∀ k, fields.has k = true → (clean xs fields).read k = none := by
  constructor
  · apply Object.ext
    intro k
    rw [Object.read_overlay, Object.read_overlay, read_clean]
    cases h : fields.has k <;> simp [Object.read, h]
  · intro k h
    simp [read_clean, h]

theorem one_key (xs : Extras N) (k : String) (v : S) :
    clean xs (Object.empty.write k (some v)) = xs.write k none := by
  apply Object.ext
  intro j
  rw [read_clean, ← Object.isSome_read]
  by_cases h : j = k <;> simp [Object.read_write_at, h]

#print axioms parent
#print axioms one_key
#print axioms read_clean

end Wave.StepWave.Activity.Extras
