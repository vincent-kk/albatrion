import Checks.Recurrence.Tree.Settlement

namespace Wave.StepWave.Tree.Direct

open Wave.Algebra Wave.Algebra.Value.Path

-- A comparison candidate, not a change to the established mask.
private def same : Addr → Addr → Bool
  | [], [] => true
  | .key a :: xs, .key b :: ys => a == b && same xs ys
  | .index i :: xs, .index j :: ys => i == j && same xs ys
  | _, _ => false

private theorem exact_addr (p q : Addr) : same p q = true ↔ p = q := by
  induction p generalizing q with
  | nil => cases q <;> simp [same]
  | cons h t ih =>
    cases q with
    | nil => cases h <;> simp [same]
    | cons k u => cases h <;> cases k <;> simp [same, ih]

def keep (held : List Addr) (p : Addr) := !(held.any (same p))

theorem exact_target (held : List Addr) (p : Addr) : keep held p = true ↔ p ∉ held := by
  simp [keep, List.any_eq_true, exact_addr, ← Bool.not_eq_true]

variable {N X I J : Type} {C : Integrated.Channel N}

def applyTo (root : Raw N) (held : List Addr) (ws : List (Change N)) :=
  applyAll root (ws.filter fun w => keep held w.1)

theorem skip (root : Raw N) (p : Addr) (v : Raw N) :
    applyTo root [p] [(p,v)] = root := by
  have off : keep [p] p = false := Bool.eq_false_iff.mpr (fun h => (exact_target _ _).mp h (by simp))
  simp [applyTo, off, applyAll]

theorem child (root : Raw N) (p q : Addr) (v : Raw N) (strict : q ≠ []) :
    applyTo root [p] [(p ++ q,v)] = write root (p ++ q) v := by
  have on : keep [p] (p ++ q) = true := (exact_target _ _).mpr (by simp [strict])
  simp [applyTo, on, applyAll]

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (m : Model N X I J C) (s : State N X I J C)

def step := complete m s (applyTo s.root (marks m s) (formulas m s ++ injections m s))

-- This compares two tests at the SAME input state. It does not
-- equate successors, traces or settlement times between policies.
theorem same_test (ok : aligned m s) : step m s = s ↔ Tree.step m s = s := by
  rw [Tree.fixed_iff _ _ ok]
  exact fixed_using m s ok (applyTo s.root (marks m s)) rfl

#print axioms exact_addr
#print axioms exact_target
#print axioms skip
#print axioms child
#print axioms same_test

end Wave.StepWave.Tree.Direct
