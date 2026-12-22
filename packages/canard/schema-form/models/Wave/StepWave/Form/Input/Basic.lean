import Wave.StepWave.Tree.Protection.Combined
import Wave.Algebra.Input.Laws
import Wave.Schema.Lifecycle.Reset.Basic

namespace Wave.StepWave.Form

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (Channel)
open Wave.StepWave.Activity.Extras.Nested (Data Names prune)

abbrev Rows (N : Type) := Wave.Algebra.Array (Value N)

inductive Method (N : Type) where
  | insert (i : Nat) (v : Raw N)
  | remove (i : Nat)
  | push (v : Raw N)
  | pop
  | clear

variable {N X I J : Type} {C : Channel N}

-- Run the same method on values or on previous positions.
def rearrange {A : Type} (a : Wave.Algebra.Array A) (fresh : Raw N → Option A) :
    Method N → Wave.Algebra.Array A
  | .insert i v => a.insert i (fresh v)
  | .remove i => a.remove i
  | .push v => a.push (fresh v)
  | .pop => a.pop.1
  | .clear => a.clear

def rows (a : Rows N) := rearrange a (N := N) id

-- A single authorized external request. Its result is still before
-- interpretation, lifecycle and protection. A method needs an array.
inductive Edit (N : Type) where
  | overwrite (v : Input N)
  | merge (v : Input N)
  | method (op : Method N)

def patch : Edit N → Raw N → Raw N
  | .overwrite v, _ => v.overwrite
  | .merge v, old => v.merge old
  | .method op, some (.array a) => some (.array (rows a op))
  | .method _, old => old

def apply (root : Raw N) (p : Addr) (edit : Edit N) := modify root p (patch edit)

theorem at_target (root : Raw N) (p : Addr) (edit : Edit N) :
    read? (apply root p edit) p = (read? root p).map (patch edit) :=
  read?_modify _ _ _

theorem at_method (root : Raw N) (p : Addr) (op : Method N) (a : Rows N)
    (hit : read? root p = some (some (.array a))) :
    read? (apply root p (.method op)) p = some (some (.array (rows a op))) := by
  rw [at_target,hit]
  rfl

theorem update_extent (root : Raw N) (p : Addr) (i : Nat) (q : Addr)
    (edit : Edit N) (v : Raw N) (hit : read? root p = some v) :
    (positions (read? (apply root (p ++ .index i :: q) edit) p).join).length =
      (positions v).length := by
  rw [apply,read?_modify_prefix,hit]
  exact length_modify_index _ _ _ _

-- The next structure comes from one reading of the atomic proposal.
-- 'supply' receives that structure and the whole proposal. It can use
-- old field originals and the command (e.g. omitted vs deleted keys).
variable (m : Model N X I J C) (names : X → Names) (depth : X → Nat)

abbrev Full (N X I J : Type) (C : Channel N) := Combined.Full N X I J C

-- A held container supplies its visible extras too. The claims on
-- originals and on parent-owned values each intersect this single
-- visibility mask with the support of their own data.
def captureVisible (s : State N X I J C) : Frame N X I J C :=
  let publicValue := m.view s.shape s.root
  (s,fun k a p => s.held k &&
    Value.Protection.support (read? publicValue (m.addr s.shape k)).join (a :: p))

def enterAt (x : X) (data : Raw N × Data N) : Full N X I J C :=
  let rest := prune (names x) data.2
  let a := Combined.attach m names depth rest
  (captureVisible a (start a x data.1),rest)

def change (t : Full N X I J C) (p : Addr) (e : Edit N)
    (supply : X → Raw N → Raw N × Data N) (origin : String → Option String) : Full N X I J C :=
  let old := Combined.attach m names depth t.2
  let proposed := apply t.1.1.root p e
  let x := resolve old t.1.1.shape proposed
  let data := supply x proposed
  let rest := prune (names x) data.2
  let a := Combined.attach m names depth rest
  (captureVisible a (transfer a x data.1 old t.1.1 origin),rest)

variable (t : Full N X I J C) (p : Addr) (e : Edit N)
  (supply : X → Raw N → Raw N × Data N) (origin : String → Option String)

theorem atomic :
    let x := resolve (Combined.attach m names depth t.2) t.1.1.shape (apply t.1.1.root p e)
    let u := change m names depth t p e supply origin
    u.1.1.shape = x ∧ u.1.1.root = (supply x (apply t.1.1.root p e)).1 ∧
    aligned m u.1.1 ∧ prune (names x) u.2 = u.2 := by
  intro x u
  refine ⟨rfl,rfl,transferred (Combined.attach m names depth u.2) x _
    (Combined.attach m names depth t.2) t.1.1 origin,?_⟩
  exact Activity.Extras.Nested.prune_twice _ _

theorem no_prior (k : String) (fresh : origin k = none) :
    let u := change m names depth t p e supply origin
    u.1.1.lastF k = none ∧ u.1.1.lastH k = none ∧
    u.1.1.held k = (enterAt m names depth u.1.1.shape (u.1.1.root,u.2)).1.1.held k := by
  intro u
  change (origin k).bind t.1.1.lastF = none ∧ (origin k).bind t.1.1.lastH = none ∧ _
  refine ⟨by simp [fresh],by simp [fresh],?_⟩
  simp [u,change,enterAt,captureVisible,transfer,start,mark,fresh,Combined.attach]

theorem reset (build : Raw N → Full N X I J C) (s : Lifecycle.Form N (Full N X I J C)) :
    Lifecycle.Form.reset build (Lifecycle.Form.change s (fun u =>
      change m names depth u p e supply origin)) = Lifecycle.Form.beginWith build s.initial := rfl

#print axioms at_target
#print axioms at_method
#print axioms update_extent
#print axioms atomic
#print axioms no_prior
#print axioms reset

end Wave.StepWave.Form
