import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

namespace Checks.Blueprint.Contract.Discriminator

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)
open Scenario Services
local instance : DecidableEq Step := Schema.eqStep

def schemaDoc := contract_json% (include_str "Kind.json")
def script := contract_json% r#"{
  "initial":{"common":4,"kind":0},"watch":["common","kind","x","y"],
  "steps":[{"merge":{"kind":2}},{"merge":{"kind":9}},
    {"overwrite":{"common":4}},{"merge":{"kind":0}}]
}"#

def fields (doc v : Data) : Option (List Addr) := do
  let a ← (compile host 4 doc).toOption
  a.graph.visit (some v.value) 4 [[]]

def common : List Addr := [[],[.key "common"],[.key "kind"]]

theorem visible :
    fields schemaDoc (contract_json% r#"{"kind":0}"#) = some (common ++ [[.key "x"]]) ∧
    fields schemaDoc (contract_json% r#"{"kind":1}"#) = some (common ++ [[.key "y"]]) ∧
    fields schemaDoc (contract_json% r#"{"kind":2}"#) = some (common ++ [[.key "y"]]) ∧
    fields schemaDoc (contract_json% r#"{"kind":9}"#) = some common ∧
    fields schemaDoc (.obj []) = some common := by
  refine ⟨?_,?_,?_,?_,?_⟩ <;> decide +kernel

def other := contract_json% r#"{
  "controls":{"discriminator":"kind"},
  "anyOf":[
    {"properties":{"kind":{"enum":["1",null]},"text":{}}},
    {"properties":{"kind":{"const":1},"number":{}}}
  ]
}"#

-- The address-only common tag leaves 1 and "1" distinct. Null is
-- registered explicitly. Absence never selects it.
theorem typed :
    let k : Addr := [.key "kind"]
    fields other (contract_json% r#"{"kind":1}"#) = some [[],k,[.key "number"]] ∧
    fields other (contract_json% r#"{"kind":"1"}"#) = some [[],k,[.key "text"]] ∧
    fields other (contract_json% r#"{"kind":null}"#) = some [[],k,[.key "text"]] ∧
    fields other (.obj []) = some [[],k] := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

def errorAt (doc : Data) :=
  match compile host 4 doc with
  | .error e => e
  | .ok _ => "ok"

theorem rejected :
    errorAt (contract_json% r#"{
      "controls":{"discriminator":"kind"},"oneOf":[
        {"properties":{"kind":{"const":1}}},
        {"properties":{"kind":{"enum":[0,1]}}}
      ]}"#) = "#/oneOf overlapping kind labels" ∧
    errorAt (contract_json% r#"{
      "controls":{"discriminator":"mode"},"anyOf":[{}]}"#) =
      "#/controls/discriminator expected kind" ∧
    errorAt (contract_json% r#"{
      "controls":{"discriminator":"kind"},"anyOf":[{}]}"#) =
      "#/anyOf/0 expected one kind const or enum" := by
  refine ⟨?_,?_,?_⟩ <;> decide +kernel

#print axioms typed
#print axioms rejected

#print axioms visible

-- Missing labels are allowed beside a tagged alternative. They cannot
-- make an empty declaration valid or hide a duplicate across alternatives.
#guard errorAt (contract_json% r#"{"controls":{"discriminator":"kind"},"oneOf":[
  {"properties":{"kind":{"const":1}}},{"type":"null"},
  {"properties":{"kind":{"enum":[1,2]}}}]}"#) == "#/oneOf overlapping kind labels"
#guard errorAt (contract_json% r#"{"controls":{"discriminator":"kind"},"anyOf":[
  {"properties":{"kind":{"const":1}}},{"properties":{"kind":{"enum":[]}}}]}"#) ==
    "#/anyOf/1 expected one kind const or enum"
#guard errorAt (contract_json% r#"{"controls":{"discriminator":"kind"},"anyOf":[
  {"type":"null"},{"type":"object","properties":{"kind":{"type":"number"}}}]}"#) ==
    "#/anyOf/0 expected one kind const or enum"

def result := run host 4 3 schemaDoc script
#guard (result.toOption.map fun table => (table.drop 2).map fun row => (row.drop 3).take 3) ==
  some [["0","7","off"],["2","off","8"],["9","off","off"],
    ["undefined","off","off"],["0","7","off"]]

#eval IO.println (render result)

-- A referenced conjunction and the same declarations written in place
-- give the same fields on both sides of the discriminator edit.
def pet := contract_json% r##"{
  "type":"object","properties":{"pet":{"type":"object",
    "controls":{"discriminator":"kind"},
    "oneOf":[{"$ref":"#/$defs/Cat"},{"$ref":"#/$defs/Dog"}]}},
  "$defs":{
    "Pet":{"type":"object","properties":{"name":{"type":"string"}}},
    "Cat":{"allOf":[{"$ref":"#/$defs/Pet"},{"type":"object","properties":{
      "kind":{"type":"number","const":1},"claws":{"type":"number"}}}]},
    "Dog":{"allOf":[{"$ref":"#/$defs/Pet"},{"type":"object","properties":{
      "kind":{"type":"number","const":2},"bark":{"type":"number"}}}]}}
}"##
def switched := run host 40 8 pet (contract_json% r#"{
  "initial":{"pet":{"kind":1,"name":"n","claws":4}},
  "steps":[{"set":[["pet","kind"],2]}],
  "watch":[["pet","kind"],["pet","name"],["pet","claws"],["pet","bark"]]}"#)
#guard settled switched == some [["1","\"n\"","4","off"],["2","\"n\"","off","undefined"]]
#eval IO.println (render switched)

def inherited (arm : Data) (key := "oneOf") :=
  Data.obj [("type",.arr [.str "object",.str "null"]),
    ("controls",contract_json% r#"{"discriminator":"kind"}"#),
    (key,.arr [contract_json% r#"{"type":"object","properties":{"kind":{"const":1},"x":{}}}"#,
      arm,contract_json% r#"{"type":"null"}"#])]

def edit := contract_json% r#"{"initial":{"kind":1,"x":3},
  "steps":[{"set":["kind",2]},{"set":["kind",9]}],"watch":["kind","x","w"]}"#

def inheritedArm := contract_json% r#"{"type":"object","allOf":[
  {"properties":{"kind":{"const":2},"w":{}}}]}"#

-- Two providers narrow the same branch. The other branch may still use 1.
def combined := contract_json% r#"{"allOf":[
  {"properties":{"kind":{"enum":[1,2]}}},
  {"allOf":[{"properties":{"kind":{"allOf":[{"enum":[2,9]}]},"w":{}}}]}]}"#

#guard ["oneOf","anyOf"].all fun key => [inheritedArm,combined].all fun arm =>
  settled (run host 40 8 (inherited arm key) edit) ==
    some [["1","3","off"],["2","off","undefined"],["9","off","off"]]

#guard errorAt (inherited (contract_json% r#"{"properties":{"kind":{"const":2}},
  "allOf":[{"properties":{"kind":{"enum":[3,4]}}}]}"#)) ==
    "#/oneOf/1 expected one kind const or enum"

-- A choice or guard below the branch cannot tag its parent.
#guard [contract_json% r#"{"oneOf":[{"properties":{"kind":{"const":1}}}]}"#,
        contract_json% r#"{"anyOf":[{"properties":{"kind":{"const":1}}}]}"#,
        contract_json% r#"{"allOf":[{"controls":{"active":"./on === 1"},
          "properties":{"kind":{"const":1}}}]}"#].all fun arm =>
  errorAt (inherited arm) == "ok"

-- A non-object cannot own the kind edge, even through a conjunction.
-- Registering its tag would make the selected type hide the selector.
#guard [contract_json% r#"{"type":"null"}"#,
        contract_json% r#"{"anyOf":[{"type":"number"},{"type":"null"}]}"#].all fun t =>
  let tag := contract_json% r#"{"properties":{"kind":{"const":2},"w":{"default":9}}}"#
  let arm := Data.obj [("allOf",.arr [t,tag])]
  settled (run host 40 8 (inherited arm) edit) ==
    some [["1","3","off"],["2","off","off"],["9","off","off"]]

end Checks.Blueprint.Contract.Discriminator
