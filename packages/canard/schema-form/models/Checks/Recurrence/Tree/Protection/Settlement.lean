import Wave.Recurrence.Settlement.Laws
import Checks.Recurrence.Tree.Protection.Basic

namespace Wave.StepWave.Tree.Protection

open Wave.Algebra Wave.Recurrence.Settlement Wave.StepWave.Integrated

variable {N X I J : Type} {C : Channel N} (m : Model N X I J C)
    (t : Frame N X I J C)

-- Positions never grow inside an uninterrupted appearance.
theorem continuous [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (k : String) (n : Nat)
    (on : ∀ i ≤ n, active (m.frame (trace m t i).1.shape) (trace m t i).1.shape k = true) :
    (trace m t n).1.held k = t.1.held k ∧ (trace m t n).2 k = t.2 k := by
  induction n with
  | zero => exact ⟨rfl,rfl⟩
  | succ i ih =>
    obtain ⟨h, d⟩ := ih (fun j le => on j (by omega))
    let s := (trace m t i).1
    let y := (trace m t (i+1)).1.shape
    have before : active (m.frame s.shape) s.shape k = true := on i (by omega)
    have now : active (m.frame y) y k = true := on (i+1) (by omega)
    constructor
    · change carry m s y k = _
      simp only [carry, before, now, ite_true, Bool.true_and]
      exact h
    · funext a p
      have eq (v : Raw N) : advanceMarks m s (trace m t i).2 v y k a p = t.2 k a p := by
        simp [advanceMarks, before, now, d]
      exact eq _

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

theorem valid_next : aligned m (step m t).1 := after m t.1 t.2 _

theorem previous (k : String) (out : k ∉ (m.frame t.1.shape).keys) :
    (step m t).1.lastF k = none ∧ (step m t).1.lastH k = none := next_cover m t.1 k out

theorem criterion (ok : aligned m t.1) :
    step m t = t ↔ resolve m t.1.shape t.1.root = t.1.shape ∧
      seenF (evaluator m t.1.shape) (context m t.1) = t.1.lastF ∧
      seenH (evaluator m t.1.shape) (context m t.1) = t.1.lastH :=
  (fixed m t.1 t.2 ok).trans (Tree.fixed_iff m t.1 ok)

-- The test takes the finite prior cover and an independently verified
-- structural comparison. It never compares the masks as functions.
theorem test (ok : aligned m t.1) (ks : List String)
    (past : ∀ k, k ∉ ks → t.1.lastF k = none ∧ t.1.lastH k = none)
    (same : Bool) (correct : same = true ↔ resolve m t.1.shape t.1.root = t.1.shape) :
    let f := evaluator m t.1.shape
    let c := context m t.1
    (same && (f.keys ++ ks).all fun k =>
      decide (seenF f c k = t.1.lastF k ∧ seenH f c k = t.1.lastH k)) = true ↔ step m t = t :=
  (Tree.test _ _ ok ks past same correct).trans (fixed m t.1 t.2 ok).symm

theorem divergence (ok : aligned m t.1) :
    Diverges (trace m t) ↔ ∀ n, let s := (trace m t n).1
      ¬ (resolve m s.shape s.root = s.shape ∧
        seenF (evaluator m s.shape) (context m s) = s.lastF ∧
        seenH (evaluator m s.shape) (context m s) = s.lastH) := by
  unfold Diverges
  apply forall_congr'
  intro n
  have valid : aligned m (trace m t n).1 := by
    cases n with
    | zero => exact ok
    | succ n => exact valid_next _ _
  exact not_congr (criterion _ _ valid)

#print axioms continuous
#print axioms valid_next
#print axioms previous
#print axioms criterion
#print axioms test
#print axioms divergence

end Wave.StepWave.Tree.Protection
