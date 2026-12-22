import Wave.StepWave.Form.Laws.Schedule

namespace Wave.StepWave.Form.Schedule

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (Channel)

variable {N X I J : Type} {C : Channel N}

def run (m : Model N X I J C) (t : Frame N X I J C)
    (fs : List (Change N)) (blocks : List (List (Change N))) :=
  finish m t.1 t.2 (Combined.combine m t (m.frame t.1.shape).keys
    (applyAll t.1.root (fs ++ blocks.flatten)))

theorem actual [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (m : Model N X I J C) (t : Frame N X I J C) (blocks : List (List (Change N)))
    (layout : blocks.flatten = injections m t.1) :
    run m t (formulas m t.1) blocks = Combined.step m t := by
  rw [run,layout]
  rfl

#print axioms actual
end Wave.StepWave.Form.Schedule
