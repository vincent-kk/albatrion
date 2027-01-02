import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

namespace Checks.Blueprint.Contract.Integration

open Scenario Services
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
local instance : DecidableEq Step := Schema.eqStep

-- Reuse the original source schemas without a second declaration list.

def chain := contract_json% (include_str "../../Scenes/DerivedChain.json")
def joinDoc := contract_json% (include_str "../../Scenes/DerivedJoin.json")
def activeDoc := contract_json% (include_str "../../Scenes/ActiveChain.json")

def edits := contract_json% r#"{
  "initial":{"source":2},"watch":["source","twice","total"],
  "steps":[{"set":["source",3]},{"delete":["source"]},{"reset":true}]
}"#

def chainRows := run host 4 4 chain edits
def joinRows := run host 4 4 joinDoc edits

def groupDoc := contract_json% r#"{
  "type":"object","properties":{
    "price":{"type":"number"},"quantity":{"type":"number"},
    "total":{"type":"number","controls":{"derived":"../price * ../quantity"}}},
  "options":{"virtual":{"pair":{"fields":["quantity","price"]}}}
}"#

def groupScript := contract_json% r#"{
  "initial":{"price":2,"quantity":3},"watch":["pair","quantity","price","total"],
  "steps":[{"virtual":["pair",[4,5]]},{"clearVirtual":"pair"},{"reset":true}]
}"#

def groupRows := run host 4 3 groupDoc groupScript

def readGroup : Option (List (Option Nat)) := do
  let a ← (compile host 4 groupDoc).toOption
  let init ← groupScript.get "initial"
  let t ← (Engine.boot a 3 id (some init.value)).join
  let ks ← (Commands.group groupDoc "pair").toOption
  return (Commands.tuple a t ks).map (Engine.numeric Nat).take

theorem ordered : readGroup = some [some 3,some 2] := by decide +kernel
#print axioms ordered

def slots := run host 3 2 (contract_json% r#"{"type":"array","items":{"type":"number","default":5}}"#)
  (contract_json% r#"{"initial":[7],"watch":[[],[0]],
    "steps":[{"delete":[[0]]},{"pop":[[]]},{"push":[[]]},{"reset":true}]}"#)

def nested := run host 3 2 (contract_json% r#"{
  "type":"object","properties":{"p":{"type":"object","properties":{"0":{}}}}
}"#) (contract_json% r#"{"initial":{"p":{"0":3}},"watch":[["p","0"],["p",0]],
  "steps":[{"set":[["p","0"],null]},{"delete":[["p","0"]]},{"reset":true}]}"#)

def activeRows := run host 5 5 activeDoc (contract_json% r#"{
  "initial":{"on":1,"mode":1,"price":7},"watch":["mode","price","copy"],
  "steps":[{"set":["on",0]},{"set":["on",1]}]
}"#)

#guard settled chainRows == some [["2","4","5"],["3","6","7"],["undefined","6","7"],["2","4","5"]]
#guard settled joinRows == some [["2","4","6"],["3","6","9"],["undefined","6","9"],["2","4","6"]]
#guard settled groupRows == some [["off","3","2","6"],["off","4","5","20"],
  ["off","undefined","undefined","20"],["off","3","2","6"]]
#guard settled slots == some [["length=1","7"],["length=1","undefined"],["length=0","off"],
  ["length=1","5"],["length=1","7"]]
#guard settled nested == some [["3","off"],["null","off"],["undefined","off"],["3","off"]]
#guard settled activeRows == some [["1","7","7"],["off","off","7"],["1","7","7"]]
#guard render (run host 4 3 groupDoc (contract_json% r#"{
  "initial":{},"watch":[],"steps":[{"virtual":["pair",[1]]}]}"#)) ==
    "error virtual 1 group arity mismatch"

#eval IO.println (render groupRows)
#eval IO.println (render slots)
#eval IO.println (render nested)

end Checks.Blueprint.Contract.Integration
