import Wave.StepWave.Form.Structure.TagSelection
import Checks.Schema.Field

namespace Wave.StepWave.Form.TagSelection

open Wave.Algebra Wave.Schema
open Wave.Schema.Graph
open Wave.Schema.Declarations (joint)
open Wave.StepWave.Form.Fragments

-- Two declarations require the same tag. Only the first passes its
-- additional required-key test. Both guards see the same tag.
theorem duplicate :
    let bs := optionsFor [false,true]
    let valid := fun d => !d
    compile (fun _ => true) valid (.oneOf bs) = ⟨true,[false,true]⟩ ∧
    compile (fun d => !d) valid (.oneOf bs) = ⟨true,[false]⟩ ∧
    compile (fun _ => false) valid (.oneOf bs) = ⟨true,[]⟩ := by
  exact ⟨rfl,rfl,rfl⟩

theorem conversion :
    let allowNumber := fun (_ : Unit) k => decide (k = Value.Kind.number)
    let input := some (Value.string (Number := Nat) "1")
    Wave.Schema.Field.read (joint Checks.Schema.Field.numeric allowNumber []) input = input ∧
    Wave.Schema.Field.read (joint Checks.Schema.Field.numeric allowNumber [()]) input = some (.number 1) := by
  exact ⟨unrestricted _ _ _,rfl⟩

#print axioms duplicate
#print axioms conversion
-- Compare only the compiled selections at a fixed host reading.
#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let head := ["guard","common","branch fields","oneOf"]
  let row := fun label (test : Bool → Bool) =>
    let result := compile test (fun d => !d) (.oneOf (optionsFor [false,true]))
    let names := result.sites.map fun d => if d then "y" else "x"
    line [label,"kind",if names.isEmpty then "-" else String.intercalate ", " names,
      toString result.valid]
  return String.intercalate "\n" [line head,line (head.map fun _ => "---"),
    row "tag" (fun _ => true),row "valid" (fun d => !d),row "unique tag" (fun _ => false)]

end Wave.StepWave.Form.TagSelection
