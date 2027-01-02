import Wave.StepWave.Form.Laws.Reference

namespace Wave.StepWave.Form.AfterMove

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema.Controls
open Wave.StepWave.Tree
open Wave.StepWave.Integrated (Channel formula handler observed evaluateDerived request seenF seenH)
open Wave.StepWave.Activity.Extras.Nested (Data)

variable {N D I J : Type} {C : Channel N} (a : Program N D I J C)
  [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
  (t : Full N (Layout D) I J C) (fixed : a.checked t = some t)
  (xs : Data N) (x : Layout D) (raw : Raw N)
  (fromKey : String → Option String) (k old : String)
  (moved : fromKey k = some old)

include fixed in
theorem previous :
    let s := t.1.1
    let m := a.attached t.2
    s.lastF = seenF (evaluator m s.shape) (context m s) ∧
      s.lastH = seenH (evaluator m s.shape) (context m s) := by
  have eq : a.wave t = t := by
    rw [Program.checked_proposal] at fixed
    split at fixed
    · exact Option.some.inj fixed
    · contradiction
  exact ⟨congrArg (fun u => u.1.1.lastF) eq.symm,congrArg (fun u => u.1.1.lastH) eq.symm⟩

-- The path strings can change during a move. Compare the arguments
-- actually observed at the two locations, in their original order.
include fixed moved in
theorem derived (i : I)
    (was : formula (a.frame t.1.1.shape) t.1.1.shape old = some i)
    (now : formula (a.frame x) x k = some i) :
    let m := a.attached xs
    let b := a.attached t.2
    let s := t.1.1
    let u := transfer m x raw b s fromKey
    let args := fun (model : Model N (Layout D) I J C) (v : State N (Layout D) I J C) name =>
      (a.expr name i).readings (observed (evaluator model v.shape) (context model v))
    evaluateDerived (evaluator m x) (context m u) k =
      if args b s old = args m u k then none else some ((a.expr k i).eval (args m u k)) := by
  intro m b s u args
  have past : (context m u).lastF k = some (i,args b s old) := by
    change (fromKey k).bind s.lastF = _
    rw [moved,Option.bind_some]
    change t.1.1.lastF old = _
    rw [(previous a t fixed).1,seenF]
    change (formula (a.frame t.1.1.shape) t.1.1.shape old).map _ = _
    rw [was]; rfl
  have cur : seenF (evaluator m x) (context m u) k = some (i,args m u k) := by
    unfold seenF
    change (formula (a.frame x) x k).map _ = _
    rw [now]; rfl
  rw [evaluateDerived,Integrated.onChange,cur,Option.bind_some,past]
  simp only [Option.some.injEq,Prod.mk.injEq,true_and,Option.isSome_some,Bool.true_or,ite_true]
  rfl

include fixed moved in
theorem inject (j : J)
    (was : handler (a.frame t.1.1.shape) t.1.1.shape old = some j)
    (now : handler (a.frame x) x k = some j) :
    let m := a.attached xs
    let b := a.attached t.2
    let s := t.1.1
    let u := transfer m x raw b s fromKey
    let get := observed (evaluator m x) (context m u)
    let last := observed (evaluator b s.shape) (context b s) old
    request (evaluator m x) (context m u) k =
      if last = get k then none else some (a.body k j (get k) get) := by
  intro m b s u get last
  have past : (context m u).lastH k = some (j,last) := by
    change (fromKey k).bind s.lastH = _
    rw [moved,Option.bind_some]
    change t.1.1.lastH old = _
    rw [(previous a t fixed).2,seenH]
    change (handler (a.frame t.1.1.shape) t.1.1.shape old).map _ = _
    rw [was]; rfl
  have cur : seenH (evaluator m x) (context m u) k = some (j,get k) := by
    unfold seenH
    change (handler (a.frame x) x k).map _ = _
    rw [now]; rfl
  rw [request,Integrated.onChange,cur,Option.bind_some,past]
  simp only [Option.some.injEq,Prod.mk.injEq,true_and]
  rfl

#print axioms previous
#print axioms derived
#print axioms inject
end Wave.StepWave.Form.AfterMove
