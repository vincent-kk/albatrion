import Wave.StepWave.Form.Program

namespace Wave.StepWave.Form.Program

open Wave.StepWave.Tree
open Wave.StepWave.Integrated (Channel)

variable {N D I J : Type} {C : Channel N} (a : Program N D I J C)

-- A successful external request cannot change the spelling, target an
-- undeclared path or reuse permission for a different coordinate.
theorem routedTarget (x : Layout D) (s j : String) (root value : Raw N)
    (g : Schema N D) (names : List String) (w : Change N)
    (codec : ∀ p, a.addr (a.key p) = p)
    (path : a.destination x s j = .path g names)
    (sent : Tree.target a.model x root (s,j,value) = some w) :
    w.1.map Route.spelling = names ∧ w.1.foldl g.targets g.roots ≠ [] ∧
      a.permits x s (a.key w.1) = true ∧ w.2 = value := by
  obtain ⟨k,located,accepted⟩ := Option.bind_eq_some_iff.mp sent
  simp only [model,path] at located
  obtain ⟨p,found,rfl⟩ := Option.map_eq_some_iff.mp located
  split at accepted
  · rename_i allowed
    cases accepted
    obtain ⟨spelling,sites⟩ := Route.sound _ _ _ _ _ _ found
    simp only [model,codec] at *
    exact ⟨spelling,sites,allowed,trivial⟩
  · contradiction

#print axioms routedTarget
end Wave.StepWave.Form.Program
