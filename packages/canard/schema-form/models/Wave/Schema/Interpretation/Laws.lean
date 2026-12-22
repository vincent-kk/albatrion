import Wave.Schema.Interpretation.Basic

namespace Wave.Schema.Interpretation

open Wave.Algebra

variable {Number : Type} (rule : Interpretation Number) (v : Value Number)
  {w : Value Number}

theorem select_perm {ks ls : List Value.Kind} (h : ks.Perm ls) :
    rule.select ks = rule.select ls := by
  have same : (fun k => decide (k ∈ ks)) = (fun k => decide (k ∈ ls)) := by
    funext k
    simp only [h.mem_iff]
  rw [select, select, same]

theorem apply_allowed (h : rule.allows v.kind = true) : rule.apply v = some v := by
  simp [apply, h]

/-- Only a disallowed original can be replaced by a candidate of an allowed kind. -/
theorem apply_inferred_iff (h : rule.allows v.kind = false) :
    rule.apply v = some w ↔ rule.infer v = some w ∧ rule.allows w.kind = true := by
  simp [apply, h, Option.filter_eq_some_iff]

/-- A competing conversion cannot change a permitted string reading. -/
theorem apply_string_first {s : String} (direct : rule.allows v.kind = false)
    (allowed : rule.allows .string = true) (text : rule.asString v = some s) :
    rule.apply v = some (.string s) := by
  apply (rule.apply_inferred_iff v direct).mpr
  exact ⟨by simp [infer, allowed, text], allowed⟩

theorem apply_fallback (direct : rule.allows v.kind = false)
    (unavailable : rule.allows .string = false ∨ rule.asString v = none) :
    rule.apply v = (rule.fallback v).filter (fun w => rule.allows w.kind) := by
  rcases unavailable with h | h
  · simp [apply, direct, infer, h]
  · simp [apply, direct, infer, h]

theorem allowed_of_apply (h : rule.apply v = some w) : rule.allows w.kind = true := by
  cases direct : rule.allows v.kind with
  | false => exact ((rule.apply_inferred_iff v direct).mp h).2
  | true =>
    rw [rule.apply_allowed v direct] at h
    cases h
    exact direct

theorem apply_self_iff : rule.apply v = some v ↔ rule.allows v.kind = true :=
  ⟨rule.allowed_of_apply v, rule.apply_allowed v⟩

/-- Once read, a value is stable under the same selection. -/
theorem apply_again (h : rule.apply v = some w) : rule.apply w = some w :=
  rule.apply_allowed w (rule.allowed_of_apply v h)

end Wave.Schema.Interpretation
