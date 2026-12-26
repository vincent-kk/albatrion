import Checks.Blueprint.Contract.Services
import Checks.Blueprint.Contract.Scenario

namespace Checks.Blueprint.Contract.Ranking
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)
local instance : DecidableEq Step := Schema.eqStep

-- A trailing reference returns to the root. Even after two such edges,
-- collecting the target fragment before the referring site is out of rank.
def recursive := contract_json% r##"{
  "type":["array","number"],"items":{"$ref":"#","default":3},
  "allOf":[{"default":2}]}"##

def ranks := do
  let a ← (compile Services.host 4 recursive).toOption
  let unordered := {a.graph with rank := none}
  let path : Addr := [.index 0,.index 0]
  let root := some (contract_json% "[[[]]]").value
  let xs ← Schema.atSite (unordered.table root a.fuel) path
  let ys ← Schema.atSite (a.graph.table root a.fuel) path
  return (xs.map Site.rank,ys.map Site.rank)

theorem counterexample :
    ranks = some ([[0,0,0,0],[0,0,0,0,1,0],[0,0,0,0]],
                  [[0,0,0,0],[0,0,0,0],[0,0,0,0,1,0]]) := by decide +kernel

def doc := contract_json% r#"{
  "type":"object","properties":{
    "a":{"type":"number"},"b":{"type":"number"},"saved":{"type":"number"}},
  "allOf":[{"properties":{"a":{"type":"number"}}}]}"#
def input := contract_json% r#"{
  "initial":{"a":1,"b":2},"watch":["a","b","saved"],"steps":[]}"#

def host : Host := {Services.host with
  permits := fun _ _ _ => true
  inject := fun d => match d with
    | [.key "properties",.key "a"] => some fun _ _ _ =>
        [(Address.key [.key "saved"],some (.number 9))]
    | [.key "properties",.key "b"] |
      [.key "allOf",.index 0,.key "properties",.key "a"] =>
        some fun _ v _ => [(Address.key [.key "saved"],v.map Value.number)]
    | _ => none}

-- Only the last handler at a contributes. Its rank follows b even though
-- the original a edge precedes b. A stale first handler would also write 9.
def result := Scenario.run host 4 4 doc input
#eval IO.println (Scenario.render result)
#guard Scenario.settled result == some [["1","2","1"]]
#guard (result.toOption.bind fun table => table[2]?) ==
  some ["boot","0","1","2","undefined","-","#/saved=2, #/saved=1","false"]

def mixed := contract_json% r##"{
  "$defs":{"xy":{"properties":{"x":{},"y":{}}}},
  "allOf":[{"$ref":"#/$defs/xy","properties":{"z":{}}}]}"##

theorem names :
    ((compile Services.host 4 mixed).toOption.map fun a =>
      a.graph.names (a.graph.sites none [])) = some ["x","z","y"] := by decide +kernel

def owner := contract_json% r#"{
  "type":"object","properties":{"a":{"type":"number","default":3},"b":{"type":"number"}},
  "controls":{"fields":[{"targets":["a","b"],"controls":{"default":2}}]}}"#
#guard Scenario.settled (Scenario.run Services.host 3 4 owner
  (contract_json% r#"{"initial":{},"watch":["a","b"],"steps":[]}"#)) == some [["3","2"]]

-- Different child indices must not reverse two equally ranked owners.
def tiedOwners := contract_json% r##"{
  "$defs":{"base":{"type":"object","properties":{"x":{},"p":{"type":"number"}},
    "controls":{"fields":{"p":{"default":2}}}}},
  "$ref":"#/$defs/base","properties":{"p":{"type":"number"}},
  "controls":{"fields":{"p":{"default":3}}}}"##
def tiedResult := Scenario.run Services.host 3 4 tiedOwners
  (contract_json% r#"{"initial":{},"watch":["p"],"steps":[]}"#)
#eval IO.println (Scenario.render tiedResult)
#guard Scenario.settled tiedResult == some [["3"]]

-- A referenced fragment wins the formula independently of the direct
-- default. Only the host binding of the selected expression is used.
def formulas := contract_json% r##"{
  "$defs":{"amount":{"allOf":[{"controls":{"derived":"../source * 2"}}]}},
  "type":"object","properties":{
    "source":{"type":"number"},"price":{"type":"number"},
    "p":{"$ref":"#/$defs/amount","type":"number","default":8,
      "controls":{"derived":"../price"}}}}"##
def formulaResult := Scenario.run Services.host 4 4 formulas
  (contract_json% r#"{"initial":{"source":2,"price":7},"watch":["source","price","p"],
    "steps":[{"set":["source",3]}]}"#)
#eval IO.println (Scenario.render formulaResult)
#guard Scenario.settled formulaResult == some [["2","7","8"],["3","7","6"]]

#print axioms names

-- Nested positions are numeric. Equal keys preserve layout order.
theorem rows :
    let entry := fun (k : String) (n : Nat) (r : List Nat) =>
      ([Step.index 1,.index n,.key k],[Site.mk [] r])
    sourceOrder (fun _ => true) (some [entry "a" 10 [1],entry "a" 2 [1],
      entry "b" 2 [1],entry "c" 10 [0]]) =
    [[.index 1,.index 10,.key "c"],[.index 1,.index 2,.key "a"],
      [.index 1,.index 2,.key "b"],[.index 1,.index 10,.key "a"]] := by decide +kernel

#print axioms counterexample
#print axioms rows
end Checks.Blueprint.Contract.Ranking
