import Wave.Schema.Lifecycle.Defaults.Basic
import Wave.Schema.Lifecycle.Laws
import Wave.Algebra.Array.Methods.Laws

namespace Wave.Schema.Lifecycle

open Wave.Algebra

variable {N : Type} (rule : Interpretation N) (own inherited raw : Option (Value N))
  {d v : Value N}

theorem terminal_readable (h : Field.read rule raw = some v) :
    terminal rule own inherited raw = raw :=
  start_readable _ _ _ h

theorem terminal_own (h : Field.read rule raw = none)
    (valid : (Field.read rule (some d)).isSome = true) :
    terminal rule (some d) inherited raw = some d :=
  start_missing rule raw h valid

theorem terminal_inherited (h : Field.read rule raw = none)
    (valid : (Field.read rule (some d)).isSome = true) :
    terminal rule none (some d) raw = some d :=
  start_missing rule raw h valid

/-- The result for a key depends only on the rule and two inputs at that key. -/
theorem read_startObject (children : Object String (Entry N))
    (defaults input : Object String (Value N)) (k : String) :
    (startObject children defaults input).read k =
      match children.read k with
      | some child => child (defaults.read k) (input.read k)
      | none => input.read k := by
  rw [startObject, Object.read_overlay]
  cases h : children.has k <;> simp [Object.read, h]

/-- A single field appears over previously extra data. With no field input
    or frozen original, removing its key before entry leaves the child only
    its default sources. All other extra bindings survive unchanged. -/
theorem drop_extra_on_entry (extras defaults : Object String (Value N))
    (k : String) (child : Entry N) :
    let remaining := extras.write k none
    let children := Object.empty.write k (some child)
    let entered := startObject children defaults remaining
    remaining.read k = none ∧ entered = extras.write k (child (defaults.read k) none) := by
  intro remaining children entered
  refine ⟨Object.read_write _ _ _, ?_⟩
  apply Object.ext
  intro j
  by_cases h : j = k
  · subst j
    simp [entered, read_startObject, children, remaining]
  · simp [entered, read_startObject, children, remaining, Object.read_write_at, h]

variable (child : Nat → Entry N) (defaults : Algebra.Array (Value N))
  (input : Option (Algebra.Array (Value N)))

theorem length_startArray :
    (startArray child defaults input).length = (input.getD defaults).length := by
  simp [startArray, Algebra.Array.ofItems, Algebra.Array.ofObject]

theorem read_startArray (i : Nat) (h : i < (input.getD defaults).length) :
    (startArray child defaults input).items[i]? =
      some (child i defaults.items[i]?.join (input.bind fun a => a.items[i]?.join)) := by
  simp [startArray, atIndex, h]

theorem startArray_no_inherited (a : Algebra.Array (Value N)) (i : Nat)
    (inside : i < a.length) (outside : defaults.length ≤ i) :
    (startArray child defaults (some a)).items[i]? = some (child i none a.items[i]?.join) := by
  rw [read_startArray child defaults (some a) i inside,
    List.getElem?_eq_none (show defaults.items.length ≤ i by simpa)]
  rfl

end Wave.Schema.Lifecycle
