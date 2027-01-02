import Wave.Algebra.Value.Protection.Visible

namespace Wave.Algebra.Value.Protection

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Observation

variable {N : Type} (x y z : Raw N)

theorem has_label (p : List Step) : support x p = true ↔ probe x p ≠ none := by
  unfold support probe
  cases (read? x p).join <;> simp

theorem refl : Keeps x x := fun _ _ => rfl

theorem trans (xy : Keeps x y) (yz : Keeps y z) : Keeps x z := by
  intro p hit
  have mid := xy p hit
  exact (yz p ((has_label y p).mpr (mid.symm ▸ (has_label x p).mp hit))).trans mid

-- Agreement is witnessed by one common current value. Neither
-- the age of the claims nor the order of their owners is used.
theorem union_probe (hx : Keeps x z) (hy : Keeps y z) (p : List Step) :
    probe (fill x y) p = (probe x p <|> probe y p) := by
  induction p generalizing x y z with
  | nil => exact top _ _ _ rfl
  | cons k p ih =>
    cases x with
    | none => simp [fill,mix,probe,empty]
    | some v =>
      rw [tail,tail (some v),tail y,fill,down _ _ _ _ rfl]
      cases ok : admits (some v) k with
      | true => exact ih _ _ _ (below _ _ hx k) (below _ _ hy k)
      | false =>
        have no : child y k = none := by
          cases y with
          | none => exact empty [k]
          | some w =>
            exact blocked _ _ ((routes _ _ k ((hy [] rfl).symm.trans (hx [] rfl))).trans ok)
        rw [blocked _ _ ok,no]
        simp [probe,empty]

theorem union_right (hx : Keeps x z) (hy : Keeps y z) : Keeps y (fill x y) := by
  intro p hit
  rw [union_probe _ _ _ hx hy]
  by_cases h : support x p = true
  · rw [← hx p h,← hy p hit]
    cases probe z p <;> rfl
  · rw [show probe x p = none from Classical.byContradiction (fun n => h ((has_label _ _).mpr n))]
    rfl

theorem least (hx : Keeps x z) (hy : Keeps y z) : Keeps (fill x y) z := by
  intro p hit
  rw [union_probe _ _ _ hx hy]
  by_cases h : support x p = true
  · rw [hx p h]
    cases a : probe x p with
    | none => exact False.elim ((has_label _ _).mp h a)
    | some => rfl
  · have no : probe x p = none := Classical.byContradiction (fun n => h ((has_label _ _).mpr n))
    have here := (has_label _ _).mp hit
    rw [union_probe _ _ _ hx hy,no] at here
    rw [no]
    exact hy p ((has_label _ _).mpr here)

theorem antisymm (xy : Keeps x y) (yx : Keeps y x) : x = y := by
  apply complete
  intro p
  by_cases h : support x p = true
  · exact (xy p h).symm
  by_cases g : support y p = true
  · exact yx p g
  exact (Classical.byContradiction (fun ne => h ((has_label _ _).mpr ne)) : probe x p = none).trans
    (Classical.byContradiction (fun ne => g ((has_label _ _).mpr ne)) : probe y p = none).symm

theorem comm (hx : Keeps x z) (hy : Keeps y z) : fill x y = fill y x :=
  antisymm _ _ (least _ _ _ (union_right _ _ _ hy hx) (retains _ _))
    (least _ _ _ (union_right _ _ _ hx hy) (retains _ _))

theorem batch_lub (xs : List (Raw N)) (compatible : ∀ v ∈ xs, Keeps v z) :
    Keeps (xs.foldr fill none) y ↔ ∀ v ∈ xs, Keeps v y := by
  induction xs generalizing y with
  | nil => simp [Keeps,support,empty]
  | cons v xs ih =>
    have hv := compatible v (.head _)
    have tail := fun u h => compatible u (.tail v h)
    have rest := ih y tail
    have fits := (ih z tail).mpr tail
    rw [List.foldr_cons,List.forall_mem_cons,← rest]
    exact ⟨fun h => ⟨trans _ _ _ (retains _ _) h,
      trans _ _ _ (union_right _ _ _ hv fits) h⟩, fun h => least _ _ _ h.1 h.2⟩

theorem same_members (xs ys : List (Raw N)) (compatible : ∀ v ∈ xs, Keeps v z)
    (same : ∀ v, v ∈ xs ↔ v ∈ ys) : xs.foldr fill none = ys.foldr fill none := by
  have right : ∀ v ∈ ys, Keeps v z := fun v h => compatible v ((same v).mpr h)
  apply antisymm
  · apply (batch_lub _ _ _ compatible).mpr
    exact fun v h => (batch_lub _ _ _ right).mp (refl _) v ((same v).mp h)
  · apply (batch_lub _ _ _ right).mpr
    exact fun v h => (batch_lub _ _ _ compatible).mp (refl _) v ((same v).mpr h)

theorem together (xs : List (Raw N)) (compatible : ∀ v ∈ xs, Keeps v z) :
    (∀ v ∈ xs, Keeps v (fill (xs.foldr fill none) y)) ∧
    (fill (xs.foldr fill none) y = y ↔ ∀ v ∈ xs, Keeps v y) :=
  ⟨(batch_lub _ _ _ compatible).mp (retains _ _),
    (exact_iff _ _).trans (batch_lub _ _ _ compatible)⟩

theorem inconsistent (p : List Step) (hx : support x p = true) (hy : support y p = true)
    (different : probe x p ≠ probe y p) : ¬ ∃ w, Keeps x w ∧ Keeps y w := by
  rintro ⟨w,a,b⟩
  exact different ((a p hx).symm.trans (b p hy))

#print axioms same_members
#print axioms together
#print axioms inconsistent
#print axioms has_label
#print axioms refl
#print axioms trans
#print axioms union_probe
#print axioms union_right
#print axioms least
#print axioms antisymm
#print axioms comm
#print axioms batch_lub

end Wave.Algebra.Value.Protection
