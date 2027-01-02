import Wave.Schema.Lifecycle.Basic
import Wave.Schema.Field.Laws
import Wave.Algebra.Input.Laws
import Wave.Algebra.Value.ObjectPath.Laws

namespace Wave.Schema.Lifecycle

open Wave.Algebra

variable {N : Type} (rule : Interpretation N) (fallback stored proposed : Option (Value N))
  {v d : Value N}

theorem frozen_hidden : observe rule false stored = none := rfl

theorem observed_kind (active : Bool) (h : observe rule active stored = some v) :
    rule.allows v.kind = true := by
  cases active with
  | false => cases h
  | true => exact Field.read_allowed rule stored h

theorem start_frozen : start rule false fallback stored = stored := rfl

theorem start_readable (h : Field.read rule stored = some v) :
    start rule true fallback stored = stored := by
  simp [start, h]

theorem start_missing (h : Field.read rule stored = none)
    (valid : (Field.read rule (some d)).isSome = true) :
    start rule true (some d) stored = some d := by
  simp [start, usable, h, valid]

@[simp] theorem no_candidate : usable rule none = none := rfl

theorem start_empty : start rule true fallback none = usable rule fallback := by
  change (usable rule fallback <|> none) = _
  cases usable rule fallback <;> rfl

theorem start_invalid (active : Bool) (bad : Field.read rule fallback = none) :
    start rule active fallback stored = stored := by
  simp [start,usable,bad]

theorem start_no_default (active : Bool) :
    start rule active none stored = stored :=
  start_invalid rule none stored active rfl

/-- On appearance, either readable candidate suffices for a reading. -/
theorem start_unreadable_iff :
    Field.read rule (start rule true fallback stored) = none ↔
      Field.read rule stored = none ∧ Field.read rule fallback = none := by
  cases h : Field.read rule stored with
  | some v => simp [start_readable rule fallback stored h, h]
  | none =>
    cases e : Field.read rule fallback with
    | none => simp [start_invalid rule fallback stored true e,h]
    | some w =>
      cases fallback with
      | none => contradiction
      | some d => simp [start_missing rule stored h (d := d) (by simp [e]),e]

theorem start_idempotent (active : Bool) :
    start rule active fallback (start rule active fallback stored) =
      start rule active fallback stored := by
  cases active with
  | false => rfl
  | true =>
    cases h : Field.read rule (start rule true fallback stored) with
    | some v => exact start_readable _ _ _ h
    | none => exact start_invalid _ _ _ true ((start_unreadable_iff _ _ _).mp h).2

#print axioms start_invalid
#print axioms start_empty

/-- Both staying active and freezing take the new original, even on deletion. -/
theorem update_active (after : Bool) :
    update rule true after fallback stored proposed = proposed := rfl

theorem update_frozen :
    update rule false false fallback stored proposed = stored := rfl

theorem update_appearing :
    update rule false true fallback stored proposed =
      start rule true fallback proposed := rfl

/-- If the field is writable and the proposal reads, it is stored verbatim. -/
theorem update_readable {before after : Bool} (writable : before || after)
    (h : Field.read rule proposed = some v) :
    update rule before after fallback stored proposed = proposed := by
  cases before <;> cases after
  · contradiction
  · exact start_readable _ _ _ h
  · rfl
  · rfl

/-- Changing activity alone preserves an original readable upon return. -/
theorem freeze_thaw (h : Field.read rule proposed = some v) :
    let frozen := update rule true false fallback stored proposed
    update rule false true fallback frozen frozen = proposed :=
  start_readable rule fallback proposed h

/-- Clearing an active field leaves it empty until its next appearance. -/
theorem clear_then_return :
    let cleared := update rule true true fallback stored none
    let frozen := update rule true false fallback cleared cleared
    cleared = none ∧ update rule false true fallback frozen frozen = usable rule fallback := by
  exact ⟨rfl, start_empty _ _⟩

section Parent

variable (base : Option (Value N)) (o : Object String (Input N)) (k : String)

/-- If the same field stays active, omitting an enclosing key clears its
    original on overwrite and preserves it on merge, at any object depth. -/
theorem omitted_while_active (rest : List String) (h : o.read k = none) :
    let atPath := fun root => Value.ObjectPath.read root (k :: rest)
    let old := atPath base
    let replaced := atPath (Input.object o).overwrite
    let merged := atPath ((Input.object o).merge base)
    update rule true true fallback old replaced = none ∧
    update rule true true fallback old merged = old := by
  simp [update_active, Value.ObjectPath.read, Input.read_overwrite_object,
    Input.read_merge_omitted base o k h, h]

/-- Omission is resolved by the parent algebra before applying field rules. -/
theorem omitted_on_return (h : o.read k = none) :
    let old := (Value.fields base).read k
    let replaced := (Value.fields (Input.object o).overwrite).read k
    let merged := (Value.fields ((Input.object o).merge base)).read k
    update rule false true fallback old replaced = usable rule fallback ∧
    update rule false true fallback old merged = start rule true fallback old := by
  simp only [Input.read_overwrite_object, Input.read_merge_omitted _ _ _ h, h]
  exact ⟨start_empty _ _, rfl⟩

theorem deleted_on_return (h : o.read k = some .undefined) :
    let old := (Value.fields base).read k
    let replaced := (Value.fields (Input.object o).overwrite).read k
    let merged := (Value.fields ((Input.object o).merge base)).read k
    update rule false true fallback old replaced = usable rule fallback ∧
    update rule false true fallback old merged = usable rule fallback := by
  simp only [Input.read_overwrite_object, Input.read_merge_deleted _ _ _ h, h]
  exact ⟨start_empty _ _, start_empty _ _⟩

end Parent

end Wave.Schema.Lifecycle
