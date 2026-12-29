import Checks.Blueprint.Contract.Services
import Checks.Blueprint.Contract.Scenario

namespace Checks.Blueprint.Contract.Conditions

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
open Scenario Services
local instance : DecidableEq Step := Schema.eqStep

-- A witness for one host binding. No general validation algorithm.
def onOne (v : Raw Nat) : Bool :=
  (Engine.numeric Nat).take ((Value.fields v).read "on") == some 1

def witness : Validator := fun doc p =>
  match (doc.index []).lookup p with
  | some (.obj [("type",.str "object"),("required",.arr [.str "on"]),
      ("properties",.obj [("on",.obj [("const",.num 1)])])]) =>
    some onOne
  | _ => none

def plugged := {host with validator := some witness}
def schemaDoc := contract_json% (include_str "Conditional.json")
def script := contract_json% r#"{
  "initial":{"on":0,"q":2},"watch":["on","q","cost","fee"],
  "steps":[{"merge":{"on":1}},{"merge":{"q":3}},{"merge":{"on":0}}]
}"#

def names (h : Host) (doc input : Data) (p : Addr := []) : Option (List String) := do
  let a ← (compile h 8 doc).toOption
  return (a.graph.names (a.graph.sites (some input.value) p)).eraseDups

theorem distinction :
    let v := contract_json% r#"{"on":0}"#
    names plugged schemaDoc v = some ["on","q","fee"] ∧
    names host schemaDoc v = some ["on","q"] ∧
    names plugged schemaDoc (contract_json% r#"{"on":1}"#) = some ["on","q","cost"] := by
  refine ⟨?_,?_,?_⟩ <;> decide +kernel

#print axioms distinction

-- The same source pointer, evaluated at different row occurrences.
def rows := contract_json% r##"{
  "$defs":{"item":{"properties":{"on":{}},
    "if":{"type":"object","required":["on"],"properties":{"on":{"const":1}}},
    "then":{"properties":{"x":{}}},"else":{"properties":{"y":{}}}}},
  "type":"array","items":{"$ref":"#/$defs/item"}
}"##

theorem perRow :
    let v := contract_json% r#"[{"on":1},{"on":0}]"#
    names plugged rows v [.index 0] = some ["on","x"] ∧
    names plugged rows v [.index 1] = some ["on","y"] := by
  constructor <;> decide +kernel

-- An if cannot capture a then from a sibling allOf entry.
theorem separate :
    names plugged (contract_json% r#"{"allOf":[
      {"if":{"type":"object","required":["on"],"properties":{"on":{"const":1}}}},
      {"then":{"properties":{"wrong":{}}}}
    ]}"#) (contract_json% r#"{"on":1}"#) = some [] := by decide +kernel

def alternatives (k : String) : Data :=
  let wrapper := contract_json% r#"{
    "if":{"type":"object","required":["on"],"properties":{"on":{"const":1}}},
    "then":{"properties":{"x":{}}},"else":{"properties":{"y":{}}}
  }"#
  .obj [(k,.arr [wrapper])]

theorem explicitSelection :
    let v := contract_json% r#"{"on":1}"#
    names plugged (alternatives "oneOf") v = some ["x"] ∧
    names plugged (alternatives "anyOf") v = some ["x"] ∧
    names host (alternatives "oneOf") v = some [] ∧
    names host (alternatives "anyOf") v = some [] := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

def diagnostic (h : Host) (doc : Data) :=
  match compile h 8 doc with
  | .ok _ => "ok"
  | .error msg => msg

theorem errors :
    diagnostic {host with validator := some (fun _ _ => none)} schemaDoc =
      "#/$defs/rule/if no validator binding" ∧
    diagnostic host (contract_json% r##"{"allOf":[{"$ref":"#"}]}"##) =
      "#/allOf/0 cyclic in-place expansion outside contract" := by
  constructor <;> decide +kernel

theorem openBranch :
    names host (contract_json% r#"{"anyOf":[{"properties":{"x":{}}}]}"#)
      (contract_json% "{}") = some ["x"] := by
  decide +kernel

#print axioms openBranch

-- Each fragment sees the same snapshot. Overlay order is observable
-- only when more than one selected declaration offers the same keyword.
def mixed := contract_json% r##"{
  "$defs":{"price":{"type":"number","default":2}},
  "allOf":[
    {"properties":{"price":{"$ref":"#/$defs/price"}}},
    {"controls":{"discriminator":"kind"},"oneOf":[
      {"properties":{"kind":{"const":0}},
       "if":{"type":"object","required":["on"],"properties":{"on":{"const":1}}},
       "then":{"properties":{"price":{"$ref":"#/$defs/price","default":3}}}},
      {"properties":{"kind":{"const":1}}}
    ]}
  ]
}"##

def offered (h : Host) (v : Data) : Option Nat := do
  let a ← (compile h 4 mixed).toOption
  let layout := a.graph.table (some v.value) 4
  (Engine.numeric Nat).take (a.fallback layout [.key "price"])

theorem order :
    let v := contract_json% r#"{"kind":0,"on":1}"#
    offered plugged v = some 3 ∧
    offered host v = some 2 ∧
    offered plugged (contract_json% r#"{"kind":1,"on":1}"#) = some 2 ∧
    offered plugged (contract_json% r#"{"kind":0,"on":0}"#) = some 2 := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

#print axioms order

#print axioms perRow
#print axioms separate
#print axioms explicitSelection
#print axioms errors

-- The condition sees a typed flag. A restriction provided by its own
-- selected arm cannot retroactively change the condition's input.
def narrowed := contract_json% r#"{
  "type":"object","properties":{"on":{"type":"number"},"cost":{"type":["number","string"]}},
  "if":{"type":"object","required":["on"],"properties":{"on":{"const":1}}},
  "then":{"properties":{"cost":{"type":"number"},"selected":{"type":"number","default":7}}}
}"#

def firstArm (h : Host) := do
  let a ← (compile h 4 narrowed).toOption
  let d := contract_json% r#"{"on":"1","cost":"2"}"#
  let t ← Commands.start a d
  let p := [Step.key "cost"]
  return (showValue (read? (Commands.snapshot a d (some d.value)) p).join,
    showValue (Engine.field a t p), Engine.live a t [.key "selected"])

#guard firstArm plugged == some ("\"2\"","2",true)
#guard firstArm host == some ("\"2\"","\"2\"",false)

def enabledRows := run plugged 5 3 schemaDoc script
def omittedRows := run host 5 3 schemaDoc script

def settled (table : Result Table) := table.toOption.map fun xs =>
  ((xs.drop 2).filter (fun r => r[8]? == some "true")).map fun r => (r.drop 4).take 2

#guard settled enabledRows == some [["off","5"],["20","off"],["30","off"],["off","5"]]
#guard settled omittedRows == some (List.replicate 4 ["off","off"])

#eval IO.println (render enabledRows)
#eval IO.println (render omittedRows)

end Checks.Blueprint.Contract.Conditions
