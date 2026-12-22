import Wave.Schema.ArrayItems.Basic
import Wave.Schema.Branch.Laws
import Wave.Algebra.Array.Methods.Laws

namespace Wave.Schema.ArrayItems

variable {S X : Type} (prefixItems : List S) (items : Option S)
  (a : Algebra.Array X) (i : Fin a.length)

theorem schemaAt_prefix (h : i.val < prefixItems.length) :
    schemaAt prefixItems items a i = some prefixItems[i.val] := by
  simp [schemaAt, h]

theorem schemaAt_tail (h : prefixItems.length ≤ i.val) :
    schemaAt prefixItems items a i = items := by
  simp [schemaAt, List.getElem?_eq_none h]

/-- A write to any existing position preserves the entire schema assignment. -/
theorem schemaAt_write (j : Fin a.length) (x : Option X) :
    schemaAt prefixItems items (a.write j x) = schemaAt prefixItems items a := rfl

/-- Pushing even a vacant position extends the assignment by exactly one entry. -/
theorem schemas_push (x : Option X) :
    List.ofFn (schemaAt prefixItems items (a.push x)) =
      List.ofFn (schemaAt prefixItems items a) ++ [prefixItems[a.length]? <|> items] := by
  apply List.ext_getElem
  · simp
  intro j hj _
  by_cases h : j < a.length
  · rw [List.getElem_append_left (by simpa), List.getElem_ofFn, List.getElem_ofFn]
    rfl
  · simp only [List.length_ofFn, Algebra.Array.length_push] at hj
    have eq : j = a.length := by omega
    subst j
    rw [List.getElem_append_right (by simp), List.getElem_ofFn]
    simp [schemaAt]

section Reading

open Wave.Algebra

variable {N : Type} (source : Algebra.Array (Value N))
  (child : Fin source.length → S → Value N → Option (Value N))

theorem read_assigned (j : Fin source.length) {s : S}
    (h : schemaAt prefixItems items source j = some s) :
    (readArray prefixItems items source child).read j = (source.read j).bind (child j s) := by
  simp only [readArray, Algebra.Array.read, Algebra.Array.fields_ofObject]
  erw [Branch.read_bindings, h]
  rfl

theorem read_extra (j : Fin source.length) (h : prefixItems.length ≤ j.val) :
    (readArray prefixItems none source child).read j = source.read j := by
  simp only [readArray, Algebra.Array.read, Algebra.Array.fields_ofObject]
  erw [Branch.read_bindings, schemaAt_tail prefixItems none source j h]
  simp
  rfl

/-- Unassigned items retain their order and vacancies, even when a prefix
    field fails to produce a value. -/
theorem extras_unchanged :
    (readArray prefixItems none source child).items.drop prefixItems.length =
      source.items.drop prefixItems.length := by
  apply List.ext_getElem
  · simp only [List.length_drop, Algebra.Array.length_items]
    rfl
  intro j hj hj'
  rw [List.getElem_drop, List.getElem_drop]
  simp only [Algebra.Array.items, List.getElem_ofFn]
  apply read_extra
  exact Nat.le_add_right _ _

/-- Removal moves the stored value (including a vacancy) before applying
    the schema at the destination. No successful reading is required. -/
theorem read_shifted (k : Nat) (j : Fin (source.remove k).length)
    (reader : Fin (source.remove k).length → S → Value N → Option (Value N))
    (moved : k ≤ j.val) {s : S}
    (assigned : schemaAt prefixItems items (source.remove k) j = some s) :
    ∃ raw, source.items[j.val + 1]? = some raw ∧
      (source.remove k).read j = raw ∧
      (readArray prefixItems items (source.remove k) reader).read j = raw.bind (reader j s) := by
  refine ⟨(source.remove k).read j, ?_, rfl, read_assigned _ _ _ _ _ assigned⟩
  have shift := source.getElem?_remove k j.val
  rw [ite_eq_right (Nat.not_lt.mpr moved), Algebra.Array.getElem?_items, dite_eq_left j.isLt] at shift
  exact shift.symm

end Reading

end Wave.Schema.ArrayItems
