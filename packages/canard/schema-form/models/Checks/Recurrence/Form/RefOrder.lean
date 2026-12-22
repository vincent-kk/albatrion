import Wave.StepWave.Form.Binding.RefOrder

namespace Wave.StepWave.Form.RefOrder

open Wave.Algebra Wave.StepWave.Tree
open Wave.Schema.Declarations
open Wave.StepWave.Form.Fragments

theorem exampleValues :
    pick some ([1] ++ [2]) = some 2 ∧ pick some ([2] ++ [1]) = some 1 := by
  decide +kernel

#print axioms exampleValues

end Wave.StepWave.Form.RefOrder
