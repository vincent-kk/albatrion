import Checks.Recurrence.Tree.Protection.Joint
import Wave.Algebra.Value.Protection.Nested
import Wave.Algebra.Value.Protection.Overlap
import Wave.Schema.Lifecycle.Defaults.Laws

namespace Wave.StepWave.Tree.Protection.Entry

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.Algebra.Value.Protection
open Wave.Algebra.Value.Observation (probe)

variable {N : Type}

-- A fresh subtree is supplied by the existing lifecycle, using each
-- child's own rule before the inherited fallback. No precedence by key order.
theorem object_child (children : Object String (Lifecycle.Entry N))
    (defaults input : Object String (Value N)) (k : String) (f : Lifecycle.Entry N)
    (declared : children.read k = some f) :
    (read? (some (.object (Lifecycle.startObject children defaults input))) [.key k]).join =
      f (defaults.read k) (input.read k) := by
  change (Lifecycle.startObject children defaults input).read k = _
  rw [Lifecycle.read_startObject,declared]

theorem array_child (f : Nat → Lifecycle.Entry N) (defaults : Wave.Algebra.Array (Value N))
    (input : Option (Wave.Algebra.Array (Value N))) (i : Nat) (ok : i < (input.getD defaults).length) :
    (read? (some (.array (Lifecycle.startArray f defaults input))) [.index i]).join =
      f i defaults.items[i]?.join (input.bind fun a => a.items[i]?.join) := by
  have step := Lifecycle.read_startArray f defaults input i ok
  rw [Wave.Algebra.Array.getElem?_items] at step
  exact congrArg Option.join step

variable (root : Raw N) (p : Addr) (x view : Raw N)

-- Projecting an assembled supply to readable locations commutes
-- with looking up any descendant, including an absent one.
theorem project :
    (read? (original x view) p).join =
      original (read? x p).join (read? view p).join := by
  apply Wave.Algebra.Value.Observation.complete
  intro q
  have eq := projection x view (p ++ q)
  rw [projection]
  simp only [probe,support,read_join_append] at eq
  exact eq

abbrev Part (N : Type) := Addr × Value N

def put (p : Addr) (r : Raw N) (w : Part N) :=
  supply r (p ++ w.1, some w.2)

theorem before_parent (xs : List (Part N))
    (agree : ∀ w ∈ xs, (read? x w.1).join = some w.2) :
    supply (xs.foldl (put p) root) (p,x) = supply root (p,x) := by
  induction xs generalizing root with
  | nil => rfl
  | cons w xs ih =>
    rw [List.foldl_cons,ih _ (fun u h => agree u (List.mem_cons_of_mem _ h))]
    simp only [put,supply,modify_append,modify_modify]
    exact congrArg (modify root p) (funext fun y => earlier x y _ _ (agree w (.head _)))

theorem after_parent (xs : List (Part N))
    (agree : ∀ w ∈ xs, (read? x w.1).join = some w.2) :
    xs.foldl (put p) (supply root (p,x)) = supply root (p,x) := by
  induction xs with
  | nil => rfl
  | cons w xs ih =>
    have skip : put p (supply root (p,x)) w = supply root (p,x) := by
      simp only [put,supply,modify_append,modify_modify]
      exact congrArg (modify root p) (funext fun y => later x y _ _ (agree w (.head _)))
    rw [List.foldl_cons,skip]
    exact ih (fun u h => agree u (List.mem_cons_of_mem _ h))

theorem once (before after : List (Part N))
    (agree : ∀ w ∈ before ++ after, (read? x w.1).join = some w.2) :
    after.foldl (put p) (supply (before.foldl (put p) root) (p,x)) = supply root (p,x) := by
  rw [before_parent _ _ _ _ (fun w h => agree w (List.mem_append_left _ h))]
  exact after_parent _ _ _ _ (fun w h => agree w (List.mem_append_right _ h))

-- An older protection and a new supply at one address can both
-- survive if they admit a common value, even with nested arrays.
theorem survives (old z proposal : Raw N) (a : Keeps old z) (b : Keeps x z)
    (slot : read? root p = some proposal) :
    let updated := supply (supply root (p,old)) (p,x)
    Keeps old (read? updated p).join ∧ Keeps x (read? updated p).join := by
  intro updated
  have eq := supplied root p old proposal slot
  have laterAt := supplied _ _ x _ eq
  unfold updated
  rw [laterAt, Option.join_some, Overlap.compose _ _ _ _ b a]
  exact ⟨trans _ _ _ (union_right _ _ _ b a) (retains _ _),
    trans _ _ _ (retains x old) (retains _ _)⟩

#print axioms object_child
#print axioms array_child
#print axioms project
#print axioms before_parent
#print axioms after_parent
#print axioms once
#print axioms survives

end Wave.StepWave.Tree.Protection.Entry
