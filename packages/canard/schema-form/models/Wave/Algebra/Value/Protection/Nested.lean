import Wave.Algebra.Value.Protection.Compatibility
import Wave.Algebra.Value.Path.Commutation

namespace Wave.Algebra.Value.Protection

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Observation

variable {N : Type} (x y : Raw N) (p : List Step) (v : Value N)

theorem enter_path (k : Step) (hit : (read? x (k :: p)).join = some v) :
    admits x k = true ∧ (read? (child x k) p).join = some v := by
  rw [show k :: p = [k] ++ p from rfl, read_join_append] at hit
  change (read? (child x k) p).join = some v at hit
  refine ⟨?_,hit⟩
  cases ok : admits x k with
  | true => rfl
  | false => rw [blocked x k ok, empty] at hit; contradiction

theorem subtree (hit : (read? x p).join = some v) :
    (read? (fill x y) p).join = fill (some v) (read? y p).join := by
  induction p generalizing x y with
  | nil =>
    change x = some v at hit
    rw [hit]
    rfl
  | cons k p ih =>
    obtain ⟨yes, inner⟩ := enter_path _ _ _ _ hit
    rw [show k :: p = [k] ++ p from rfl, read_join_append, read_join_append y]
    change (read? (child (fill x y) k) p).join = _
    rw [fill, down _ _ _ _ rfl, ite_eq_left yes]
    exact ih _ _ inner

theorem later (hit : (read? x p).join = some v) :
    modify (fill x y) p (fill (some v)) = fill x y := by
  have here := subtree x y p v hit
  generalize z : (read? y p).join = w at here
  have full := retains (some v) w [] rfl
  cases h : fill (some v) w with
  | none => rw [h] at full; contradiction
  | some a =>
    rw [h] at here
    apply modify_present _ _ _ (Option.join_eq_some_iff.mp here)
    rw [← h, idempotent]

-- Descending through an object may create it. Descending through
-- an array without a corresponding position may not create a slot.
theorem other (k j : Step) (f : Raw N → Raw N) (different : j ≠ k)
    (existsHere : x ≠ none) (atK : admits x k = true) (atJ : admits x j = true) :
    child (modify y (k :: p) f) j = child y j := by
  cases k <;> cases j
  · exact congrArg Option.join (read?_modify_other_key y [] p [] f
      (fun eq => different (congrArg Step.key eq)))
  · cases x with
    | none => contradiction
    | some w => cases w <;> contradiction
  · cases x with
    | none => contradiction
    | some w => cases w <;> contradiction
  · exact congrArg Option.join (read?_modify_other_index y [] p [] f
      (fun eq => different (congrArg Step.index eq)))

theorem earlier (hit : (read? x p).join = some v) :
    fill x (modify y p (fill (some v))) = fill x y := by
  induction p generalizing x y with
  | nil =>
    change x = some v at hit
    rw [hit]
    exact idempotent _ _
  | cons k p ih =>
    have existsHere : x ≠ none := by
      intro no
      rw [no, empty] at hit
      contradiction
    obtain ⟨atK, inner⟩ := enter_path _ _ _ _ hit
    apply complete
    rintro (_ | ⟨j, q⟩)
    · unfold fill
      rw [top _ _ _ rfl, top _ _ _ rfl]
      cases x <;> first | contradiction | rfl
    · rw [tail, tail (fill x y)]
      unfold fill
      rw [down _ _ _ _ rfl, down _ _ _ _ rfl]
      cases atJ : admits x j with
      | false => rfl
      | true =>
        by_cases eq : j = k
        · subst j
          have localRead := read?_modify_prefix y [k] p (fill (some v))
          change read? (modify y (k :: p) _) [k] = _ at localRead
          unfold fill at localRead
          simp only [ite_true, child, localRead]
          cases pos : read? y [k] with
          | none => rfl
          | some a => exact congrArg (fun r => probe r q) (ih (child x k) a inner)
        · rw [other x y p k j _ eq existsHere atK atJ]

theorem batch (before after : List (List Step × Value N))
    (covered : ∀ w ∈ before ++ after, (read? x w.1).join = some w.2) :
    let one := fun r (w : List Step × Value N) => modify r w.1 (fill (some w.2))
    after.foldl one (fill x (before.foldl one y)) = fill x y := by
  intro one
  have pre (ws : List (List Step × Value N))
      (ok : ∀ w ∈ ws, (read? x w.1).join = some w.2) :
      fill x (ws.foldl one y) = fill x y := by
    induction ws generalizing y with
    | nil => rfl
    | cons w ws ih =>
      rw [List.foldl_cons, ih _ (fun u h => ok u (.tail _ h))]
      exact earlier _ _ _ _ (ok w (.head _))
  rw [pre before (fun w h => covered w (List.mem_append_left _ h))]
  have post : ∀ w ∈ after, (read? x w.1).join = some w.2 :=
    fun w h => covered w (List.mem_append_right _ h)
  clear covered
  induction after with
  | nil => rfl
  | cons w ws ih =>
    rw [List.foldl_cons, show one (fill x y) w = fill x y from later _ _ _ _ (post w (.head _))]
    exact ih (fun u h => post u (.tail _ h))

-- At the same address a subsequently computed value must never
-- become part of the earlier supply just because it can be read.
theorem nested_recover (z : Raw N) (ok : Keeps x z) (hit : (read? x p).join = some v) :
    mix (support (some v)) (read? z p).join y = fill (some v) y := by
  apply recover
  intro q h
  have havePath : support x (p ++ q) = true := by
    unfold support
    rw [read_join_append, hit]
    exact h
  have eq := ok _ havePath
  unfold probe at eq
  rw [read_join_append, read_join_append, hit] at eq
  exact eq

#print axioms enter_path
#print axioms subtree
#print axioms later
#print axioms other
#print axioms earlier
#print axioms batch
#print axioms nested_recover

end Wave.Algebra.Value.Protection
