import Wave.StepWave.Form.Laws.NestedLaw

namespace Wave.StepWave.Form.Removal

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Activity.Extras (Extras clean read_clean)
open Wave.StepWave.Activity.Extras.Nested (Names Data prune)
open Wave.StepWave.Integrated (Channel)

variable {N D I J : Type} {C : Channel N}

theorem below (q : Addr) : (read? (none : Raw N) q).join = none := by
  induction q with
  | nil => rfl
  | cons k q ih =>
    cases k with
    | key => exact ih
    | index i =>
      have h : ¬ i < (positions (none : Raw N)).length := Nat.not_lt_zero _
      simp [read?,h]

variable (root : Raw N) (p : Addr)

theorem cut (absent : (read? root p).join = none) (q : Addr) :
    (read? root (p ++ q)).join = none := by
  rw [read_join_append,absent,below]

-- A scalar or array cannot store a former object binding.
theorem replaced (other : ∀ o, (read? root p).join ≠ some (.object o))
    (k : String) (q : Addr) : (read? root (p ++ .key k :: q)).join = none := by
  have no : Value.fields (read? root p).join = Object.empty := by
    cases h : (read? root p).join with
    | none => rfl
    | some v =>
      cases v <;> try rfl
      exact False.elim (other _ h)
  rw [read_join_append,read?,no,Object.read_empty,below]

variable (c : ObjectRoute.Command N) (before now : Names) (xs : Data N)

theorem clear (other : ∀ o, (read? root p).join ≠ some (.object o)) :
    prune now (NestedEdit.owners c before now xs root) p = Object.empty := by
  have no : NestedEdit.owners c before now xs root p = Object.empty := by
    exact Partition.noKeys _ _ _ other
  apply Object.ext
  intro k
  simp [prune,no,read_clean]

theorem removed (a : Program N D I J C) (t : Full N (Layout D) I J C)
    (absent : (read? (NestedEdit.submit c a t).1.1.root p).join = none) (q : Addr) :
    let u := NestedEdit.submit c a t
    (read? u.1.1.root (p ++ q)).join = none ∧ u.2 (p ++ q) = Object.empty := by
  intro u
  have gone := cut _ p absent q
  refine ⟨gone,?_⟩
  rw [(NestedEdit.snapshot c a t).2.2]
  apply Object.ext
  intro k
  simp [prune,Partition.owned,gone,read_clean]

#print axioms below
#print axioms cut
#print axioms replaced
#print axioms clear
#print axioms removed
end Wave.StepWave.Form.Removal
