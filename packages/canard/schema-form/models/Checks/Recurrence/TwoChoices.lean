import Wave.Recurrence.Settlement.Laws

namespace Checks.Recurrence.TwoChoices

open Wave.Recurrence.Settlement

-- Once a run enters two distinguishable states closed under its wave,
-- the four possible transition tables cover every remaining step.
theorem classify {S : Type} (states : Nat → S) (advance : S → S)
    (step : ∀ n, states (n + 1) = advance (states n))
    (pair : Bool → S) (same : ∀ a b, pair a = pair b ↔ a = b)
    (follow : Bool → Bool) (move : ∀ b, advance (pair b) = pair (follow b))
    (start : Nat) (first : Bool) (entry : states start = pair first) :
    (states (start+1) = states start ↔ follow first = first) ∧
    (states (start+2) = states (start+1) ↔ follow (follow first) = follow first) ∧
    (states (start+2) = states (start+1) ↔ ¬(follow false = true ∧ follow true = false)) ∧
    (Diverges states ↔ follow false = true ∧ follow true = false) ∧
    (Diverges states → ∀ n, states (start + n + 2) = states (start + n)) := by
  have one : states (start+1) = pair (follow first) := by rw [step, entry, move]
  have two : states (start+2) = pair (follow (follow first)) := by rw [step, one, move]
  have before : states (start+1) = states start ↔ follow first = first := by
    rw [one, entry, same]
  have after : states (start+2) = states (start+1) ↔ follow (follow first) = follow first := by
    rw [two, one, same]
  have bound : states (start+2) = states (start+1) ↔
      ¬(follow false = true ∧ follow true = false) := by
    rw [after]
    cases first <;> cases h : follow false <;> cases k : follow true <;> simp [h, k]
  have flips (d : Diverges states) : follow false = true ∧ follow true = false :=
    Decidable.byContradiction fun h => d (start+1) (bound.mpr h)
  have twice (both : follow false = true ∧ follow true = false) :
      ∀ n, states (start+n+2) = states (start+n) := by
    intro n
    induction n with
    | zero =>
      change states (start+2) = states start
      rw [two, entry]
      cases first <;> simp [both.1, both.2]
    | succ n ih =>
      rw [← Nat.add_assoc, Nat.add_right_comm _ 1 2, step, step (start+n), ih]
  refine ⟨before, after, bound, ⟨flips, fun both => ?_⟩, fun d => twice (flips d)⟩
  apply oscillation states advance step (start := start) (period := 2) (by decide) (twice both)
  apply mt before.mp
  cases first <;> simp [both.1, both.2]

#print axioms classify

end Checks.Recurrence.TwoChoices
