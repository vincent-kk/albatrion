import Checks.Recurrence.Tree.Protection.Return
import Checks.Recurrence.Tree.Protection.Release
import Checks.Recurrence.Integrated.Changing.Decisions

namespace Wave.StepWave.Tree.Protection.Decisions

open Wave.Algebra Wave.Recurrence.Settlement
open Wave.StepWave.Integrated (Channel)
open Wave.StepWave.Integrated.Changing.Decisions

variable {N X I J : Type} {C : Channel N} [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (m : Model N X I J C) (t u : Frame N X I J C) (ks ls : List String)

-- Rebuild the transient table from the root. No field projection,
-- prior observation or old declaration is needed by this function.
def calculate (root : Raw N) (shape : X) (marks : String → Addr → Bool)
    (fireF fireH : String → Bool) :=
  let s : State N X I J C :=
    ⟨root, shape, fun k => marks k [], fun _ => none, fun _ => none⟩
  let d : Interior := fun k a p => marks k (a :: p)
  let p : Packet N X := ⟨snapshot m shape root, shape, s.held, fireF, fireH, false⟩
  let keys := (m.frame shape).keys
  let fs := keys.filterMap fun k =>
    (derived (evaluator m) p k).map (fun v => (m.addr shape k, some (C.put v)))
  let hs := routed m shape (applyAll root fs)
    ((m.sources shape).flatMap fun k => pending k ((inject (evaluator m) p k).getD []))
  finish m s d (combine m s d (fs ++ hs))

theorem exact_step :
    let p := pack (evaluator m) (context m t.1) ks
    calculate m t.1.root t.1.shape (mask t.1 t.2) p.fireF p.fireH = step m t := by
  intro p
  let f := evaluator m t.1.shape
  let q : Packet N X := {p with same := false}
  have a : derived (evaluator m) q = Wave.StepWave.Integrated.ask f (context m t.1) :=
    replayF (evaluator m) (context m t.1) ks
  have b : inject (evaluator m) q = Wave.StepWave.Integrated.request f (context m t.1) :=
    replayH (evaluator m) (context m t.1) ks
  let s : State N X I J C := {t.1 with lastF := fun _ => none, lastH := fun _ => none}
  let fs := f.keys.filterMap fun k =>
    (derived (evaluator m) q k).map (fun v => (m.addr s.shape k, some (C.put v)))
  have eq : calculate m t.1.root t.1.shape (mask t.1 t.2) p.fireF p.fireH =
      finish m s t.2 (combine m s t.2
        (fs ++ routed m s.shape (applyAll s.root fs)
          ((m.sources s.shape).flatMap fun k => pending k ((inject (evaluator m) q k).getD [])))) := rfl
  unfold fs at eq
  rw [eq,a,b]
  rfl

theorem stop (ok : aligned m t.1)
    (past : ∀ k, k ∉ ks → t.1.lastF k = none ∧ t.1.lastH k = none) :
    step m t = t ↔ resolve m t.1.shape t.1.root = t.1.shape ∧
      (pack (evaluator m) (context m t.1) ks).same = true := by
  rw [criterion _ _ ok, agreement (evaluator m) (context m t.1) ks ⟨ok,past⟩]
  rfl

theorem tail_eq (next : step m t = step m u) (n : Nat) :
    trace m t (n+1) = trace m u (n+1) := by
  induction n with
  | zero => exact next
  | succ n ih => exact congrArg (step m) ih

theorem equivalent (ok : aligned m t.1) (valid : aligned m u.1)
    (past : ∀ k, k ∉ ks → t.1.lastF k = none ∧ t.1.lastH k = none)
    (other : ∀ k, k ∉ ls → u.1.lastF k = none ∧ u.1.lastH k = none)
    (raw : t.1.root = u.1.root) (shape : t.1.shape = u.1.shape)
    (marks : mask t.1 t.2 = mask u.1 u.2)
    (decisions :
      let a := pack (evaluator m) (context m t.1) ks
      let b := pack (evaluator m) (context m u.1) ls
      a.fireF = b.fireF ∧ a.fireH = b.fireH ∧ a.same = b.same) :
    (∀ i, trace m t (i+1) = trace m t i ↔ trace m u (i+1) = trace m u i) ∧
    (Diverges (trace m t) ↔ Diverges (trace m u)) := by
  have ht := exact_step m t ks
  have hu := exact_step m u ls
  dsimp only at ht hu decisions
  have next : step m t = step m u := by
    rw [← ht,← hu,marks,raw,shape,decisions.1,decisions.2.1]
  have all (i : Nat) : trace m t (i+1) = trace m t i ↔ trace m u (i+1) = trace m u i := by
    cases i with
    | zero =>
      change step m t = t ↔ step m u = u
      rw [stop m t ks ok past,stop m u ls valid other,raw,shape,decisions.2.2]
    | succ i => rw [tail_eq _ _ _ next (i+1),tail_eq _ _ _ next i]
  exact ⟨all, forall_congr' fun i => not_congr (all i)⟩

#print axioms exact_step
#print axioms stop
#print axioms tail_eq
#print axioms equivalent

end Wave.StepWave.Tree.Protection.Decisions
