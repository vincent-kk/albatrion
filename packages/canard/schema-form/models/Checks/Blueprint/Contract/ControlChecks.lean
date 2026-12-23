import Checks.Blueprint.Contract.Services

namespace Checks.Blueprint.Contract.ControlChecks

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)
open Services
local instance : DecidableEq Step := Schema.eqStep

def rootCheck (schema : Data) : Option String :=
  match compile host 4 schema with
  | .ok _ => none
  | .error msg => some msg

#guard rootCheck (contract_json% r#"{"type":"number","controls":{"active":false}}"#)
  == some "#/controls/active cannot disable the root"
#guard rootCheck (contract_json% r##"{"$ref":"#/$defs/p","$defs":{
  "p":{"type":"object","controls":{"active":"/on === 1"}}}}"##)
  == some "#/$defs/p/controls/active cannot disable the root"
#guard rootCheck (contract_json% r#"{"type":"object","controls":{"active":true},
  "properties":{"x":{"controls":{"active":false}}},
  "allOf":[{"controls":{"active":false},"properties":{"z":{"type":"number"}}}]}"#) == none

def doc := contract_json% r##"{
  "type":"object",
  "controls":{"fields":{"cost":{"active":"./on === 1"}}},
  "properties":{
    "on":{"type":"number","controls":{"visible":false}},
    "q":{"type":"number"},
    "cost":{"type":"number","controls":{"active":"../on === 1","derived":"../q * 10"}},
    "mirror":{"$ref":"#/properties/cost"},
    "payload":{"type":"object","options":{"terminal":true},
      "properties":{"x":{"type":"string"}}}
  },
  "options":{"virtual":{"pair":{"fields":["q","on"]}}}
}"##

def startup : Option (Option Nat × Option Nat × Bool × Bool × Option Nat) := do
  let a ← (compile host 8 doc).toOption
  let v := (contract_json% r#"{"on":1,"q":2,"payload":{"x":7}}"#).value
  let t ← (Engine.boot a 3 id (some v)).join
  let num := fun k => (Engine.numeric Nat).take (Engine.field a t [.key k])
  let x := [.key "payload",.key "x"]
  return (num "on",num "cost",Engine.live a t [.key "pair"],Engine.live a t x,
    (Engine.numeric Nat).take (read? (Engine.root a t) x).join)

theorem separated : startup = some (some 1,some 20,false,false,some 7) := by
  decide +kernel

def two := contract_json% r##"{
  "controls":{"fields":{"x":{"active":false}}},
  "properties":{"x":{"type":"number"},"y":{"$ref":"#/properties/x"}}
}"##

theorem edgeOnly :
    (compile host 3 two).toOption.map (fun a =>
      a.graph.visit (some (.object Object.empty)) 3 [[]]) = some (some [[],[.key "y"]]) := by
  decide +kernel

#print axioms separated
#print axioms edgeOnly
end Checks.Blueprint.Contract.ControlChecks
