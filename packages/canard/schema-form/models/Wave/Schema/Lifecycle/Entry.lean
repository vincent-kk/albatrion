import Wave.Schema.Lifecycle.Laws

namespace Wave.Schema.Lifecycle

open Wave.Algebra

variable {N : Type} (rule : Interpretation N) (selected : Option (Value N))

-- Can a supplied child create an object here? Interpret the selected
-- original before output omission. A successful conversion counts.
def vacantObject :=
  rule.allows .object && (Field.read rule selected).isNone

theorem vacant_iff :
    vacantObject rule selected = true ↔
      rule.allows .object = true ∧ Field.read rule selected = none := by
  simp [vacantObject]

theorem occupied {v : Value N} (h : Field.read rule selected = some v) :
    vacantObject rule selected = false := by
  simp [vacantObject,h]

@[simp] theorem empty_object_site :
    vacantObject rule none = rule.allows .object := by
  simp [vacantObject,Field.read]

#print axioms vacant_iff
#print axioms occupied
#print axioms empty_object_site
end Wave.Schema.Lifecycle
