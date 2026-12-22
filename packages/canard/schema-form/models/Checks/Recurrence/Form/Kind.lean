import Wave.StepWave.Form.Structure.Kind
import Checks.Recurrence.Form.TagSelection

namespace Wave.StepWave.Form.Kind

-- The current instance and its validation result play no role.
theorem examples :
    accepts id "kind" [(["a","a"],0),(["b"],1)] = true ∧
    accepts id "kind" [(["a"],0),(["a"],1)] = false ∧
    accepts id "kind" [(["a"],0),(["a"],0)] = false ∧
    accepts id "other" [(["a"],0),(["b"],1)] = false := by
  decide +kernel

#print axioms examples

end Wave.StepWave.Form.Kind
