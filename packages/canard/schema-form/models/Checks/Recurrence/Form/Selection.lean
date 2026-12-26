import Wave.StepWave.Form.Structure.Selection

namespace Wave.StepWave.Form.Selection

open Fragments

-- An optional tag can leave an unselected alternative valid.
theorem optional :
    let bs : List (String × Part String Bool) := [("a",.site true),("b",.site false)]
    let tag := fun g => [some g]
    let miss := fun g => Kind.hit tag none g
    Kind.accepts tag "kind" bs = true ∧
    (compile miss id (.oneOf bs)).valid = true ∧
    (compile miss id (.anyOf bs)).valid = true ∧
    (pick miss id tag none bs).valid = false := by
  decide +kernel

#print axioms optional

end Wave.StepWave.Form.Selection
