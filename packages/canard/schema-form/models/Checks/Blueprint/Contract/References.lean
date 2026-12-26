import Checks.Blueprint.Contract.Conditions

namespace Checks.Blueprint.Contract.References

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)

local instance : DecidableEq Step := Schema.eqStep

def price := contract_json% (include_str "PriceByRef.json")
def prop (k : String) : Addr := [.key "properties",.key k]
def named (k : String) : Addr := [.key "$defs",.key k]
def view (doc : Data) := (compile Services.host 5 doc).toOption.map Program.graph

def pointers (g : Schema Nat Site) (p : Addr) := (g.sites none p).map Site.ptr

theorem shared :
    (view price).map (fun g =>
      (g.names (g.sites none []),pointers g [.key "price"],
        pointers g [.key "quantity"],pointers g [.key "total"])) =
    some (["price","quantity","total"],[named "amount",prop "price"],
      [named "amount",prop "quantity"],[named "product",prop "total"]) := by
  decide +kernel

-- A recursive edge consumes an item coordinate at each return to root.
def tree := contract_json% r##"{
  "type": "array",
  "prefixItems": [{"type":"number"}],
  "items": {"$ref":"#"}
}"##

theorem recursion :
    (view tree).map (fun g =>
      (pointers g [.index 0], pointers g [.index 1],
        pointers g [.index 1,.index 1,.index 0])) =
      some ([[.key "prefixItems",.index 0]],[[],[.key "items"]],[[.key "prefixItems",.index 0]]) := by
  decide +kernel

def escaped := contract_json% r##"{
  "$defs":{"p/q~x":{"type":"string"}},
  "properties":{"z":{"$ref":"#/$defs/p~1q~0x"},"a":{}}
}"##

theorem orderAndEscape :
    (view escaped).map (fun g => (g.names (g.sites none []),pointers g [.key "z"])) =
      some (["z","a"],[named "p/q~x",prop "z"]) := by decide +kernel

def failure (doc : Data) : String :=
  match prepare doc with | .ok _ => "ok" | .error e => e

theorem rejected :
    failure (contract_json% r##"{"$ref":"#/$defs/missing"}"##) =
      "#/$ref invalid or unsupported local reference" ∧
    failure (contract_json% r##"{"default":{"type":"number"},"$ref":"#/default"}"##) =
      "#/$ref invalid or unsupported local reference" ∧
    failure (contract_json% r##"{"$ref":"#/$defs/a","$defs":{"a":{"$ref":"#"}}}"##) =
      "# direct reference cycle" ∧
    failure (contract_json% r##"{"$ref":"external.json"}"##) =
      "#/$ref invalid or unsupported local reference" := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

-- Count data occurrences, not syntax nodes. A second use of the same
-- recursive item declaration at another address consumes its own visit.
def finite := (contract_json% "[7,[8,[]]]").value

theorem occurrences :
    (view tree).map (fun g =>
      (g.visit (some finite) 4 [[]],g.visit (some finite) 5 [[]])) =
    some (none,some [[],[.index 0],[.index 1],[.index 1,.index 0],[.index 1,.index 1]]) := by
  decide +kernel

def pair := contract_json% r##"{
  "$defs":{"link":{"$ref":"#/$defs/line"},
    "line":{"properties":{"v":{"type":"number"}}}},
  "properties":{"a":{"$ref":"#/$defs/link","properties":{"w":{}}},
    "b":{"$ref":"#/$defs/link"}}
}"##

theorem localOnly :
    (view pair).map (fun g =>
      (pointers g [.key "a"],g.names (g.sites none [.key "a"]),
       g.names (g.sites none [.key "b"]),pointers g [.key "b",.key "v"])) =
    some ([named "line",named "link",prop "a"],["v","w"],["v"],[named "line" ++ prop "v"]) := by
  decide +kernel

#print axioms occurrences
#print axioms localOnly

#print axioms shared
#print axioms recursion
#print axioms orderAndEscape
#print axioms rejected

open Scenario

-- A declaration has a schema address. Its occurrences have distinct
-- data paths and may be active at different times.
def sharedDoc := contract_json% r##"{
  "$defs":{
    "node":{"type":"object","properties":{
      "v":{"type":"number","default":3},
      "rows":{"type":"array","items":{"$ref":"#/$defs/node"}}}},
    "alias":{"allOf":[{"$ref":"#/$defs/node"}]}
  },
  "type":"object","properties":{
    "on":{"type":"number"},
    "a":{"$ref":"#/$defs/alias","controls":{"active":"../on === 1"}},
    "b":{"$ref":"#/$defs/node"}
  }
}"##

def sharedInput := contract_json% r#"{
  "initial":{"on":0,"a":{"v":8,"rows":[{"v":6}]},"b":{"v":4}},
  "watch":["on",["a","v"],["a","rows",0,"v"],["b","v"]],
  "steps":[{"set":[["b","v"],9]},{"set":["on",1]}]
}"#

def paths : List Addr :=
  [[.key "a",.key "v"],[.key "a",.key "rows",.index 0,.key "v"],[.key "b",.key "v"]]

def resolved := do
  let a ← (compile Services.host 11 sharedDoc).toOption
  let init ← sharedInput.get "initial"
  let t ← Commands.start a init
  let x := t.1.1.shape
  return paths.map fun p =>
    ((a.graph.initialSites p).map Site.ptr, (Supply.sources x a p).map Site.ptr, (Schema.atSite x p).isSome)

#guard resolved == some (let declarations := [named "node" ++ prop "v"]
  [(declarations,declarations,false),(declarations,declarations,false),
    (declarations,declarations,true)])

-- Check and print the same bounded run without searching twice.
#eval show IO Unit from do
  let repeated := run Services.host 11 3 sharedDoc sharedInput
  IO.println (render repeated)
  unless settled repeated == some [["0","off","off","4"],["0","off","off","9"],
      ["1","8","6","9"]] do
    throw (IO.userError "unexpected reading of a shared reference")

-- A conditional child is declared in the blueprint, but it does not
-- become a fixed child of the referenced object.
def nestedDoc := contract_json% r##"{
  "$defs":{"record":{"type":"object","properties":{"on":{"type":"number"}},
    "if":{"type":"object","required":["on"],"properties":{"on":{"const":1}}},
    "then":{"properties":{"k":{"type":"number","default":5}}}}},
  "type":"object","properties":{"on":{"type":"number"},
    "p":{"type":"object","controls":{"active":"../on === 1"},
      "properties":{"q":{"$ref":"#/$defs/record"}}}}
}"##
def nestedInput := contract_json% r#"{
  "initial":{"on":0,"p":{"q":{"on":0,"k":8}}},
  "watch":["on",["p","q","on"],["p","q","k"]],
  "steps":[{"set":["on",1]},{"set":[["p","q","on"],1]}]
}"#

def classified := do
  let a ← (compile Conditions.plugged 7 nestedDoc).toOption
  let init ← nestedInput.get "initial"
  let t ← Commands.start a init
  let p : Addr := [.key "p",.key "q"]
  return (Schema.depthOf t.1.1.shape, (Supply.reserved t.1.1.shape a p).has "k",
    showValue (read? t.1.1.root (p ++ [Step.key "k"])).join,showValue ((t.2 p).read "k"))

#guard classified == some (2,false,"undefined","8")

def nestedRows := run Conditions.plugged 7 3 nestedDoc nestedInput
#guard settled nestedRows == some [["0","off","off"],["1","0","off"],["1","1","5"]]
#eval IO.println (render nestedRows)

end Checks.Blueprint.Contract.References
