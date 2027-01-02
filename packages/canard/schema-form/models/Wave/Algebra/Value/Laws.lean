import Wave.Algebra.Value.Basic
import Wave.Algebra.Array.Laws

namespace Wave.Algebra.Value

variable {Number : Type}

/-- Even null and empty containers occupy their field. -/
theorem present_ne_absent (v : Value Number) : some v ≠ none := by
  nofun

/-- Object values are determined by the reading at each name. -/
theorem object_eq_iff {a b : Object String (Value Number)} :
    object a = object b ↔ ∀ k, a.read k = b.read k := by
  rw [object.injEq]
  exact ⟨fun h _ => h ▸ rfl, Object.ext⟩

/-- Array values also distinguish the length, including trailing empty positions. -/
theorem array_eq_iff {a b : Array (Value Number)} :
    array a = array b ↔ ∃ len : a.length = b.length,
      ∀ k, a.read k = b.read (k.cast len) := by
  rw [array.injEq]
  constructor
  · rintro rfl
    exact ⟨rfl, fun _ => rfl⟩
  · rintro ⟨len, h⟩
    exact Array.ext len h

end Wave.Algebra.Value
