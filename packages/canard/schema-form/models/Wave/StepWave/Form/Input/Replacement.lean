import Wave.StepWave.Form.Input.Supply
import Wave.StepWave.Form.Binding.Address

namespace Wave.StepWave.Form.Replacement

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (Channel)

variable {N D I J : Type} {C : Channel N} (a : Program N D I J C)
  (own : Addr → Raw N) (t : Full N (Layout D) I J C) (rs : Rows N)

-- The array field itself continues. Only its descendants restart.
def keep (a : Program N D I J C) (k : String) :=
  if k = a.key [] then some k else none

-- At structural evaluation the old layout still interprets the proposal.
-- New rows supply their own extras. A declared but hidden child
-- must not be exposed as a parent-owned key to a guard.
def preview :=
  (t.1,Partition.extra (Supply.reserved t.1.1.shape a) (some (.array rs)))

def replace :=
  change a.model namesAt depthOf (preview a t rs) [] (.overwrite (.array rs))
    (fun x => Supply.prepare x own a) (keep a)

theorem restarted (codec : ∀ p, a.addr (a.key p) = p) (i : Nat) (p : Addr) :
    let u := replace a own t rs
    let k := a.key (.index i :: p)
    u.1.1.lastF k = none ∧ u.1.1.lastH k = none ∧
      u.1.1.held k = (enterFrom a.model namesAt depthOf u.1.1.shape
        (some (.array rs)) (u.1.1.root,u.2)).1.1.held k := by
  apply no_prior
  have ne : a.key (.index i :: p) ≠ a.key [] := by
    intro h
    have bad := congrArg a.addr h
    rw [codec,codec] at bad
    contradiction
  simp [keep,ne]

theorem rebuilt :
    let u := replace a own t rs
    let x := u.1.1.shape
    ∃ depth, ∀ n, depth ≤ n → Activity.Extras.Nested.view (Supply.reserved x a) u.2 [] u.1.1.root n =
      Supply.assemble x (a.rule x) own (depthOf x) [] none (some (.array rs)) := by
  intro u x
  let v := Supply.assemble x (a.rule x) own (depthOf x) [] none (some (.array rs))
  change ∃ depth, ∀ n, depth ≤ n → Activity.Extras.Nested.view (Supply.reserved x a)
    (Activity.Extras.Nested.prune (namesAt x) (Partition.extra (Supply.reserved x a) v))
    [] (Partition.strip (Supply.reserved x a) [] v) n = v
  rw [Supply.no_overlap]
  exact Partition.roundtrip _ _

theorem independent (t' : Full N (Layout D) I J C)
    (same : (replace a own t rs).1.1.shape = (replace a own t' rs).1.1.shape) :
    let u := replace a own t rs
    let v := replace a own t' rs
    u.1.1.root = v.1.1.root ∧ u.2 = v.2 := by
  let parts := fun x => Supply.prepare x own a (some (.array rs))
  exact ⟨congrArg (fun x => (parts x).1) same,
    congrArg (fun x => Activity.Extras.Nested.prune (namesAt x) (parts x).2) same⟩

theorem layout :
    let x := t.1.1.shape
    (replace a own t rs).1.1.shape =
      resolve (a.attached (Partition.extra (Supply.reserved x a) (some (.array rs)))) x (some (.array rs)) :=
  rfl

theorem noLeak (t' : Full N (Layout D) I J C) (same : t.1.1.shape = t'.1.1.shape) :
    let u := replace a own t rs
    let v := replace a own t' rs
    u.1.1.shape = v.1.1.shape ∧ u.1.1.root = v.1.1.root ∧ u.2 = v.2 := by
  intro u v
  have next : u.1.1.shape = v.1.1.shape := by
    unfold u v
    rw [layout,layout,same]
  exact ⟨next,independent a own t rs t' next⟩

#print axioms restarted
#print axioms rebuilt
#print axioms independent
#print axioms layout
#print axioms noLeak
end Wave.StepWave.Form.Replacement
