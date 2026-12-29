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

end Checks.Blueprint.Contract.Discriminator
