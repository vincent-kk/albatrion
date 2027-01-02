import Wave.Algebra.Input.Basic
import Wave.Algebra.Object.Laws

namespace Wave.Algebra.Input

open Value (fields)

variable {Number : Type} (base : Option (Value Number)) (o : Object String (Input Number))
  (k : String) (input : Input Number)

/-- An object input always yields an object, including when all children are cleared. -/
theorem merge_object :
    (object o).merge base = some (.object (fields ((object o).merge base))) := by
  cases o
  rfl

theorem read_merge_object :
    (fields ((object o).merge base)).read k =
      match o.read k with
      | none => (fields base).read k
      | some child => child.merge ((fields base).read k) := by
  obtain ⟨d, f⟩ := o
  simp only [merge, fields, Object.read_overlay]
  by_cases h : d.has k <;> simp [Object.read, h]

theorem read_merge_omitted (h : o.read k = none) :
    (fields ((object o).merge base)).read k = (fields base).read k := by
  rw [read_merge_object, h]

theorem read_merge_named (h : o.read k = some input) :
    (fields ((object o).merge base)).read k = input.merge ((fields base).read k) := by
  rw [read_merge_object, h]

theorem read_merge_deleted (h : o.read k = some .undefined) :
    (fields ((object o).merge base)).read k = none :=
  read_merge_named base o k .undefined h

/-- Overwriting consults only the supplied children, recursively. -/
theorem read_overwrite_object :
    (fields (object o).overwrite).read k = (o.read k).bind overwrite := by
  rw [overwrite, read_merge_object]
  cases o.read k <;> rfl

@[simp] theorem merge_empty :
    (object Object.empty).merge base = some (.object (fields base)) := by
  rw [merge_object]
  congr 2
  apply Object.ext
  intro k
  exact read_merge_omitted _ _ _ rfl

theorem merge_single :
    (object (Object.empty.write k (some input))).merge base =
      some (.object ((fields base).write k (input.merge ((fields base).read k)))) := by
  rw [merge_object]
  congr 2
  apply Object.ext
  intro j
  simp only [read_merge_object, Object.read_write_at, Object.read_empty]
  split <;> simp_all

/-- Repeating the same merge preserves its result at every depth. -/
@[simp] theorem merge_idempotent (p : Input Number) (s : Option (Value Number)) :
    p.merge (p.merge s) = p.merge s := by
  cases p with
  | object o =>
    obtain ⟨d, f⟩ := o
    let q := object (Object.mk d f)
    refine (merge_object (q.merge s) _).trans (Eq.trans ?_ (merge_object s _).symm)
    congr 2
    apply Object.ext
    intro j
    by_cases h : d.has j
    · have named : (Object.mk d f).read j = some (f j h) := by simp [Object.read, h]
      unfold q
      rw [read_merge_named _ _ _ _ named, read_merge_named _ _ _ _ named]
      exact merge_idempotent (f j h) _
    · exact read_merge_omitted _ _ _ (by simp [Object.read, h])
  | _ => rfl
termination_by structural p

@[simp] theorem overwrite_ofValue (v : Value Number) :
    (ofValue v).overwrite = some v := by
  cases v with
  | object o =>
    obtain ⟨d, f⟩ := o
    rw [ofValue, overwrite, merge_object]
    congr 2
    apply Object.ext
    intro k
    rw [read_merge_object]
    by_cases h : d.has k
    · simp only [Object.read, h, dite_true]
      exact overwrite_ofValue (f k h)
    · simp [Object.read, h, fields, Object.empty]
  | _ => rfl
termination_by structural v

@[simp] theorem merge_ofValue_self (v : Value Number) :
    (ofValue v).merge (some v) = some v := by
  have h := merge_idempotent (ofValue v) none
  rw [← overwrite, overwrite_ofValue] at h
  exact h

end Wave.Algebra.Input
