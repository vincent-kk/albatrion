import Wave.StepWave.Form.Structure.ActiveBranches

namespace Wave.StepWave.Form.ActiveBranches

open Fragments
open Wave.StepWave.Tree (Addr Raw)

theorem invalid_rewrite :
    let p : Part Nat Nat := .oneOf [(0,.site 0),(1,.site 1)]
    let select := fun g => decide (g = 2)
    (compile select select p).valid = false ∧
    (compile select select (lower p)).valid = true ∧
    (compile select select (lower p)).sites = [] := by
  decide +kernel

#print axioms invalid_rewrite

end Wave.StepWave.Form.ActiveBranches
