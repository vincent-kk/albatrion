import Wave.Recurrence.Settlement.Laws

namespace Wave.StepWave.Bounded

open Wave.Recurrence.Settlement

variable {α : Type} (advance : α → α) (fixed : α → Bool)

/-- Inspect the initial state and at most budget successors. At the limit
    we still test for settlement, but never start another transition. -/
def search (s : α) (budget : Nat) : Option α :=
  if fixed s then some s
  else match budget with
    | 0 => none
    | n + 1 => search (advance s) n

variable (states : Nat → α)
    (wave : ∀ n, advance (states n) = states (n + 1))
    (test : ∀ n, fixed (states n) = true ↔ states (n + 1) = states n)
include wave test

theorem exhausted_iff (start budget : Nat) :
    search advance fixed (states start) budget = none ↔
      ∀ i ≤ budget, states (start + i + 1) ≠ states (start + i) := by
  induction budget generalizing start with
  | zero =>
    rw [search]
    simp [test]
  | succ n ih =>
    rw [search]
    by_cases eq : states (start + 1) = states start
    · rw [ite_eq_left ((test start).mpr eq)]
      exact iff_of_false (by simp) (fun h => h 0 (Nat.zero_le _) eq)
    rw [ite_eq_right (mt (test start).mp eq), wave, ih start.succ]
    constructor
    · intro h i bound
      cases i with
      | zero => exact eq
      | succ i =>
        rw [← Nat.add_assoc, Nat.add_right_comm start i 1]
        exact h i (Nat.le_of_succ_le_succ bound)
    · intro h i bound
      rw [Nat.add_right_comm start 1 i, Nat.add_assoc start i 1]
      exact h (i + 1) (Nat.succ_le_succ bound)

theorem all_limits_iff :
    (∀ budget, search advance fixed (states 0) budget = none) ↔ Diverges states := by
  simp only [exhausted_iff advance fixed states wave test, Nat.zero_add]
  exact ⟨fun h i => h i i (Nat.le_refl i), fun h _ i _ => h i⟩

#print axioms search
#print axioms exhausted_iff
#print axioms all_limits_iff

end Wave.StepWave.Bounded
