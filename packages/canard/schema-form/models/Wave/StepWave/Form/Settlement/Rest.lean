import Wave.StepWave.Form.Settlement.Recovery
import Wave.StepWave.Form.Laws.AfterMove
import Wave.StepWave.Form.Input.Replacement

namespace Wave.StepWave.Form.Rest

open Wave.StepWave.Tree
open Wave.StepWave.Integrated (Channel seenF seenH)
open Wave.StepWave.Activity.Extras.Nested (Data)
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Transition (Frame)

variable {N D I J : Type} {C : Channel N} (a : Program N D I J C)
    (t : Frame N D I J C)

-- Only for the boundary between two inputs to the same program.
def save := (t.1.1.root,t.1.1.shape,t.2)

def load (data : Raw N × Layout D × Data N) : Frame N D I J C :=
  let (r,x,xs) := data
  let m := a.attached xs
  let s : State N (Layout D) I J C :=
    ⟨r,x,fun _ => false,fun _ => none,fun _ => none⟩
  let f := evaluator m x
  let c := context m s
  (({s with lastF := seenF f c, lastH := seenH f c},fun _ _ _ => false),xs)

theorem roundtrip (data : Raw N × Layout D × Data N) : save (load a data) = data := rfl

theorem reading (p : Addr) : Boundary.field a (load a (save t)) p = Boundary.field a t p := rfl

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (fixed : a.checked t = some t)

include fixed in
theorem release :
    load a (save t) =
      (({t.1.1 with held := fun _ => false},fun _ _ _ => false),t.2) := by
  obtain ⟨f,h⟩ := AfterMove.previous a t fixed
  let m := a.attached t.2
  let g := evaluator m t.1.1.shape
  let c := context m t.1.1
  change (({t.1.1 with held := fun _ => false, lastF := seenF g c, lastH := seenH g c},
    fun _ _ _ => false),t.2) = _
  rw [show seenF g c = t.1.1.lastF from f.symm,show seenH g c = t.1.1.lastH from h.symm]

include fixed in
theorem settled : a.checked (load a (save t)) = some (load a (save t)) := by
  have h := Checked.next a t t fixed
  obtain ⟨_,aligned,apart,live⟩ := h.2
  have stable := (a.observations t apart aligned).mp
    h.1.symm
  let u := load a (save t)
  have same : a.wave u = u := by
    apply (a.observations u apart
      (fun _ _ => rfl)).mpr
    unfold u
    rw [release a t fixed]
    exact stable
  change (if (a.wave u).1.1.shape.isSome then some (a.wave u) else none) = some u
  rw [same,ite_eq_left (show u.1.1.shape.isSome = true from live)]

-- Re-use the supplied operation and origin map, including arbitrary
-- changes of address. No assumption on their contents is needed here.
include fixed in
theorem atomic (p : Addr) (e : Edit N) (supply : Layout D → Raw N → Raw N × Data N)
    (origin : String → Option String) :
    change a.model namesAt depthOf (load a (save t)) p e supply origin =
      change a.model namesAt depthOf t p e supply origin := by
  rw [release a t fixed]
  rfl

include fixed in
theorem submit (c : ObjectRoute.Command N) :
    NestedEdit.submit c a (load a (save t)) = NestedEdit.submit c a t := by
  rw [release a t fixed]
  rfl

include fixed in
theorem replace (own : Addr → Raw N) (rs : Rows N) :
    Replacement.replace a own (load a (save t)) rs = Replacement.replace a own t rs := by
  rw [release a t fixed]
  rfl

include fixed in
theorem edit [DecidableEq D] (c : ObjectRoute.Command N) (budget : Nat) :
    Transition.edit a budget (load a (save t)) c = Transition.edit a budget t c := by
  unfold Transition.edit
  rw [submit a t fixed]
  rfl

-- Compare retaining the full state with restoring only at each boundary.
-- A missing command denotes reset. Each attempt has its own wave budget.
theorem history [DecidableEq D] (snapshot : Raw N → Raw N)
    (s : Recovery.Saved N D I J C) (prior : a.checked s.current = some s.current)
    (cs : List (Nat × Option (ObjectRoute.Command N))) :
    let project := fun v : Recovery.Saved N D I J C =>
      {v with current := load a (save v.current)}
    let run := fun (old : Option (Recovery.Saved N D I J C))
        (e : Nat × Option (ObjectRoute.Command N)) =>
      old.bind fun v => match e.2 with
        | none => Recovery.reset a e.1 snapshot v
        | some c => Recovery.change a e.1 v c
    let short := fun old e => (run old e).map project
    ∃ u, cs.foldl run (some s) = some u ∧ cs.foldl short (some (project s)) = some (project u) ∧
      u.initial = s.initial ∧ a.checked u.current = some u.current ∧
      a.checked (project u).current = some (project u).current := by
  intro project run short
  induction cs generalizing s with
  | nil => exact ⟨s,rfl,rfl,rfl,prior,settled a s.current prior⟩
  | cons e cs ih =>
    have next : ∃ v, run (some s) e = some v ∧ v.initial = s.initial ∧
        a.checked v.current = some v.current := by
      obtain ⟨budget,_ | c⟩ := e
      · exact Recovery.resetState a budget snapshot s prior
      · exact Recovery.ordinary a budget s prior c
    have keep (out : Option (Option (Frame N D I J C))) :
        (Recovery.retain (some (project s)) s.initial out).map project =
          (Recovery.retain (some s) s.initial out).map project := by
      cases out with
      | none => rfl
      | some r => cases r <;> rfl
    have same : short (some (project s)) e = (run (some s) e).map project := by
      obtain ⟨budget,_ | c⟩ := e
      · exact keep (Transition.boot a budget snapshot s.initial)
      · change (Recovery.retain (some (project s)) s.initial
          (Transition.edit a budget (load a (save s.current)) c)).map project = _
        rw [edit a s.current prior c budget]
        exact keep (Transition.edit a budget s.current c)
    obtain ⟨v,step,base,ok⟩ := next
    obtain ⟨u,full,small,original,done,restored⟩ := ih v ok
    refine ⟨u,?_,?_,original.trans base,done,restored⟩
    · rw [List.foldl_cons,step]; exact full
    · rw [List.foldl_cons,same,step]; exact small

#print axioms roundtrip
#print axioms reading
#print axioms release
#print axioms settled
#print axioms atomic
#print axioms submit
#print axioms replace
#print axioms edit
#print axioms history
end Wave.StepWave.Form.Rest
