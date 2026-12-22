import Wave.Algebra.Value.Fill.Basic
import Wave.Algebra.Input.Laws

namespace Wave.Algebra.Value

variable {Number : Type} (received fallback : Option (Value Number))
  (o : Object String (Value Number)) (k : String)

@[simp] theorem fill_missing : fill none fallback = fallback := rfl

@[simp] theorem fill_no_fallback : fill received none = received := by
  cases received with
  | none => rfl
  | some v => exact Input.overwrite_ofValue v

@[simp] theorem fill_self : fill received received = received := by
  cases received with
  | none => rfl
  | some v => exact Input.merge_ofValue_self v

theorem fill_object :
    fill (some (.object o)) fallback =
      some (.object (fields (fill (some (.object o)) fallback))) := by
  cases o
  rfl

/-- The same priority applies inside each received object. -/
theorem read_fill_object :
    (fields (fill (some (.object o)) fallback)).read k =
      fill (o.read k) ((fields fallback).read k) := by
  obtain ⟨d, f⟩ := o
  rw [fill, Input.ofValue, Input.read_merge_object]
  by_cases h : d.has k <;> simp [Object.read, h, fill]

/-- Only two objects can combine bindings. Other present values stay whole. -/
theorem fill_of_not_object (v : Value Number) (h : ∀ obj, v ≠ .object obj) :
    fill (some v) fallback = some v := by
  cases v with
  | object obj => exact (h obj rfl).elim
  | _ => rfl

private theorem fill_again (v : Value Number) (f : Option (Value Number)) :
    fill (fill (some v) f) f = fill (some v) f := by
  cases v with
  | object o =>
    obtain ⟨d, child⟩ := o
    have result := fill_object f (Object.mk d child)
    rw [result]
    refine (fill_object f _).trans ?_
    congr 2
    apply Object.ext
    intro j
    rw [read_fill_object, read_fill_object]
    by_cases h : d.has j
    · have e : (Object.mk d child).read j = some (child j h) := by simp [Object.read, h]
      rw [e]
      exact fill_again (child j h) _
    · have e : (Object.mk d child).read j = none := by simp [Object.read, h]
      rw [e, fill_missing, fill_self]
  | _ => rfl
termination_by structural v

@[simp] theorem fill_idempotent :
    fill (fill received fallback) fallback = fill received fallback := by
  cases received with
  | none => exact fill_self fallback
  | some v => exact fill_again v fallback

end Wave.Algebra.Value
