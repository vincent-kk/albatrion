import Wave.Schema.Field.Basic
import Wave.Schema.Interpretation.Laws
import Wave.Algebra.Value.Path.Laws

namespace Wave.Schema.Field

open Wave.Algebra

variable {Number : Type} (rule : Interpretation Number)
  (root : Option (Value Number)) (path : List Value.Path.Step) (input : Value Number)
  {view : Value Number} {old : Option (Value Number)}

theorem read_idempotent : read rule (read rule root) = read rule root := by
  cases root with
  | none => rfl
  | some v =>
    change read rule (rule.apply v) = rule.apply v
    cases h : rule.apply v with
    | none => rfl
    | some w => exact rule.apply_again v h

/-- The selected kinds constrain the reading, regardless of the stored kind. -/
theorem read_allowed (h : read rule root = some view) :
    rule.allows view.kind = true := by
  cases root with
  | none => cases h
  | some v => exact rule.allowed_of_apply v h

/-- Any selection can read the new input once the path has a position. -/
theorem read_after_write (slot : Value.Path.read? root path = some old) :
    (Value.Path.read? (Value.Path.write root path (some input)) path).map (read rule) =
      some (rule.apply input) := by
  rw [Value.Path.read?_write _ _ _ _ slot]
  rfl

theorem read_original_after_write (slot : Value.Path.read? root path = some old)
    (direct : rule.allows input.kind = true) :
    (Value.Path.read? (Value.Path.write root path (some input)) path).map (read rule) =
      some (some input) := by
  rw [read_after_write _ _ _ _ slot, rule.apply_allowed _ direct]

/-- A failed reading leaves the supplied value available to a later selection. -/
theorem unreadable_after_write (slot : Value.Path.read? root path = some old)
    (failed : rule.apply input = none) :
    let stored := Value.Path.read? (Value.Path.write root path (some input)) path
    stored = some (some input) ∧ stored.map (read rule) = some none := by
  exact ⟨Value.Path.read?_write _ _ _ _ slot,
    (read_after_write _ _ _ _ slot).trans (congrArg some failed)⟩

end Wave.Schema.Field
