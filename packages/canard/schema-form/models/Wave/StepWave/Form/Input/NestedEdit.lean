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
def edited : Data N :=
  let keep := fun p =>
    if Partition.inside before [] p || Partition.inside now [] p then preview c before xs p
    else xs p
  { xs with keys := keep }

def owners (root : Raw N) : Data N :=
  Partition.owned root (edited c before now xs)

theorem separate (root : Raw N) (ks : List String) (o : Extras N)
    (present : (read? root (ks.map Step.key)).join = some (.object o))
    (live : Partition.inside before [] (ks.map Step.key) ||
            Partition.inside now [] (ks.map Step.key)) :
    let p := ks.map Step.key
    let cmd := localAt c ks
    prune now (owners c before now xs root) p =
      Ownership.residual (before p) (now p) cmd.1 cmd.2 (xs p) := by
  simp only [prune,owners,edited,Partition.owned,present,live,ite_true,preview,decode]
  rfl

theorem hidden (root : Raw N) (p : Addr) (o : Extras N)
    (present : (read? root p).join = some (.object o))
    (off : Partition.inside before [] p = false)
    (still : Partition.inside now [] p = false) :
    owners c before now xs root p = xs p := by
  simp [owners,edited,Partition.owned,present,off,still]

variable (a : Program N D I J C) (t : Full N (Layout D) I J C)

-- Both halves of a first object use the receiving declarations.
-- An owner that disappears on this edit still receives its last input.
def receiving (y x : Layout D) (p : Addr) :=
  if (Schema.atSite x p).isSome then x else y

-- A live child also takes its last write when it closes. A former
-- declaration without a child has no such claim.
def routes (x : Layout D) : Names :=
  let y := t.1.1.shape
  { namesAt y with keys := fun p =>
    match (read? t.1.1.root p).join with
    | some (.object _) => namesAt y p
    | _ => (Supply.reserved (receiving y x p) a p).overlay
        ⟨(namesAt y p).toDomain,fun _ _ => some ()⟩ }

local instance : DecidableEq Step := Schema.eqStep

def recipients (y x : Layout D) := (Schema.pathsOf y ++ Schema.pathsOf x).eraseDups

-- The selection is made once per first owner, including an owner
-- whose address was missing from the preceding layout.
def receive (y x : Layout D) (old v : Raw N)
    (data : Raw N × Data N) (p : Addr) :=
  match (read? old p).join, (read? v p).join with
  | some (.object _), _ => data
  | _, some (.object o) =>
    Partition.replace (Supply.reserved (receiving y x p) a) p data.1 data.2 (some (.object o))
  | _, _ => data

-- The atomic proposal supplies entering originals. A new default
-- replaces the former owner's whole private subtree, even at equal length.
def incoming (x : Layout D) (v : Raw N) :=
  let y := t.1.1.shape
  let m := a.entryModel y v v t.2
  let grants := Tree.enter m {t.1.1 with root := v} x
  let prior := edited c (namesAt y) (namesAt x) t.2
  let received := (recipients y x).foldl (receive a y x t.1.1.root v) (t.1.1.root,prior)
  let base := a.defaultBase x v grants received
  -- An unbroken path to an existing owner receives the edit directly.
  let atOwner := fun p => if Partition.inside (namesAt y) [] p then preview c (routes a t x) t.2 else base.2
  (base.1, (⟨fun p => atOwner p p,fun p => (atOwner p).slot p⟩ : Data N))

def reassigned (x : Layout D) (v : Raw N) : Raw N × Data N :=
  let y := t.1.1.shape
  let base := incoming c a t x v
  let fallback := fun p => Partition.strip (Supply.reserved x a) p (a.fallback x p)
  let r := NestedOriginal.assemble (namesAt y) (namesAt x) (a.rule x) fallback
    (Supply.keyNames x) (max (depthOf y) (depthOf x)) [] base.1 v
  a.rehome y x (Frozen.present t.1.1.root) (v,preview c (namesAt y) t.2) (r,base.2)

def supply (x : Layout D) (v : Raw N) : Raw N × Data N :=
  let data := reassigned c a t x v
  (data.1,Partition.owned data.1 data.2)

def submit :=
  change a.model namesAt depthOf (t.1,preview c (namesAt t.1.1.shape) t.2)
    [] (ObjectEdit.edit c.1 c.2) (supply c a t) some (a.entrySource t.1.1.shape (preview c (namesAt t.1.1.shape) t.2))

theorem snapshot :
    let u := submit c a t
    let old := a.attached (preview c (namesAt t.1.1.shape) t.2)
    let v := Form.apply t.1.1.root [] (ObjectEdit.edit c.1 c.2)
    u.1.1.shape = Tree.resolve old t.1.1.shape v ∧
    u.1.1.root = (supply c a t u.1.1.shape v).1 ∧
    u.2 = prune (namesAt u.1.1.shape)
      (Partition.owned u.1.1.root (reassigned c a t u.1.1.shape v).2) :=
  ⟨rfl,rfl,rfl⟩

theorem ready (past : List String)
    (cover : ∀ k, k ∉ past → t.1.1.lastF k = none ∧ t.1.1.lastH k = none)
    (ok : (submit c a t).1.1.shape.isSome = true) :
    Checked.ready a (submit c a t) past := by
  have h := Form.atomic a.model namesAt depthOf
    (t.1,preview c (namesAt t.1.1.shape) t.2) [] (ObjectEdit.edit c.1 c.2)
    (supply c a t) some (a.entrySource t.1.1.shape (preview c (namesAt t.1.1.shape) t.2))
  exact ⟨cover,h.2.2.1,h.2.2.2,ok⟩

#print axioms decode
#print axioms separate
#print axioms hidden
#print axioms snapshot
#print axioms ready
end Wave.StepWave.Form.NestedEdit
