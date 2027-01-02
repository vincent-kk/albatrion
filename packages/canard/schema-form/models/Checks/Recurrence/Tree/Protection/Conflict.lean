import Checks.Recurrence.Tree.Protection.Cover

namespace Wave.StepWave.Tree.Protection.Conflict

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Protection
open Wave.Algebra.Value.Observation (probe)
open Wave.StepWave.Integrated (Channel)

variable {N : Type} (x y z : Raw N)

-- Test proposals only at the first vacant child of a protected value.
-- Comparing the entire subtree there includes absence and array length.
theorem boundary (h : x ≠ none) :
    fill x y = fill x z ↔
    ∀ (p : Addr) (v : Value N) (k : Step), (read? x p).join = some v →
      admits (some v) k = true → child (some v) k = none →
      child (read? y p).join k = child (read? z p).join k := by
  constructor
  · intro eq p v k hit ok vacant
    have a := congrArg (fun r => child (read? r p).join k) eq
    rw [subtree _ _ _ _ hit, subtree _ _ _ _ hit, fill, fill, down _ _ _ _ rfl,
      down _ _ _ _ rfl, ite_eq_left ok, ite_eq_left ok, vacant] at a
    exact a
  · intro matchAt
    apply Wave.Algebra.Value.Observation.complete
    intro q
    induction q generalizing x y z with
    | nil =>
      rw [retains x y [] (by cases x <;> simp_all [support,read?]),
        retains x z [] (by cases x <;> simp_all [support,read?])]
    | cons k q ih =>
      obtain ⟨v,rfl⟩ := Option.ne_none_iff_exists'.mp h
      rw [tail, tail (fill _ z),fill,fill,down _ _ _ _ rfl,down _ _ _ _ rfl]
      cases ok : admits (some v) k with
      | false => rfl
      | true =>
        by_cases hole : child (some v) k = none
        · have eq : child y k = child z k := matchAt [] v k rfl ok hole
          rw [eq]
        · apply ih _ _ _ hole
          intro p w j hit
          have e := matchAt (k :: p) w j
          rw [show k :: p = [k] ++ p from rfl,read_join_append, read_join_append y,
            read_join_append z] at e
          exact e hit

variable {X I J : Type} {C : Channel N} (m : Model N X I J C)
    (s : State N X I J C) (d : Interior)

theorem orders (a b : List (Change N)) (ok : covered m x s d) (kept : Keeps x s.root) :
    combine m s d a = combine m s d b ↔
    ∀ (p : Addr) (v : Value N) (k : Step), (read? x p).join = some v →
      admits (some v) k = true → child (some v) k = none →
      child (read? (applyAll s.root a) p).join k = child (read? (applyAll s.root b) p).join k := by
  obtain ⟨key,mem,mark,root⟩ := ok.1
  obtain ⟨v,hit,_⟩ := local_restore m x s d ok kept key mem mark
  rw [root] at hit
  change x = some v at hit
  rw [once _ _ _ _ ok kept, once _ _ _ _ ok kept, boundary _ _ _ (by simp [hit])]

-- A later direct replacement cancels the earlier request even when
-- subsequent recipients are re-evaluated by the structure resolver.
theorem overwritten (before after : List (Change N)) (p q : Addr) (a b : Raw N) :
    finish m s d (combine m s d (before ++ (p ++ q,a) :: (p,b) :: after)) =
    finish m s d (combine m s d (before ++ (p,b) :: after)) := by
  simp only [combine, applyAll, List.foldl_append, List.foldl_cons,
    Wave.Algebra.Value.Path.Ordered.parent_last]

theorem stable_shape (a b : Raw N)
    (left : resolve m s.shape a = s.shape) (right : resolve m s.shape b = s.shape) :
    finish m s d a = finish m s d b ↔ a = b := by
  rw [stationary _ _ _ _ left,stationary _ _ _ _ right]
  constructor
  · intro h
    have same := congrArg (fun t => t.1.root) h
    simp only [Tree.complete, Tree.completeAt, left, right, no_entry] at same
    exact same
  · rintro rfl; rfl

#print axioms boundary
#print axioms orders
#print axioms overwritten
#print axioms stable_shape

end Wave.StepWave.Tree.Protection.Conflict
