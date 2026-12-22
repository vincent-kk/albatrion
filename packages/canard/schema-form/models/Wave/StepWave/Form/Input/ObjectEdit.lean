import Wave.StepWave.Form.Input.Ownership
import Wave.StepWave.Form.Program

namespace Wave.StepWave.Form.ObjectEdit

open Wave.Algebra Wave.Schema
open Wave.StepWave.Tree (Raw)
open Wave.StepWave.Activity.Extras
open Ownership

variable {N : Type} (before now : Keys) (rule : String → Interpretation N)
    (fallback : String → Raw N) (raw proposal : Extras N)

-- A single field decision for both the flat and the recursive case.
-- Visit the union of old and new names. Leave other originals untouched.
def layer (descend : String → Raw N → Raw N) : Extras N :=
  let next := fun k => descend k (Lifecycle.update (rule k) (before.has k) (now.has k)
    (fallback k) (raw.read k) (proposal.read k))
  (raw.overlay ⟨before.toDomain,fun k _ => next k⟩).overlay
    ⟨now.toDomain,fun k _ => next k⟩

theorem read_layer (descend : String → Raw N → Raw N) (k : String) :
    (layer before now rule fallback raw proposal descend).read k =
      if before.has k || now.has k then
        descend k (Lifecycle.update (rule k) (before.has k) (now.has k)
          (fallback k) (raw.read k) (proposal.read k))
      else raw.read k := by
  simp only [layer,Object.read_overlay]
  cases a : before.has k <;> cases b : now.has k <;> simp [Object.read,a,b]

def originals := layer before now rule fallback raw proposal (fun _ => id)

theorem at_key (k : String) :
    (originals before now rule fallback raw proposal).read k =
      Lifecycle.update (rule k) (before.has k) (now.has k) (fallback k)
        (raw.read k) (proposal.read k) := by
  rw [originals,read_layer]
  cases before.has k <;> cases now.has k <;> rfl

-- Compare against the former two-step overlay for arbitrary object keys.
theorem overlay :
    originals before now rule fallback raw proposal =
      (raw.overlay (bindings before proposal)).overlay
        ⟨now.toDomain,fun k _ => if before.has k then proposal.read k
          else Lifecycle.start (rule k) true (fallback k) (proposal.read k)⟩ := by
  apply Object.ext
  intro k
  rw [at_key,Object.read_overlay,parent_read]
  cases b : before.has k <;> cases a : now.has k <;>
    simp [Object.read,Lifecycle.update,a,b]

theorem frozen (k : String) (off : before.has k = false) (still : now.has k = false) :
    (originals before now rule fallback raw proposal).read k = raw.read k := by
  simp [at_key,Lifecycle.update,off,still]

variable (merge : Bool) (input : Object String (Input N)) (extra : Extras N)

-- A flat surviving object. Its children can hold arbitrary values.
def edit : Edit N :=
  if merge then .merge (.object input) else .overwrite (.object input)

theorem proposal_eq :
    Value.fields (Form.apply (some (.object raw)) [] (edit merge input)) =
      proposed merge input raw := by
  cases merge <;> rfl

def preview := clean (proposed merge input extra) before

theorem result (k : String) :
    let r := Value.fields (Form.apply (some (.object raw)) [] (edit merge input))
    (originals before now rule fallback raw r).read k =
      originalAt before now merge input raw k (rule k) (fallback k) ∧
    (clean (preview before merge input extra) now).read k =
      if before.has k || now.has k then none else (proposed merge input extra).read k := by
  simp only [proposal_eq,at_key,originalAt,true_and]
  exact separate before now merge input extra k

-- An old extra never becomes the proposed field original.
theorem collision (k : String) (off : before.has k = false) (on : now.has k = true)
    (omitted : input.read k = none) :
    let r := proposed merge input raw
    (originals before now rule fallback raw r).read k =
      Lifecycle.start (rule k) true (fallback k) (if merge then raw.read k else none) ∧
    (clean (preview before merge input extra) now).read k = none := by
  simp [at_key,Lifecycle.update,off,on,Ownership.omitted _ _ _ k omitted,read_clean]

-- A split preview agrees with editing the old visible raw keys as
-- one object. The equality precedes field type interpretation.
theorem preview_eq :
    (preview before merge input extra).overlay (bindings before (proposed merge input raw)) =
      proposed merge input (extra.overlay (bindings before raw)) := by
  apply Object.ext
  intro k
  rw [parent_read,preview,read_clean]
  cases h : input.read k with
  | none =>
    simp only [Ownership.omitted _ _ _ k h,parent_read]
    cases before.has k <;> rfl
  | some v =>
    have atName (o : Extras N) : (proposed merge input o).read k =
        v.merge (if merge then o.read k else none) := by
      rw [proposed,Input.read_merge_named _ _ _ _ h]
      cases merge <;> rfl
    simp only [atName,parent_read]
    cases before.has k <;> rfl

open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (Channel)
variable {D I J : Type} {C : Channel N} (a : Program N D I J C)
    (t : Full N (Layout D) I J C)

-- Only the root has parent-only data. All children are terminals.
def extras : Nested.Data N where
  slot _ _ := none
  keys
  | [] => preview (namesAt t.1.1.shape []) merge input (t.2 [])
  | _ => Object.empty

def supply (x : Layout D) (r : Raw N) : Raw N × Nested.Data N :=
  let data := originals (namesAt t.1.1.shape []) (namesAt x [])
    (fun k => a.rule x [.key k]) (fun k => a.fallback x [.key k])
    (Value.fields t.1.1.root) (Value.fields r)
  (some (.object data),extras merge input t)

def submit :=
  change a.model namesAt depthOf (t.1,extras merge input t) [] (edit merge input)
    (supply merge input a t) some

theorem submitted (o : Extras N) (obj : t.1.1.root = some (.object o)) (k : String) :
    let u := submit merge input a t
    let x := u.1.1.shape
    let old := namesAt t.1.1.shape []
    (Value.fields u.1.1.root).read k =
      originalAt old (namesAt x []) merge input o k (a.rule x [.key k]) (a.fallback x [.key k]) ∧
    u.2 [] = residual old (namesAt x []) merge input (t.2 []) := by
  intro u x old
  refine ⟨?_,rfl⟩
  change (originals old (namesAt x []) (fun j => a.rule x [.key j])
    (fun j => a.fallback x [.key j]) (Value.fields t.1.1.root)
    (Value.fields (Form.apply t.1.1.root [] (edit merge input)))).read k = _
  rw [at_key,obj,proposal_eq]
  rfl

#print axioms read_layer
#print axioms overlay
#print axioms at_key
#print axioms frozen
#print axioms proposal_eq
#print axioms result
#print axioms collision
#print axioms preview_eq
#print axioms submitted
end Wave.StepWave.Form.ObjectEdit
