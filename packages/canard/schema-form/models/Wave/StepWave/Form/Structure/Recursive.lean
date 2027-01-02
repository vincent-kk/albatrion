import Wave.StepWave.Form.Structure.Expansion
import Wave.Schema.Graph.RecursiveItems

namespace Wave.StepWave.Form.Schema

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema.Graph
open Wave.StepWave.Tree (Addr Raw)

variable {N D : Type} (g : Schema N D) (root : Raw N)

-- Any number of declarations may reference each other. Only paths through
-- missing parents require a decreasing rank for this sufficient test.
theorem finite_by_rank (rank : Addr → Nat)
    (smaller : ∀ p k, (read? root p).join = none →
      g.sites root (p ++ [.key k]) ≠ [] → rank (p ++ [.key k]) < rank p) :
    ∃ fuel paths, g.visit root fuel [[]] = some paths := by
  apply (g.terminates root).mpr
  apply finite_of_key_rank (g.edges root) [] (fun p => (read? root p).join)
    (projected_storage _ _ _) rank
  intro p k q missing edge
  obtain ⟨rfl,hit,_⟩ := (projected_child _ _ _ _ _ _).mp edge
  exact smaller _ _ missing hit

#print axioms finite_by_rank

end Wave.StepWave.Form.Schema
