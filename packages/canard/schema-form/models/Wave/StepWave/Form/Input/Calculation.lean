import Wave.StepWave.Form.Input.Partition

namespace Wave.StepWave.Form.Partition

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave.Tree
open Wave.StepWave.Activity.Extras.Nested (Names Data allowed)
local instance : DecidableEq Step := Schema.eqStep

variable {N : Type} (names : Names)

-- Stop at the first parent-owned component. The remaining path is
-- interpreted entirely inside that one opaque value.
def cut (p : Addr) : Addr → Addr × Addr
  | [] => (p, [])
  | k :: q => if allowed names p k then cut (p ++ [k]) q else (p,k :: q)

theorem covered (p q : Addr) (on : inside names p q = true) :
    cut names p q = (p ++ q,[]) := by
  induction q generalizing p with
  | nil => simp [cut]
  | cons k q ih =>
    obtain ⟨here,below⟩ := Bool.and_eq_true_iff.mp on
    simp [cut,here,ih _ below]

theorem boundary (p q : Addr) (k : Step) (rest : Addr)
    (on : inside names p q = true) (off : allowed names (p ++ q) k = false) :
    cut names p (q ++ k :: rest) = (p ++ q,k :: rest) := by
  induction q generalizing p with
  | nil => simp at off; simp [cut,off]
  | cons h q ih =>
    obtain ⟨here,below⟩ := Bool.and_eq_true_iff.mp on
    simp only [List.cons_append,cut,here,ite_true]
    simpa using ih _ below (by simpa using off)

-- A key requires an object, an index an array. When a request
-- changes a container kind, the old kind's payloads cannot reappear
-- through a later write in the same batch.
def keeps : Addr → Addr → Bool → Bool
  | [], _, _ => false
  | .key _ :: _, [], object => object
  | .index _ :: _, [], object => !object
  | .key k :: p, .key j :: q, object => k != j || keeps p q object
  | .index i :: p, .index j :: q, object => i != j || keeps p q object
  | _, _, _ => false

theorem shorter (p r q : Addr) (object : Bool) (h : keeps p q object = true) :
    keeps (p ++ r) q object = true := by
  induction p generalizing q with
  | nil => contradiction
  | cons k p ih =>
    cases q with
    | nil => cases k <;> exact h
    | cons j q =>
      cases k <;> cases j <;> simp [keeps] at h ⊢
      all_goals exact h.imp_right (ih q)

-- A parent-owned value can have the same name as a frozen field.
-- Reaching the former does not replace the latter's private subtree.
def retain (p : Addr) (xs : Data N) : Data N where
  keys q := if p <+: q ∨ keeps p q true then xs q else Object.empty
  slot q i := if p <+: q ∨ keeps p q false then xs.slot q i else none

-- A field replacement owns exactly its subtree. Reading back through
-- the enclosing array also handles an attempted write past its end.
def replace (p : Addr) (root : Raw N) (xs : Data N) (v : Raw N) : Raw N × Data N :=
  let incoming := extra names (write root p v)
  (write root p (strip names p v), {
    keys := fun q => if keeps p q true then xs q else incoming q
    slot := fun q i => if keeps p q false then xs.slot q i else incoming.slot q i })

-- Visit the owner even if it has to be materialized. Preserve the
-- independent original at a frozen field with the same spelling.
def update (p : Addr) (k : Step) (rest : Addr) (root : Raw N) (xs : Data N) (v : Raw N) :
    Raw N × Data N :=
  let path := p ++ [k]
  let next := Value.Path.modify root path id
  let xs := retain path xs
  if (read? root path).isSome then
    match k with
    | .key key =>
      (next,{xs with keys := fun q =>
        if q = p then (xs p).write key (write ((xs p).read key) rest v) else xs q})
    | .index i =>
      (next,{xs with slot := fun q j =>
        if q = p ∧ j = i then write (xs.slot p i) rest v else xs.slot q j})
  else (next,xs)

def put (state : Raw N × Data N) (w : Change N) : Raw N × Data N :=
  match cut names [] w.1 with
  | (p,[]) => replace names p state.1 state.2 w.2
  | (p,k :: rest) => update p k rest state.1 state.2 w.2

theorem field (p : Addr) (root : Raw N) (xs : Data N) (v : Raw N)
    (on : inside names [] p = true) :
    put names (root,xs) (p,v) = replace names p root xs v := by
  simp [put,covered names [] p on]

theorem parent_owned (p : Addr) (k : Step) (q : Addr) (root : Raw N) (xs : Data N) (v : Raw N)
    (on : inside names [] p = true) (off : allowed names p k = false) :
    put names (root,xs) (p ++ k :: q,v) = update p k q root xs v := by
  simp [put,boundary names [] p k q on (by simpa using off)]

theorem frozen (p : Addr) (k : Step) (rest suffix : Addr) (root : Raw N)
    (xs : Data N) (v : Raw N) :
    let q := p ++ k :: suffix
    let out := (update p k rest root xs v).2
    out q = xs q ∧ out.slot q = xs.slot q := by
  have sub : p ++ [k] <+: p ++ k :: suffix := ⟨suffix,by simp⟩
  have ne : p ++ k :: suffix ≠ p := by
    intro h
    have len := congrArg List.length h
    simp at len
  cases k <;> simp only [update] <;> split <;> simp [retain,ne,sub]

theorem untouched (p q : Addr) (root : Raw N) (xs : Data N) (v : Raw N)
    (keys : keeps p q true = true) :
    (replace names p root xs v).2 q = xs q := by
  simp [replace,keys]

#print axioms frozen
#print axioms shorter

#print axioms covered
#print axioms boundary
#print axioms field
#print axioms parent_owned
#print axioms untouched

end Wave.StepWave.Form.Partition
