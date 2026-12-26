import Wave.Schema.Graph.Pointer

namespace Wave.Schema.Graph.Pointer

open Wave.Algebra Wave.Algebra.Value.Path

theorem examples :
    parse "#/$defs/a~1b/~01/" = some ["$defs","a/b","~1",""] ∧
    parse "#/~2" = none ∧ parse "#" = some [] ∧
    step (Value.array (Number := Nat) (Wave.Algebra.Array.ofItems [])) "01" = none ∧
    step (Value.object (Number := Nat) Object.empty) "01" = some (.key "01") := by
  exact ⟨rfl,rfl,rfl,rfl,rfl⟩

theorem array_token :
    let doc := Value.array (Number := Nat) (Wave.Algebra.Array.ofItems [none,some (.boolean true)])
    resolve doc (fun _ => true) "#/1" = some [.index 1] ∧
    resolve doc (fun _ => true) "#/0" = none ∧
    resolve doc (fun _ => true) "#/2" = none := by
  exact ⟨rfl,rfl,rfl⟩

#print axioms array_token

#print axioms examples

end Wave.Schema.Graph.Pointer
