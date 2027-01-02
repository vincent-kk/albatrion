import Wave.Schema.Graph.Bounded
import Wave.Recurrence.Settlement.Basic

namespace Checks.Recurrence.StructureBudget

open Wave.Algebra Wave.Algebra.Value.Path Wave.Recurrence.Settlement
open Wave.Schema.Graph Wave.Schema.Graph.Bounded

variable {S X : Type} (states : Nat → S) (step : S → S)
    (run : ∀ i, states (i+1) = step (states i))
    (children : X → Object Step X) (next : X → List X)
    (covers : ∀ x y, y ∈ next x ↔ ∃ k, (children x).read k = some y)
    (root : S → X)

include covers in
theorem finite_window (n : Nat)
    (finite : ∀ i ≤ n, FiniteBelow children (root (states i))) :
    ∃ limit, ∀ i ≤ n, inspect next limit [root (states i)] ≠ none := by
  induction n with
  | zero =>
    obtain ⟨f,h⟩ := complete next children covers _ (finite 0 (Nat.le_refl _))
    refine ⟨f, ?_⟩
    intro i le
    rw [Nat.eq_zero_of_le_zero le,h]
    simp
  | succ n ih =>
    obtain ⟨f,h⟩ := complete next children covers _ (finite (n+1) (Nat.le_refl _))
    obtain ⟨g,rest⟩ := ih (fun i le => finite i (by omega))
    refine ⟨g+f, ?_⟩
    intro i le
    by_cases a : i = n+1
    · rw [a,Nat.add_comm, more next f g _ h]
      simp
    obtain ⟨l,ok⟩ := Option.ne_none_iff_exists'.mp (rest i (by omega))
    rw [more next g f _ ok]
    simp

include run covers in
theorem unbounded (finite : ∀ i, FiniteBelow children (root (states i)))
    (large : ∀ fuel, ∃ i, inspect next fuel [root (states i)] = none) :
    Diverges states := by
  intro n eq
  obtain ⟨b,ok⟩ := finite_window states children next covers root n (fun i _ => finite i)
  obtain ⟨i,failed⟩ := large b
  by_cases le : i ≤ n
  · exact ok i le failed
  have constant (d : Nat) : states (n+d) = states n := by
    induction d with
    | zero => rfl
    | succ d ih => rw [Nat.add_succ, run, ih, ← run, eq]
  rw [← Nat.add_sub_of_le (show n ≤ i by omega), constant] at failed
  exact ok n (Nat.le_refl _) failed

include covers in
theorem no_limit (large : ∀ fuel, ∃ i, inspect next fuel [root (states i)] = none) :
    (∃ i, ∀ fuel, inspect next fuel [root (states i)] = none) ∨
    ((∀ i, FiniteBelow children (root (states i))) ∧
      ((∀ i, states (i+1) = step (states i)) → Diverges states)) := by
  by_cases finite : ∀ i, FiniteBelow children (root (states i))
  · exact .inr ⟨finite, fun h => unbounded states step h children next covers root finite large⟩
  obtain ⟨i,h⟩ := Classical.not_forall.mp finite
  exact .inl ⟨i,(all_budgets next children covers _).mpr h⟩

#print axioms finite_window
#print axioms unbounded
#print axioms no_limit

end Checks.Recurrence.StructureBudget
