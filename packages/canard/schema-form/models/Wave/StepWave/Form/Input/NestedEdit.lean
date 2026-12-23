import Wave.StepWave.Form.Input.NestedPath
import Wave.StepWave.Form.Settlement.Checked

namespace Wave.StepWave.Form.NestedEdit

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Activity.Extras (Extras clean)
open Wave.StepWave.Activity.Extras.Nested (Names Data prune)
open Wave.StepWave.Integrated (Channel)
open Wave.StepWave.Form.Schema (namesAt depthOf)
open ObjectRoute (Command localAt)

variable {N D I J : Type} {C : Channel N}
    (c : Command N) (before now : Names) (xs : Data N)

def keys : Addr → Option (List String)
  | [] => some []
  | .key k :: p => (keys p).map (k :: ·)
  | .index _ :: _ => none

theorem decode (ks : List String) : keys (ks.map Step.key) = some ks := by
  induction ks with
  | nil => rfl
  | cons k ks ih => simp [keys,ih]

-- Object commands only. The existing array movement model supplies its
-- own origin map for indexed paths.
def preview : Data N where
  slot := xs.slot
  keys p :=
    match keys p with
    | none => xs p
    | some ks =>
      let cmd := localAt c ks
      ObjectEdit.preview (before p) cmd.1 cmd.2 (xs p)

-- A hidden owner receives no local edit. An extra value supplied in its
-- place belongs to the nearest visible parent.
def owners (root : Raw N) : Data N where
  slot p i := if i < (positions (read? root p).join).length then xs.slot p i else none
  keys p :=
    match (read? root p).join with
    | some (.object _) =>
      if Partition.inside before [] p || Partition.inside now [] p then preview c before xs p
      else xs p
    | _ => Object.empty

theorem separate (root : Raw N) (ks : List String) (o : Extras N)
    (present : (read? root (ks.map Step.key)).join = some (.object o))
    (live : Partition.inside before [] (ks.map Step.key) ||
            Partition.inside now [] (ks.map Step.key)) :
    let p := ks.map Step.key
    let cmd := localAt c ks
    prune now (owners c before now xs root) p =
      Ownership.residual (before p) (now p) cmd.1 cmd.2 (xs p) := by
  simp only [prune,owners,present,live,ite_true,preview,decode]
  rfl

theorem hidden (root : Raw N) (p : Addr) (o : Extras N)
    (present : (read? root p).join = some (.object o))
    (off : Partition.inside before [] p = false)
    (still : Partition.inside now [] p = false) :
    owners c before now xs root p = xs p := by
  simp [owners,present,off,still]

variable (a : Program N D I J C) (t : Full N (Layout D) I J C)

-- An existing root object, nested object owners and scalar leaves.
-- The fallback parameter supplies effective defaults at entering leaves.
def supply (x : Layout D) (v : Raw N) : Raw N × Data N :=
  let y := t.1.1.shape
  let r := NestedOriginal.assemble (namesAt y) (namesAt x) (a.rule x) (a.fallback x)
    (Supply.keyNames x) (max (depthOf y) (depthOf x)) [] t.1.1.root v
  (r,owners c (namesAt y) (namesAt x) t.2 r)

def submit :=
  change a.model namesAt depthOf (t.1,preview c (namesAt t.1.1.shape) t.2)
    [] (ObjectEdit.edit c.1 c.2) (supply c a t) some

theorem snapshot :
    let u := submit c a t
    let old := a.attached (preview c (namesAt t.1.1.shape) t.2)
    let v := Form.apply t.1.1.root [] (ObjectEdit.edit c.1 c.2)
    u.1.1.shape = Tree.resolve old t.1.1.shape v ∧
    u.1.1.root = (supply c a t u.1.1.shape v).1 ∧
    u.2 = prune (namesAt u.1.1.shape)
      (owners c (namesAt t.1.1.shape) (namesAt u.1.1.shape) t.2 u.1.1.root) :=
  ⟨rfl,rfl,rfl⟩

theorem ready (past : List String)
    (cover : ∀ k, k ∉ past → t.1.1.lastF k = none ∧ t.1.1.lastH k = none)
    (ok : (submit c a t).1.1.shape.isSome = true) :
    Checked.ready a (submit c a t) past := by
  have h := Form.atomic a.model namesAt depthOf
    (t.1,preview c (namesAt t.1.1.shape) t.2) [] (ObjectEdit.edit c.1 c.2)
    (supply c a t) some
  exact ⟨cover,h.2.2.1,h.2.2.2,ok⟩

#print axioms decode
#print axioms separate
#print axioms hidden
#print axioms snapshot
#print axioms ready
end Wave.StepWave.Form.NestedEdit
