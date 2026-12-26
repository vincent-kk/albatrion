import Wave.StepWave.Tree.Basic
import Checks.Recurrence.Tree.Writes

namespace Wave.StepWave.Tree

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema Wave.Schema.Controls
open Wave.StepWave.Integrated

variable {N X I J : Type} {C : Channel N}
    (m : Model N X I J C) (s : State N X I J C)

def marks :=
  ((m.frame s.shape).keys.filter s.held).map (m.addr s.shape)

def finish (proposal : Raw N) := complete m s (restore s.root (marks m s) proposal)

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

def step := finish m s (applyAll s.root (formulas m s ++ injections m s))

def trace : Nat → State N X I J C
  | 0 => s
  | n + 1 => step m (trace n)

end Wave.StepWave.Tree
