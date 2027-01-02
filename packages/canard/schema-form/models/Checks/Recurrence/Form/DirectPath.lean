import Wave.StepWave.Form.Structure.DirectPath
import Checks.Recurrence.Form.StaticRef

namespace Wave.StepWave.Form.DirectPath

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Addr)
open StaticRef

local instance : DecidableEq Step := Wave.StepWave.Form.Schema.eqStep

def atDef (k : String) : Addr := [.key "$defs",.key k]
def ref (k : String) := Shared.member "$ref" (.string ("#/$defs/" ++ k))
def sample (last : Value Nat) : Value Nat :=
  let defs := (Object.empty.write "a" (some (ref "b"))).write "b" (some last)
  .object ((Object.empty.write "$ref" (some (.string "#/$defs/a"))).write "$defs" (some (.object defs)))

theorem loop (m : Nat) : chain (sample (ref "a")) (fun _ => true) m [] = none := by
  apply cycle (q := atDef "a") (n := 1) (d := 1)
  · exact .more (by decide +kernel) (.stay _)
  · exact .more (q := atDef "b") (by decide +kernel) (.more (by decide +kernel) (.stay _))

theorem missing (m : Nat) : chain (sample (ref "z")) (fun _ => true) m [] = none := by
  apply broken (q := atDef "b") (n := 2)
  · exact .more (q := atDef "a") (by decide +kernel) (.more (by decide +kernel) (.stay _))
  · decide +kernel

theorem finite :
    let doc := sample (.object Object.empty)
    chain doc (fun _ => true) 2 [] = none ∧
    chain doc (fun _ => true) 3 [] = some [[],atDef "a",atDef "b"] := by
  decide +kernel

#print axioms loop
#print axioms missing
#print axioms finite

end Wave.StepWave.Form.DirectPath
