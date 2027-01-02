import Wave.Schema.ArrayItems.Insertion.Laws
import Checks.Schema.Field

open Wave.Algebra Wave.Schema

#print axioms ArrayItems.Tail.allowsLength
#print axioms ArrayItems.Tail.rule?
#print axioms ArrayItems.insert
#print axioms ArrayItems.push
#print axioms ArrayItems.insert_outside
#print axioms ArrayItems.insert_too_long
#print axioms ArrayItems.push_too_long
#print axioms ArrayItems.insert_within_prefix
#print axioms ArrayItems.insert_fits
#print axioms ArrayItems.insert_roundTrip
#print axioms ArrayItems.read_after_insert
#print axioms ArrayItems.pop_push

namespace Checks.Schema.ArrayItems.Insertion

private def numbers := Checks.Schema.Field.numeric

theorem unreadableInput :
    let a := Array.ofItems [some (Value.number 1), some (.number 2)]
    let raw := some (Value.string (Number := Nat) "abc")
    let b := ArrayItems.insert [] (.typed numbers) a 1 raw
    let c := ArrayItems.push [] (.typed numbers) a raw
    let wider := numbers.select [.number, .string]
    b.items = [some (.number 1), raw, some (.number 2)] ∧
    (ArrayItems.readArray [] (some numbers) b (fun _ r => r.apply)).items =
      [some (.number 1), none, some (.number 2)] ∧
    (ArrayItems.readArray [] (some wider) b (fun _ r => r.apply)).items = b.items ∧
    c.items = [some (.number 1), some (.number 2), raw] ∧
    (ArrayItems.readArray [] (some numbers) c (fun _ r => r.apply)).items =
      [some (.number 1), some (.number 2), none] :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

theorem inferredInput :
    let a := Array.ofItems [some (Value.number 1), some (.number 2)]
    let b := ArrayItems.insert [] (.typed numbers) a 1 (some (.string "123"))
    b.items = [some (.number 1), some (.string "123"), some (.number 2)] ∧
    (ArrayItems.readArray [] (some numbers) b (fun _ r => r.apply)).items =
      [some (.number 1), some (.number 123), some (.number 2)] ∧
    b.remove 1 = a := by
  intro a b
  exact ⟨rfl, rfl, Wave.Algebra.Array.remove_insert a 1 (some (.string "123"))⟩

-- A displaced string can fail at its new position without blocking insertion.
theorem displaced :
    let text := numbers.select [.string]
    let a := Array.ofItems [some (Value.string (Number := Nat) "abc")]
    let b := ArrayItems.insert [text] (.typed numbers) a 0 (some (.string "new"))
    b.items = [some (.string "new"), some (.string "abc")] ∧
    (ArrayItems.readArray [text] (some numbers) b (fun _ r => r.apply)).items =
      [some (.string "new"), none] ∧
    b.remove 0 = a := by
  intro text a b
  exact ⟨rfl, rfl, Wave.Algebra.Array.remove_insert a 0 (some (.string "new"))⟩

-- The first push uses the prefix. The second one is untyped.
example :
    let a := Array.ofItems ([] : List (Option (Value Nat)))
    let b := ArrayItems.push [numbers] .omitted a none
    let raw := some (Value.string (Number := Nat) "abc")
    (ArrayItems.push [numbers] .omitted a raw).items = [raw] ∧
    b.items = [none] ∧ (ArrayItems.push [numbers] .omitted b raw).items = [none, raw] :=
  ⟨rfl, rfl, rfl⟩

-- The new number fits position zero, but the old last item needs a third slot.
theorem fullPrefix :
    let rules := [numbers, numbers]
    let a := Array.ofItems [some (Value.number 1), some (.number 2)]
    let x := some (Value.number 3)
    ArrayItems.insert rules .forbidden a 0 x = a ∧
    ArrayItems.push rules .forbidden a x = a ∧
    ArrayItems.push rules .forbidden a none = a ∧
    (ArrayItems.insert rules .omitted a 0 x).items = [x, some (.number 1), some (.number 2)] :=
  ⟨rfl, rfl, rfl, rfl⟩

-- A vacancy counts toward the bound. An unreadable string also occupies one position.
theorem lastPosition :
    let rules := [numbers, numbers]
    let a := Array.ofItems [some (Value.number 1)]
    let b := ArrayItems.push rules .forbidden a none
    let x := some (Value.number 3)
    (ArrayItems.insert rules .forbidden a 0 x).items = [x, some (.number 1)] ∧
    (ArrayItems.push rules .forbidden a (some (.string "abc"))).items =
      [some (.number 1), some (.string "abc")] ∧
    b.items = [some (.number 1), none] ∧
    ArrayItems.insert rules .forbidden b 0 x = b :=
  ⟨rfl, rfl, rfl, rfl⟩

example :
    let a := Array.ofItems ([] : List (Option (Value Nat)))
    ArrayItems.push [] .forbidden a (some (.number 1)) = a := rfl

section CurrentBranch

variable {N : Type} (a : Wave.Algebra.Array (Value N)) (i : Nat)
  (input : Option (Value N)) (rules : List (Interpretation N)) (tail : ArrayItems.Tail N)

-- A new slot witnesses success even when the input is absent or unreadable.
-- Only the branch supplied to the method decides whether there is room.
theorem changes_iff :
    ArrayItems.insert rules tail a i input ≠ a ↔
      i ≤ a.length ∧ tail.allowsLength rules (a.length + 1) = true := by
  constructor
  · intro changed
    constructor
    · exact Nat.le_of_not_lt fun outside =>
        changed (ArrayItems.insert_outside rules tail a i input outside)
    · cases room : tail.allowsLength rules (a.length + 1) with
      | false => exact (changed (by simp [ArrayItems.insert, room])).elim
      | true => rfl
  · rintro ⟨inside, room⟩ eq
    have len := (ArrayItems.insert_roundTrip rules tail a i input inside room).1
    rw [eq] at len
    exact Nat.succ_ne_self _ len.symm

-- Hold the input and index fixed. Two judgments may use entirely
-- different branches, including a branch picked from the proposed array.
theorem same_insert_iff (other : List (Interpretation N)) (next : ArrayItems.Tail N) :
    ArrayItems.insert rules tail a i input = ArrayItems.insert other next a i input ↔
      a.length < i ∨ tail.allowsLength rules (a.length + 1) =
        next.allowsLength other (a.length + 1) := by
  by_cases outside : a.length < i
  · simp [outside, ArrayItems.insert_outside _ _ _ _ _ outside]
  have inside := Nat.le_of_not_lt outside
  constructor
  · intro eq
    have same : (ArrayItems.insert rules tail a i input ≠ a) ↔
        ArrayItems.insert other next a i input ≠ a := by rw [eq]
    rw [changes_iff, changes_iff] at same
    exact Or.inr (by simpa [inside] using same)
  · rintro (h | h)
    · exact (outside h).elim
    · simp only [ArrayItems.insert, h]

-- A hypothetical judgment made by the committed array can only return
-- the original or the proposal. This equation does not iterate a push.
theorem self_admission (select : Wave.Algebra.Array (Value N) →
    List (Interpretation N) × ArrayItems.Tail N) :
    let proposed := a.push input
    let allows := fun xs => (select xs).2.allowsLength (select xs).1 proposed.length
    let judge := fun xs => ArrayItems.push (select xs).1 (select xs).2 a input
    a ≠ proposed ∧
    (∀ xs, xs = judge xs ↔
      (xs = a ∧ allows a = false) ∨ (xs = proposed ∧ allows proposed = true)) ∧
    ((¬ ∃ xs, xs = judge xs) ↔ allows a = true ∧ allows proposed = false) := by
  intro proposed allows judge
  have shape (xs) : judge xs = if allows xs then proposed else a := by
    unfold allows proposed
    rw [Wave.Algebra.Array.length_push]
    rfl
  have possible (xs) : xs = judge xs ↔
      (xs = a ∧ allows a = false) ∨ (xs = proposed ∧ allows proposed = true) := by
    rw [shape]
    constructor
    · split
      · exact fun eq => .inr ⟨eq, eq ▸ ‹allows xs = true›⟩
      · exact fun eq => .inl ⟨eq, eq ▸ Bool.eq_false_iff.mpr (by assumption)⟩
    · rintro (⟨rfl, h⟩ | ⟨rfl, h⟩) <;> simp [h]
  refine ⟨?_, possible, ?_⟩
  · intro eq
    have len := congrArg Wave.Algebra.Array.length eq
    simp [proposed] at len
  · simp [possible, exists_or]

#print axioms self_admission

end CurrentBranch

-- A branch selected after a write can have fewer positions than the
-- stored array. The parent read uses the existing projection Tail.rule?.
-- The length bound still applies to every subsequent insertion.
theorem over_limit {N : Type} (rules : List (Interpretation N))
    (a : Wave.Algebra.Array (Value N)) (over : rules.length < a.length) :
    let tail : ArrayItems.Tail N := .forbidden
    let view := ArrayItems.readArray rules tail.rule? a (fun _ r => r.apply)
    view.length = a.length ∧ tail.allowsLength rules view.length = false ∧
    view.items.drop rules.length = a.items.drop rules.length ∧
    ∀ i x, ArrayItems.insert rules tail a i x = a := by
  intro tail view
  refine ⟨rfl, ?_, ArrayItems.extras_unchanged rules a (fun _ r => r.apply), ?_⟩
  · change decide (a.length ≤ rules.length) = false
    exact decide_eq_false (Nat.not_le_of_lt over)
  · intro i x
    exact ArrayItems.insert_too_long rules a i x (Nat.le_of_lt over)

#print axioms over_limit
#print axioms changes_iff
#print axioms same_insert_iff

#print axioms unreadableInput
#print axioms inferredInput
#print axioms displaced
#print axioms fullPrefix
#print axioms lastPosition

end Checks.Schema.ArrayItems.Insertion
