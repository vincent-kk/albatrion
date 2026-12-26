import Wave.Schema.Declarations.Effective

namespace Wave.Schema.Declarations

open Wave.Algebra Wave.Schema

-- Even a legal conversion in a second read may lose a constraint.
theorem sequential_differs :
    let rule : Interpretation Nat := {allows := fun _ => true, fallback := fun _ => none}
    let test := fun d k : Value.Kind => decide (k = d)
    let raw := some (Value.boolean true)
    Field.read (joint rule test [.string])
      (Field.read (joint rule test [.boolean]) raw) = some (.string "true") ∧
    Field.read (joint rule test [.boolean, .string]) raw = none := by
  exact ⟨rfl, rfl⟩

#print axioms sequential_differs

end Wave.Schema.Declarations
