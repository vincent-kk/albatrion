import Wave.StepWave.Form.Input.ObjectEdit

namespace Wave.StepWave.Form.ObjectRoute

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Raw)
open Wave.StepWave.Activity.Extras (Extras)
open Ownership

abbrev Command (N : Type) := Bool × Object String (Input N)

variable {N : Type} (c : Command N)

-- The empty command on omission inherits the enclosing mode. A
-- non-object replacement has no object bindings to carry forward.
def child (k : String) : Command N :=
  match c.2.read k with
  | some (.object o) => (c.1,o)
  | none => (c.1,Object.empty)
  | _ => (false,Object.empty)

def localAt (c : Command N) : List String → Command N
  | [] => c
  | k :: p => localAt (child c k) p

def proposal (o : Extras N) := proposed c.1 c.2 o

theorem empty (merge : Bool) (o : Extras N) :
    proposal (merge,Object.empty) o = if merge then o else Object.empty := by
  simp [proposal,proposed]
  cases merge <;> rfl

theorem down (o : Extras N) (k : String) :
    Value.fields ((proposal c o).read k) =
      proposal (child c k) (Value.fields (o.read k)) := by
  rw [child]
  cases h : c.2.read k with
  | none =>
    rw [proposal,omitted _ _ _ k h]
    simp only [empty]
    cases c.1 <;> rfl
  | some v =>
    rw [proposal,proposed,Input.read_merge_named _ _ _ _ h]
    cases v
    case object fields =>
      cases fields
      cases m : c.1 <;> rfl
    all_goals exact (empty false _).symm

theorem along (root : Raw N) (ks : List String) :
    let p := ks.map Step.key
    Value.fields (read? (some (.object (proposal c (Value.fields root)))) p).join =
      proposal (localAt c ks) (Value.fields (read? root p).join) := by
  induction ks generalizing root c with
  | nil => rfl
  | cons k ks ih =>
    simp only [List.map_cons,read?,localAt]
    rw [← ih (child c k) ((Value.fields root).read k),← down]
    cases ks <;> rfl

theorem applied (o : Extras N) (ks : List String) :
    let p := ks.map Step.key
    let root := some (Value.object o)
    Value.fields (read? (Form.apply root [] (ObjectEdit.edit c.1 c.2)) p).join =
      proposal (localAt c ks) (Value.fields (read? root p).join) := by
  obtain ⟨m,i⟩ := c
  have eq : Form.apply (some (.object o)) [] (ObjectEdit.edit m i) =
      some (.object (proposal (m,i) o)) := by
    cases m <;> exact Input.merge_object _ _
  intro p root
  unfold root
  rw [eq]
  exact along (m,i) (some (.object o)) ks

#print axioms empty
#print axioms down
#print axioms along
#print axioms applied
end Wave.StepWave.Form.ObjectRoute
