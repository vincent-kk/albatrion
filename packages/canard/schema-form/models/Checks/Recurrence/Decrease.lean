import Wave.Recurrence.Settlement.Laws

namespace Checks.Recurrence.Decrease

open Wave.Recurrence.Settlement

-- A decreasing cost can stop changing one step before the full
-- state. The measure belongs to the proof, not the state of a form.
theorem fixed {S : Type} (states : Nat → S) (advance : S → S)
    (wave : ∀ n, states (n+1) = advance (states n))
    (cost : Nat → Nat) (start m : Nat) (enough : cost start ≤ m)
    (progress : ∀ i ≤ m, cost (start+i+1) < cost (start+i) ∨
      states (start+i+2) = states (start+i+1)) :
    states (start+m+2) = states (start+m+1) := by
  apply Classical.byContradiction
  intro moving
  have falls (i : Nat) (bound : i ≤ m) : cost (start+i+1) < cost (start+i) := by
    rcases progress i bound with drop | stop
    · exact drop
    have steady := stays states advance wave stop
    apply False.elim
    apply moving
    rw [show start+m+2 = start+i+1+(m-i+1) by omega,
      show start+m+1 = start+i+1+(m-i) by omega]
    exact (steady _).trans (steady _).symm
  have spent (i : Nat) (bound : i ≤ m) : cost (start+i) + i ≤ m := by
    induction i with
    | zero => exact enough
    | succ i ih =>
      have := falls i (by omega)
      rw [← Nat.add_assoc start i 1]
      specialize ih (by omega)
      omega
  have := spent m (Nat.le_refl _)
  have := falls m (Nat.le_refl _)
  omega

#print axioms fixed

end Checks.Recurrence.Decrease
