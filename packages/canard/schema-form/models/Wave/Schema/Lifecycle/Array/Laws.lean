import Wave.Schema.Lifecycle.Array.Basic
import Wave.Schema.Lifecycle.Defaults.Laws
import Wave.Schema.ArrayItems.Insertion.Laws

namespace Wave.Schema.Lifecycle

open Wave.Algebra

variable {N : Type} (prefixItems : List (Interpretation N)) (items : ArrayItems.Tail N)
  (child : Nat → Entry N) (defaults a : Algebra.Array (Value N))
  (i : Nat) (input : Option (Value N))

/-- A branch switch assigns a field to one existing extra position.
    With no movement, field input or frozen original, clear that binding
    before entry. The extent and all other positions survive. -/
theorem drop_array_extra_on_entry (j : Fin a.length) :
    let cleared := a.write j none
    let entered := cleared.write j (atIndex child defaults j.val (cleared.read j))
    entered.length = a.length ∧
    entered.read j = atIndex child defaults j.val none ∧
    ∀ k : Fin a.length, k ≠ j → entered.read k = a.read k := by
  intro cleared entered
  refine ⟨rfl, ?_, ?_⟩
  · exact (Algebra.Array.read_write cleared j _).trans
      (congrArg (atIndex child defaults j.val) (Algebra.Array.read_write a j none))
  · intro k h
    exact (Algebra.Array.read_write_of_ne cleared j _ h).trans
      (Algebra.Array.read_write_of_ne a j none h)

/-- A whole-array replacement starts every supplied position, including a vacancy.
    Outside the supplied extent even a positional default contributes no entry. -/
theorem replacement_at :
    (startArray child defaults (some a)).items[i]? =
      a.items[i]?.map (atIndex child defaults i) := by
  by_cases inside : i < a.length
  · rw [read_startArray child defaults (some a) i inside]
    change some (atIndex child defaults i a.items[i]?.join) = _
    rw [Algebra.Array.getElem?_items a i, dite_eq_left inside]
    rfl
  · have outside := Nat.le_of_not_lt inside
    rw [List.getElem?_eq_none (show (startArray child defaults (some a)).items.length ≤ i by
          rw [Algebra.Array.length_items, length_startArray]
          exact outside),
        List.getElem?_eq_none (show a.items.length ≤ i by simpa)]
    rfl

theorem insert_outside (h : a.length < i) :
    insert prefixItems items child defaults a i input = a :=
  ArrayItems.insert_outside _ _ _ _ _ h

theorem insert_full (h : prefixItems.length ≤ a.length) :
    insert prefixItems .forbidden child defaults a i input = a :=
  ArrayItems.insert_too_long _ _ _ _ h

theorem insert_return (hi : i ≤ a.length)
    (fits : items.allowsLength prefixItems (a.length + 1)) :
    let b := insert prefixItems items child defaults a i input
    b.length = a.length + 1 ∧
    b.items[i]? = some (child i defaults.items[i]?.join input) ∧ b.remove i = a :=
  ArrayItems.insert_roundTrip _ _ _ _ _ hi fits

/-- Every old position, including a vacancy, survives at its transported index. -/
theorem move_after_insert (hi : i ≤ a.length)
    (fits : items.allowsLength prefixItems (a.length + 1)) (j : Fin a.length) :
    (insert prefixItems items child defaults a i input).items[if j.val < i then j.val
      else j.val + 1]? = a.items[j.val]? := by
  rw [insert, ArrayItems.insert_fits _ _ _ _ _ fits, Algebra.Array.getElem?_insert _ _ _ _ hi]
  split
  · rfl
  · rw [ite_eq_right (by omega), ite_eq_right (by omega)]
    rfl

theorem pop_after_push (fits : items.allowsLength prefixItems (a.length + 1)) :
    (push prefixItems items child defaults a input).pop =
      (a, some (child a.length defaults.items[a.length]?.join input)) :=
  ArrayItems.pop_push _ _ _ _ fits

/-- Removal forgets the deleted field. At and after the cut only successors
    remain, with the outer none distinguishing the old end from a vacancy. -/
theorem move_after_remove (j : Nat) (h : i ≤ j) :
    (a.remove i).items[j]? = a.items[j + 1]? := by
  rw [Algebra.Array.getElem?_remove, ite_eq_right (Nat.not_lt.mpr h)]

theorem removed_end (h : i < a.length) :
    (a.remove i).items[a.length - 1]? = none :=
  List.getElem?_eq_none (by simp [Algebra.Array.length_remove a i h])

end Wave.Schema.Lifecycle
