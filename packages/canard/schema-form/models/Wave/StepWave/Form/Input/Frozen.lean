import Wave.StepWave.Form.Structure.Layout

namespace Wave.StepWave.Form.Frozen

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave.Tree
open Wave.StepWave.Activity.Extras.Nested (Names Data)
open Wave.StepWave.Form.Schema (atSite)

variable {N D : Type}

-- Both external edits and waves visit exactly the union of field names.
-- The base supplies the private subtree at every other name, even if absent.
def overlay (before after : Object String Unit) (base : Object String (Value N))
    (next : String → Raw N) :=
  (base.overlay ⟨before.toDomain,fun k _ => next k⟩).overlay
    ⟨after.toDomain,fun k _ => next k⟩

theorem key (before after : Object String Unit) (base : Object String (Value N))
    (next : String → Raw N) (k : String) :
    (overlay before after base next).read k =
      if before.has k || after.has k then next k else base.read k := by
  simp only [overlay,Object.read_overlay]
  cases a : before.has k <;> cases b : after.has k <;> simp [Object.read,a,b]

variable (before after : Names)

-- Remove live values from the private tree when their owner takes
-- custody. Keep only paths needed to reach already frozen descendants.
-- A new child without an origin has nothing to freeze.
def present (root : Raw N) (p : Addr) := (read? root p).join.isSome

def hidden (origin : Addr → Bool) (keys : List String) : Nat → Addr → Raw N → Raw N
  | 0,_,_ => none
  | n+1,p,some (.object o) =>
    let rest := o.overlay ⟨o.toDomain,fun k _ =>
      let q := p ++ [.key k]
      if (before p).has k then hidden origin keys n q (o.read k)
      else (o.read k).filter fun _ => origin q⟩
    if keys.any rest.has then some (.object rest) else none
  | n+1,p,some (.array a) =>
    let rest := a.items.zipIdx.map fun (v,i) =>
      let q := p ++ [.index i]
      if before.slot p i then hidden origin keys n q v else v.filter fun _ => origin q
    if rest.any Option.isSome then some (.array (Wave.Algebra.Array.ofItems rest)) else none
  | _+1,_,_ => none

-- The selected parent precedes materialization by descendant defaults.
-- Only positions in a continuing container have a private predecessor.
variable (selected : Addr → Raw N)

def continuing (p : Addr) (old : Raw N) : Bool :=
  match old, selected p with
  | some (.object _), some (.object _) | some (.array _), some (.array _) => true
  | _, _ => false

-- At the first edge absent from both layouts, restore takes the entire
-- subtree from its parent. The same decision governs all nested owners.
def inherits (old : Raw N) (p : Addr) : Addr → Bool
  | [] => false
  | k :: tail =>
    let live := Activity.Extras.Nested.allowed before p k ||
      Activity.Extras.Nested.allowed after p k
    let prior := (read? old p).join
    let same := continuing selected p prior
    match k with
    | .key _ => if live then inherits old (p ++ [k]) tail else same
    | .index i => same && decide (i < (positions prior).length) &&
        decide (i < (positions (selected p)).length) &&
        (!live || inherits old (p ++ [k]) tail)

def restore : Nat → Addr → Raw N → Raw N → Raw N
  | 0,_,_,v => v
  | n+1,p,old,some (.object o) =>
    let base := Value.fields old
    let inherited := if continuing selected p old then base else o
    some (.object (overlay (before p) (after p) inherited fun k =>
      restore n (p ++ [.key k]) (base.read k) (o.read k)))
  | n+1,p,old,some (.array a) =>
    if !continuing selected p old then some (.array a) else
    some (.array (Wave.Algebra.Array.ofObject a.length (Object.ofRead (fun i =>
      let prev := (read? old [.index i.val]).join
      if (positions old).length ≤ i.val then a.read i
      else if before.slot p i.val || after.slot p i.val then
        restore n (p ++ [.index i.val]) prev (a.read i)
      else prev) ⟨List.finRange a.length,fun i h => (h (List.mem_finRange i)).elim⟩)))
  | _+1,_,_,v => v

theorem object (n : Nat) (p : Addr) (old : Raw N) (o : Object String (Value N)) (k : String)
    (off : (before p).has k = false) (still : (after p).has k = false) :
    (Value.fields (restore before after selected (n+1) p old (some (.object o)))).read k =
      (if continuing selected p old then Value.fields old else o).read k := by
  simp [restore,Value.fields,key,off,still]

theorem atIndex (a : Wave.Algebra.Array (Value N)) (i : Fin a.length) :
    (read? (some (.array a)) [.index i.val]).join = a.read i := by
  simp [read?,positions,i.isLt]

theorem built (n : Nat) (o : Object (Fin n) (Value N)) (i : Fin n) :
    (read? (some (.array (Wave.Algebra.Array.ofObject n o))) [.index i.val]).join = o.read i :=
  atIndex (Wave.Algebra.Array.ofObject n o) i

theorem slot (n : Nat) (p : Addr) (old : Raw N) (a : Wave.Algebra.Array (Value N))
    (i : Fin a.length) (same : continuing selected p old = true)
    (existsAt : i.val < (positions old).length) (off : before.slot p i.val = false)
    (still : after.slot p i.val = false) :
    (read? (restore before after selected (n+1) p old (some (.array a))) [.index i.val]).join =
      (read? old [.index i.val]).join := by
  simp [restore,same,built,Object.read_ofRead,off,still, Nat.not_le.mpr existsAt]

theorem newSlot (n : Nat) (p : Addr) (old : Raw N) (a : Wave.Algebra.Array (Value N))
    (i : Fin a.length) (fresh : (positions old).length ≤ i.val) :
    (read? (restore before after selected (n+1) p old (some (.array a))) [.index i.val]).join =
      a.read i := by
  rw [restore]
  split
  · exact atIndex _ _
  · rw [built,Object.read_ofRead]
    simp [fresh]

theorem quiet (n : Nat) (p : Addr) (v : Raw N) : restore before after selected n p v v = v := by
  induction n generalizing p v with
  | zero => rfl
  | succ n ih =>
    cases v with
    | none => rfl
    | some v =>
      cases v with
      | object o =>
        simp only [restore,Value.fields,ite_self]
        congr 2
        apply Object.ext
        intro k
        simp [key,ih]
      | array a =>
        simp only [restore]
        split
        · rfl
        congr 2
        refine Wave.Algebra.Array.ext rfl ?_
        intro i
        change Fin a.length at i
        simp [Wave.Algebra.Array.read,atIndex,ih,positions]
        exact Object.read_ofRead _ _ _
      | _ => rfl

-- Only a surviving dormant owner retains its independent payload.
def owners (x y : Layout D) (survives : Addr → Bool) (old fresh : Data N) : Data N :=
  let atPath := fun q =>
    if (atSite x q).isSome || (atSite y q).isSome || !survives q then fresh else old
  ⟨fun p => atPath p p,fun p => (atPath p).slot p⟩

theorem sameOwners (x y : Layout D) (survives : Addr → Bool) (xs : Data N) :
    owners x y survives xs xs = xs := by simp [owners]

#print axioms key
#print axioms object
#print axioms slot
#print axioms newSlot
#print axioms quiet
#print axioms sameOwners
end Wave.StepWave.Form.Frozen
