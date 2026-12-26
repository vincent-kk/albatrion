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

-- A child default can create a path in the assembled value. The
-- containing field claims only what its own source and the resulting
-- reading have in common. The attached view includes parent-owned extras.
def captureFrom (source : Raw N) (s : State N X I J C) : Frame N X I J C :=
  let x := s.shape
  let before := m.view x source
  let after := m.view x s.root
  let own := fun k =>
    let rule := (m.frame x).rule x k
    Field.read rule (read? source (m.addr x k)).join <|>
      Field.read rule ((m.frame x).fallback x k)
  let held := fun k => s.held k && (own k).isSome
  ({s with held},fun k a p =>
    let q := m.addr x k
    held k && inside ((read? before q).join <|> own k) (read? after q).join a p)

theorem captureAligned (source : Raw N) (s : State N X I J C)
    (h : aligned m s) : aligned m (captureFrom m source s).1 := by
  intro k off
  change Integrated.active (m.frame s.shape) s.shape k = false at off
  simp [captureFrom,h k off]

theorem noSource (source : Raw N) (s : State N X I J C) (k : String)
    (raw : Field.read ((m.frame s.shape).rule s.shape k)
      (read? source (m.addr s.shape k)).join = none)
    (fallback : Field.read ((m.frame s.shape).rule s.shape k)
      ((m.frame s.shape).fallback s.shape k) = none) :
    (captureFrom m source s).1.held k = false ∧
    ∀ a p, (captureFrom m source s).2 k a p = false := by
  simp [captureFrom,raw,fallback]

theorem noInterior (source : Raw N) (s : State N X I J C) (k : String)
    (a : Step) (p : Addr) (v : Value N)
    (given : (read? (m.view s.shape source) (m.addr s.shape k)).join = some v)
    (absent : Value.Protection.support (some v) (a :: p) = false) :
    (captureFrom m source s).2 k a p = false := by
  simp [captureFrom,inside,given,absent]

theorem startAligned (source : Raw N) (x : X) (r : Raw N) :
    aligned m (captureFrom m source (start m x r)).1 :=
  captureAligned m source _ (Tree.initial m x r)

#print axioms noInterior
#print axioms startAligned
#print axioms captureAligned
#print axioms noSource

def enterFrom (x : X) (source : Raw N) (data : Raw N × Data N) : Full N X I J C :=
  let rest := prune (names x) data.2
  let a := Combined.attach m names depth rest
  (captureFrom a source (start a x data.1),rest)

-- When the given value is itself the input there is no separate assembly.
def enterAt (x : X) (data : Raw N × Data N) : Full N X I J C :=
  enterFrom m names depth x data.1 data

def change (t : Full N X I J C) (p : Addr) (e : Edit N)
    (supply : X → Raw N → Raw N × Data N) (origin : String → Option String)
    (source : X → Raw N → Raw N := fun _ => id) : Full N X I J C :=
  let old := Combined.attach m names depth t.2
  let proposed := apply t.1.1.root p e
  let x := resolve old t.1.1.shape proposed
  let data := supply x proposed
  let rest := prune (names x) data.2
  let a := Combined.attach m names depth rest
  (captureFrom a (source x proposed) (transfer a x data.1 old t.1.1 origin),rest)

variable (t : Full N X I J C) (p : Addr) (e : Edit N)
  (supply : X → Raw N → Raw N × Data N) (origin : String → Option String)

theorem atomic (source : X → Raw N → Raw N := fun _ => id) :
    let x := resolve (Combined.attach m names depth t.2) t.1.1.shape (apply t.1.1.root p e)
    let u := change m names depth t p e supply origin source
    u.1.1.shape = x ∧ u.1.1.root = (supply x (apply t.1.1.root p e)).1 ∧
    aligned m u.1.1 ∧ prune (names x) u.2 = u.2 := by
  intro x u
  refine ⟨rfl,rfl,captureAligned (Combined.attach m names depth u.2) _ _
    (transferred (Combined.attach m names depth u.2) x _
    (Combined.attach m names depth t.2) t.1.1 origin),?_⟩
  exact Activity.Extras.Nested.prune_twice _ _

theorem no_prior (k : String) (fresh : origin k = none) :
    let u := change m names depth t p e supply origin
    u.1.1.lastF k = none ∧ u.1.1.lastH k = none ∧
    u.1.1.held k = (enterFrom m names depth u.1.1.shape (apply t.1.1.root p e) (u.1.1.root,u.2)).1.1.held k := by
  intro u
  change (origin k).bind t.1.1.lastF = none ∧ (origin k).bind t.1.1.lastH = none ∧ _
  refine ⟨by simp [fresh],by simp [fresh],?_⟩
  simp [u,change,enterFrom,captureFrom,transfer,start,mark,fresh,Combined.attach]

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
