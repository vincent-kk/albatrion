import Wave.StepWave.Form.Structure.StaticRef

namespace Wave.StepWave.Form.StaticRef

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Addr)
open Wave.Schema.Graph

namespace Shared

local instance : DecidableEq Step := Wave.StepWave.Form.Schema.eqStep

def member (k : String) (v : Value Nat) := Value.object (Object.empty.write k (some v))
def source := member "$ref" (.string "#/$defs/a~1b")
def target : Addr := [.key "$defs",.key "a/b"]
def owner (k : String) : Addr := [.key "properties",.key k]
def document : Value Nat :=
  let props := (Object.empty.write "left" (some source)).write "right" (some source)
  .object ((Object.empty.write "$defs" (some (member "a/b" (member "type" (.string "number"))))).write
    "properties" (some (.object props)))

def sites (k : String) := chain document (fun p => decide (p = target)) 2 (owner k)

theorem links :
    sites "left" = some [owner "left",target] ∧
    sites "right" = some [owner "right",target] ∧
    link document (fun _ => false) (owner "left") = none ∧
    Pointer.resolve document (fun _ => true) "#/$defs/missing" = none := by
  decide +kernel

-- Build only after both lookups succeed. The two own scopes and the
-- common target are retained for validation, not assigned control priority.
def linked : Option (Schema Nat Addr) := do
  let l ← sites "left"
  let r ← sites "right"
  return {
    roots := [[]]
    properties := fun p => if p.isEmpty then [("left",owner "left"),("right",owner "right")] else []
    items := fun _ _ => []
    expand := fun _ _ d => if d = owner "left" then l else if d = owner "right" then r else [d]
  }

theorem two_fields :
    (linked.bind fun g => g.visit none 3 [[]]) = some [[],[.key "left"],[.key "right"]] ∧
    (linked.map fun g => g.sites none [.key "left"]) = some [owner "left",target] ∧
    (linked.map fun g => g.sites none [.key "right"]) = some [owner "right",target] := by
  decide +kernel

theorem recursive : ∀ n, chain (member "$ref" (.string "#")) (fun _ => true) n [] = none :=
  self _ _ _ (by decide +kernel)

end Shared
#print axioms Shared.links
#print axioms Shared.two_fields
#print axioms Shared.recursive

end Wave.StepWave.Form.StaticRef
