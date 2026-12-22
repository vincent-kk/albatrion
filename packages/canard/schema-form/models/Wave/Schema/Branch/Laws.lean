import Wave.Schema.Branch.Basic
import Wave.Schema.Field.Laws
import Wave.Algebra.Value.Path.Laws

namespace Wave.Schema.Branch

open Wave.Algebra Value.Path

variable {Number : Type}

theorem read_bindings {K : Type} (o : Object K (Value Number))
    (f : K → Value Number → Option (Value Number)) (k : K) :
    (bindings o f).read k = (o.read k).bind (f k) := by
  rw [bindings, Object.read_overlay]
  cases h : o.has k <;> simp [Object.read, Object.empty, h]

variable (rule : Interpretation Number)
  (child : Step → Value Number → Option (Value Number))
  (stored : Option (Value Number))

/-- Composing child readings preserves whether the parent has a reading.
    Even if every child disappears, a readable container remains present. -/
theorem read_eq_none_iff :
    read rule child stored = none ↔ Field.read rule stored = none := by
  unfold read
  cases Field.read rule stored with
  | none => rfl
  | some v => cases v <;> simp

/-- Composing child readings preserves the selected kind of the parent. -/
theorem read_allowed {view : Value Number} (h : read rule child stored = some view) :
    rule.allows view.kind = true := by
  unfold read at h
  cases eq : Field.read rule stored with
  | none => rw [eq] at h; cases h
  | some v =>
    have allowed := Field.read_allowed rule stored eq
    rw [eq] at h
    cases v <;> cases h <;> exact allowed

/-- Reading children never changes the array extent of the interpreted parent. -/
theorem length_read :
    (positions (read rule child stored)).length =
      (positions (Field.read rule stored)).length := by
  unfold read
  cases Field.read rule stored with
  | none => rfl
  | some v => cases v <;> rfl

/-- Look up a step in the composed value or interpret just that child of the
    local parent reading. Even the distinction between no index and a vacant
    position is preserved. -/
theorem read_step (s : Step) :
    read? (read rule child stored) [s] =
      (read? (Field.read rule stored) [s]).map (fun x => x.bind (child s)) := by
  unfold read
  cases Field.read rule stored with
  | none => cases s <;> rfl
  | some v =>
    cases s with
    | key k =>
      cases v <;> try rfl
      exact congrArg some (read_bindings _ _ k)
    | index i =>
      cases v <;> try rfl
      rename_i a
      by_cases h : i < a.length
      · simp [read?, Array.ofObject, h]
        exact read_bindings a.fields (fun j => child (.index j.val)) ⟨i, h⟩
      · simp [read?, Array.ofObject, h]

/-- Even a reader that returns null for every input cannot fill a vacant slot. -/
theorem read_vacant (i : Nat)
    (h : read? (Field.read rule stored) [.index i] = some none) :
    read? (read rule child stored) [.index i] = some none := by
  rw [read_step, h]
  rfl

/-- With identity readings on all children the local interpretation is recovered. -/
theorem read_identity :
    read rule (fun _ => some) stored = Field.read rule stored := by
  have same {K : Type} (o : Object K (Value Number)) : bindings o (fun _ => some) = o := by
    apply Object.ext
    intro k
    simp [read_bindings]
  unfold read
  cases Field.read rule stored with
  | none => rfl
  | some v => cases v <;> simp [same]

end Wave.Schema.Branch
