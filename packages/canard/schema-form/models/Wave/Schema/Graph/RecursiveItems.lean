import Wave.Schema.Graph.Storage
import Wave.Algebra.Object.Laws

namespace Wave.Schema.Graph

open Wave.Algebra Wave.Algebra.Value.Path

variable {N X : Type}

-- A sufficient certificate. There is no rank requirement on an edge
-- through an existing array slot, even an empty one.
theorem finite_of_key_rank (children : X → Object Step X) (root : X)
    (raw : X → Option (Value N))
    (descend : ∀ x k y, (children x).read k = some y → read? (raw x) [k] = some (raw y))
    (rank : X → Nat)
    (decrease : ∀ x name y, raw x = none → (children x).read (.key name) = some y →
      rank y < rank x) : FiniteBelow children root := by
  apply Classical.byContradiction
  intro inf
  obtain ⟨_, xs, names, _, chain⟩ :=
    (infinite_iff_absent_keys children root raw descend).mp inf
  have bound : ∀ n, rank (xs n) + n ≤ rank (xs 0) := by
    intro n
    induction n with
    | zero => exact Nat.le_refl _
    | succ n ih =>
      have := decrease _ (names n) _ (chain n).1 (chain n).2
      omega
  have := bound (rank (xs 0) + 1)
  omega

#print axioms finite_of_key_rank

end Wave.Schema.Graph
