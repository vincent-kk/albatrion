import Wave.StepWave.Tree.Settlement
import Checks.Recurrence.Tree.Basic

namespace Wave.StepWave.Tree

open Wave.Algebra Wave.Schema Wave.Recurrence
open Wave.StepWave.Integrated

variable {N X I J : Type} {C : Channel N}
    (m : Model N X I J C) (s : State N X I J C)

theorem after (tree : Raw N) : aligned m (finish m s tree) := by
  intro k
  let y := (finish m s tree).shape
  change active (m.frame y) y k = false → carry m s y k = false
  intro off
  simp [carry, grant, off]

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

theorem fixed_iff (ok : aligned m s) :
    step m s = s ↔
    resolve m s.shape s.root = s.shape ∧
    seenF (evaluator m s.shape) (context m s) = s.lastF ∧
    seenH (evaluator m s.shape) (context m s) = s.lastH :=
  fixed_using m s ok (fun ws => restore s.root (marks m s) (applyAll s.root ws))
    (restore_self _ _)

theorem test (ok : aligned m s) (ks : List String)
    (covered : ∀ k, k ∉ ks → s.lastF k = none ∧ s.lastH k = none)
    (same : Bool) (correct : same = true ↔ resolve m s.shape s.root = s.shape) :
    let f := evaluator m s.shape
    let t := context m s
    (same && (f.keys ++ ks).all fun k =>
      decide (seenF f t k = s.lastF k ∧ seenH f t k = s.lastH k)) = true ↔ step m s = s := by
  exact (compare_observations m s ks covered same correct).trans (fixed_iff m s ok).symm

theorem next_cover (k : String) (out : k ∉ (m.frame s.shape).keys) :
    (step m s).lastF k = none ∧ (step m s).lastH k = none :=
  outside (evaluator m s.shape) (context m s) k out

#print axioms after
#print axioms fixed_iff
#print axioms test
#print axioms next_cover

end Wave.StepWave.Tree
