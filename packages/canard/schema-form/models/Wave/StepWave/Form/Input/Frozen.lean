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
-- The root keeps its container kind and array extent even when empty.
def hidden (keys : List String) : Nat → Addr → Raw N → Raw N
  | 0,_,_ => none
  | n+1,p,some (.object o) =>
    let rest := o.overlay ⟨(before p).toDomain,fun k _ =>
      hidden keys n (p ++ [.key k]) (o.read k)⟩
    if keys.any rest.has then some (.object rest) else none
  | n+1,p,some (.array a) =>
    let rest := a.items.zipIdx.map fun (v,i) =>
      if before.slot p i then hidden keys n (p ++ [.index i]) v else v
    if rest.any Option.isSome then some (.array (Wave.Algebra.Array.ofItems rest)) else none
  | _+1,_,_ => none

-- The proposal determines the container kind and extent. At a surviving
-- position the two layouts determine whether to descend or keep the original.
def restore : Nat → Addr → Raw N → Raw N → Raw N
  | 0,_,_,v => v
  | n+1,p,old,some (.object o) =>
    let base := Value.fields old
    some (.object (overlay (before p) (after p) base fun k =>
      restore n (p ++ [.key k]) (base.read k) (o.read k)))
  | n+1,p,old,some (.array a) =>
    some (.array (Wave.Algebra.Array.ofObject a.length (Object.ofRead (fun i =>
      let prev := (read? old [.index i.val]).join
      if before.slot p i.val || after.slot p i.val then
        restore n (p ++ [.index i.val]) prev (a.read i)
      else prev) ⟨List.finRange a.length,fun i h => (h (List.mem_finRange i)).elim⟩)))
  | _+1,_,_,v => v

theorem object (n : Nat) (p : Addr) (old : Raw N) (o : Object String (Value N)) (k : String)
    (off : (before p).has k = false) (still : (after p).has k = false) :
    (Value.fields (restore before after (n+1) p old (some (.object o)))).read k =
      (Value.fields old).read k := by
  simp [restore,Value.fields,key,off,still]

theorem atIndex (a : Wave.Algebra.Array (Value N)) (i : Fin a.length) :
    (read? (some (.array a)) [.index i.val]).join = a.read i := by
  simp [read?,positions,i.isLt]

theorem built (n : Nat) (o : Object (Fin n) (Value N)) (i : Fin n) :
    (read? (some (.array (Wave.Algebra.Array.ofObject n o))) [.index i.val]).join = o.read i :=
  atIndex (Wave.Algebra.Array.ofObject n o) i

theorem slot (n : Nat) (p : Addr) (old : Raw N) (a : Wave.Algebra.Array (Value N))
    (i : Fin a.length) (off : before.slot p i.val = false)
    (still : after.slot p i.val = false) :
    (read? (restore before after (n+1) p old (some (.array a))) [.index i.val]).join =
      (read? old [.index i.val]).join := by
  rw [restore]
  rw [built,Object.read_ofRead]
  simp [off,still]

theorem quiet (n : Nat) (p : Addr) (v : Raw N) : restore before after n p v v = v := by
  induction n generalizing p v with
  | zero => rfl
  | succ n ih =>
    cases v with
    | none => rfl
    | some v =>
      cases v with
      | object o =>
        simp only [restore,Value.fields]
        congr 2
        apply Object.ext
        intro k
        simp [key,ih]
      | array a =>
        simp only [restore]
        congr 2
        refine Wave.Algebra.Array.ext rfl ?_
        intro i
        change Fin a.length at i
        simp [Wave.Algebra.Array.read,atIndex,ih]
        exact Object.read_ofRead _ _ _
      | _ => rfl

-- Extra data belongs to its owner. Freeze its private payload along with
-- the owner. A removed subtree cannot leave data at a recycled address.
def owners (x y : Layout D) (old result : Raw N) (xs ys : Data N) : Data N :=
  let choose := fun p => if (atSite x p).isSome || (atSite y p).isSome ||
      ((read? old p).join.isSome && (read? result p).join.isNone) then ys else xs
  ⟨fun p => choose p p, fun p => (choose p).slot p⟩

theorem sameOwners (x y : Layout D) (old result : Raw N) (xs : Data N) :
    owners x y old result xs xs = xs := by
  simp [owners]

#print axioms key
#print axioms object
#print axioms slot
#print axioms quiet
#print axioms sameOwners
end Wave.StepWave.Form.Frozen
