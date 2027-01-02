import Wave.Schema.ArrayItems.Insertion.Basic
import Wave.Schema.ArrayItems.Laws

namespace Wave.Schema.ArrayItems

open Wave.Algebra

variable {N : Type} (prefixItems : List (Interpretation N))
  (items : Tail N) (a : Algebra.Array (Value N))
  (i : Nat) (input : Option (Value N)) {rule : Interpretation N}

theorem insert_outside (h : a.length < i) :
    insert prefixItems items a i input = a := by
  simp [insert, Algebra.Array.insert_outside _ _ _ h]

theorem insert_too_long (full : prefixItems.length ≤ a.length) :
    insert prefixItems .forbidden a i input = a := by
  simp [insert, Tail.allowsLength, Nat.not_le.mpr (Nat.lt_succ_of_le full)]

theorem push_too_long (full : prefixItems.length ≤ a.length) :
    push prefixItems .forbidden a input = a :=
  insert_too_long _ _ _ _ full

theorem insert_fits (fits : items.allowsLength prefixItems (a.length + 1)) :
    insert prefixItems items a i input = a.insert i input := by
  simp [insert, fits]

/-- Every insertion preserves a previously satisfied items: false bound. -/
theorem insert_within_prefix (within : a.length ≤ prefixItems.length) :
    (insert prefixItems .forbidden a i input).length ≤ prefixItems.length := by
  by_cases hi : i ≤ a.length
  · by_cases room : a.length + 1 ≤ prefixItems.length
    · have fits : Tail.forbidden.allowsLength prefixItems (a.length + 1) := by
        simp [Tail.allowsLength, room]
      rwa [insert_fits _ _ _ _ _ fits, Algebra.Array.length_insert a i input hi]
    · rw [insert_too_long _ _ _ _ (by omega)]
      exact within
  · rw [insert_outside _ _ _ _ _ (Nat.lt_of_not_le hi)]
    exact within

/-- Storage and removal do not require a reading at the new position. -/
theorem insert_roundTrip (hi : i ≤ a.length)
    (fits : items.allowsLength prefixItems (a.length + 1)) :
    let b := insert prefixItems items a i input
    b.length = a.length + 1 ∧ b.items[i]? = some input ∧ b.remove i = a := by
  rw [insert_fits _ _ _ _ _ fits]
  exact ⟨Algebra.Array.length_insert _ _ _ hi,
    by simp [Algebra.Array.getElem?_insert _ _ _ _ hi], Algebra.Array.remove_insert _ _ _⟩

/-- A failed interpretation still has an index in the resulting array. -/
theorem read_after_insert (hi : i ≤ a.length)
    (fits : items.allowsLength prefixItems (a.length + 1))
    (assigned : (prefixItems[i]? <|> items.rule?) = some rule) :
    let b := insert prefixItems items a i input
    (readArray prefixItems items.rule? b (fun _ r => r.apply)).items[i]? =
      some (input.bind rule.apply) := by
  intro b
  obtain ⟨len, raw, _⟩ := insert_roundTrip prefixItems items a i input hi fits
  have valid : i < b.length := by
    rw [show b.length = a.length + 1 from len]
    exact Nat.lt_succ_of_le hi
  rw [Algebra.Array.getElem?_items, dite_eq_left valid] at raw
  erw [Algebra.Array.getElem?_items, dite_eq_left valid,
    read_assigned prefixItems items.rule? b (fun _ r => r.apply) ⟨i, valid⟩ (s := rule) assigned,
    Option.some.inj raw]

theorem pop_push (fits : items.allowsLength prefixItems (a.length + 1)) :
    (push prefixItems items a input).pop = (a, some input) := by
  rw [push, insert_fits _ _ _ _ _ fits]
  exact Algebra.Array.pop_push _ _

end Wave.Schema.ArrayItems
