import Wave.Algebra.Value.Protection.Join

namespace Wave.Algebra.Value.Protection.Overlap

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Observation

variable {N : Type} (a b z proposal : Raw N)

-- This associativity is conditional. Arbitrary proposals need not agree.
theorem compose (ha : Keeps a z) (hb : Keeps b z) :
    fill a (fill b proposal) = fill (fill a b) proposal := by
  apply complete
  intro p
  induction p generalizing a b z proposal with
  | nil =>
    simp only [fill,top (fun _ => true) _ _ rfl]
    cases probe a [] <;> rfl
  | cons k p ih =>
    cases a with
    | none => rfl
    | some v =>
      have route : admits (fill (some v) b) k = admits (some v) k :=
        routes _ _ k ((retains (some v) b) [] rfl)
      rw [tail,tail (fill (fill _ _) _)]
      have descend (x y : Raw N) : child (fill x y) k =
          if admits x k then fill (child x k) (child y k) else none :=
        down _ _ _ _ rfl
      rw [descend,descend (fill _ _) _,route]
      cases ok : admits (some v) k with
      | false => rfl
      | true =>
        have okB : admits b k = true := by
          cases b with
          | none => rfl
          | some w => exact (routes _ _ k ((hb [] rfl).symm.trans (ha [] rfl))).trans ok
        simp only [descend,ok,okB,ite_true]
        exact ih _ _ _ _ (below _ _ ha k) (below _ _ hb k)

theorem both_orders (ha : Keeps a z) (hb : Keeps b z) :
    fill a (fill b proposal) = fill b (fill a proposal) := by
  rw [compose _ _ _ _ ha hb,compose _ _ _ _ hb ha,comm _ _ _ ha hb]

theorem fold (xs : List (Raw N)) (h : ∀ x ∈ xs, Keeps x z) :
    xs.foldr fill proposal = fill (xs.foldr fill none) proposal := by
  induction xs with
  | nil => rfl
  | cons x xs step =>
    have sub : ∀ a ∈ xs, Keeps a z := fun a m => h a (List.mem_cons_of_mem _ m)
    rw [List.foldr_cons,List.foldr_cons, step sub]
    exact compose _ _ _ _ (h x (by simp)) ((batch_lub _ _ _ sub).mpr sub)

theorem order (xs ys : List (Raw N)) (h : ∀ x ∈ xs, Keeps x z)
    (same : ∀ x, x ∈ xs ↔ x ∈ ys) :
    xs.foldr fill proposal = ys.foldr fill proposal := by
  have sub : ∀ x ∈ ys, Keeps x z := fun x m => h x ((same x).mpr m)
  rw [fold _ _ _ h,fold _ _ _ sub,same_members _ _ _ h same]

-- A common result exists exactly when this fold keeps every contribution.
theorem exists_iff (xs : List (Raw N)) :
    (∃ w, ∀ x ∈ xs, Keeps x w) ↔
      ∀ x ∈ xs, Keeps x (xs.foldr fill proposal) := by
  constructor
  · rintro ⟨w,hw⟩
    rw [fold _ _ _ hw]
    exact (together _ _ _ hw).1
  · exact fun h => ⟨_,h⟩

#print axioms compose
#print axioms both_orders
#print axioms fold
#print axioms order
#print axioms exists_iff

end Wave.Algebra.Value.Protection.Overlap
