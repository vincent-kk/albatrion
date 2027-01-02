import Wave.StepWave.Tree.Protection.Basic
import Checks.Recurrence.Tree.Settlement

namespace Wave.StepWave.Tree.Protection

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave.Integrated
open Wave.Algebra.Value.Protection

variable {N X I J : Type} {C : Channel N} (m : Model N X I J C)
    (s : State N X I J C) (d : Interior)

def restoreOne (proposal : Raw N) (k : String) : Raw N :=
  let p := m.addr s.shape k
  if s.held k then
    match (read? s.root p).join with
    | none => proposal
    | some v => modify proposal p (mix (mask s d k) (some v))
  else proposal

def combine (ws : List (Change N)) :=
  (m.frame s.shape).keys.foldl (restoreOne m s d) (applyAll s.root ws)

theorem unchanged_one (k : String) : restoreOne m s d s.root k = s.root := by
  unfold restoreOne
  dsimp only
  cases h : read? s.root (m.addr s.shape k) with
  | none => simp
  | some v =>
    cases v with
    | none => simp
    | some v =>
      split
      · exact modify_present _ _ _ h (self _ _)
      · rfl

theorem empty : combine m s d [] = s.root := by
  change (m.frame s.shape).keys.foldl (restoreOne m s d) s.root = _
  induction (m.frame s.shape).keys with
  | nil => rfl
  | cons k ks ih => rw [List.foldl_cons, unchanged_one, ih]

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

def step (t : Frame N X I J C) :=
  finish m t.1 t.2 (combine m t.1 t.2 (formulas m t.1 ++ injections m t.1))

def trace (t : Frame N X I J C) : Nat → Frame N X I J C
  | 0 => t
  | i+1 => step m (trace t i)

theorem fixed (ok : aligned m s) :
    step m (s, d) = (s, d) ↔ Tree.step m s = s := by
  let v := combine m s d (formulas m s ++ injections m s)
  have cmp : Tree.complete m s v = s ↔ Tree.step m s = s :=
    (fixed_using m s ok (combine m s d) (empty _ _ _)).trans (Tree.fixed_iff _ _ ok).symm
  change finish m s d v = (s, d) ↔ _
  rw [← cmp]
  constructor
  · intro h
    have same : resolve m s.shape v = s.shape := congrArg (fun t => t.1.shape) h
    rw [stationary _ _ _ _ same] at h
    exact congrArg Prod.fst h
  · intro h
    rw [stationary _ _ _ _ (congrArg State.shape h), h]

#print axioms unchanged_one
#print axioms empty
#print axioms fixed

end Wave.StepWave.Tree.Protection
