import Checks.Schema.Declarations.Conditional
import Wave.Recurrence.Settlement.Laws

namespace Checks.Recurrence.Activity.Conditional

open Wave.Schema.Declarations.Conditional
open Wave.Recurrence.Settlement

-- Fixed originals and positions, no intervening writes. A coordinate
-- includes its ordered sites, not merely an active bit. The reader
-- may depend on several coordinates, including its own host.
variable {K C D : Type} (tree : K → Part C D)
  (sample : (K → List D) → C → Bool)
  (states : Nat → K → List D)
  (wave : ∀ n k, states (n + 1) k = select (sample (states n)) (tree k))

include wave

-- One actual change must be visible through a test reached on the
-- earlier evaluation. No static dependency graph is needed for this.
theorem difference (n : Nat) (k : K)
    (changed : states (n + 2) k ≠ states (n + 1) k) :
    ∃ c ∈ inspected (sample (states n)) (tree k),
      sample (states (n + 1)) c ≠ sample (states n) c := by
  apply Classical.byContradiction
  intro missing
  apply changed
  rw [wave, wave n]
  symm
  apply local_tests
  intro c hit
  exact Classical.byContradiction fun ne => missing ⟨c, hit, Ne.symm ne⟩

-- Heights are only a sufficient certificate. A test need have a
-- decreasing witness only when it actually changes along this run.
variable (height : K → Nat)
  (cause : ∀ n k c, c ∈ inspected (sample (states n)) (tree k) →
    sample (states (n + 1)) c ≠ sample (states n) c →
    ∃ j, height j < height k ∧ states (n + 1) j ≠ states n j)
include cause

theorem stable_at (n : Nat) (k : K) (bound : height k ≤ n) :
    states (n + 2) k = states (n + 1) k := by
  induction n generalizing k with
  | zero =>
    apply Classical.byContradiction
    intro changed
    obtain ⟨c, hit, ne⟩ := difference tree sample states wave 0 k changed
    obtain ⟨j, lower, _⟩ := cause 0 k c hit ne
    omega
  | succ n ih =>
    apply Classical.byContradiction
    intro changed
    obtain ⟨c, hit, ne⟩ := difference tree sample states wave (n + 1) k changed
    obtain ⟨j, lower, diff⟩ := cause (n + 1) k c hit ne
    exact diff (ih j (by omega))

theorem fixed (m : Nat) (bound : ∀ k, height k ≤ m) :
    states (m + 2) = states (m + 1) :=
  funext fun k => stable_at tree sample states wave height cause m k (bound k)

omit cause in
theorem change_has_test (div : Diverges states) (n : Nat) :
    ∃ k c, c ∈ inspected (sample (states n)) (tree k) ∧
      sample (states (n + 1)) c ≠ sample (states n) c := by
  have key : ∃ k, states (n + 2) k ≠ states (n + 1) k := by
    apply Classical.byContradiction
    intro h
    exact div (n + 1) (funext fun k => Classical.byContradiction fun ne => h ⟨k, ne⟩)
  obtain ⟨k, ne⟩ := key
  exact ⟨k, difference tree sample states wave n k ne⟩

#print axioms difference
#print axioms stable_at
#print axioms fixed
#print axioms change_has_test

end Checks.Recurrence.Activity.Conditional
