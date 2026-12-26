import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

namespace Checks.Blueprint.Contract.Frozen

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Services Scenario
local instance : DecidableEq Step := Schema.eqStep

def key (k : String) := Address.key [.key k]

def doc := contract_json% r#"{
  "type":"object","properties":{
    "zip":{"type":"number"},"on":{"type":"number"},
    "bonus":{"type":"number","default":5,"controls":{"active":"../on === 1"}}
  }}"#

-- The callback always runs when its observation changes. Only the
-- visibility at the two ends of this wave controls the frozen original.
def h : Host := {host with
  permits := fun _ _ _ => true
  inject := fun d => if d == [.key "properties",.key "zip"] then
    some (fun _ v _ => match v with
      | some 2 => [(key "bonus",some (.number 8)),(key "zip",some (.number 3))]
      | some 3 => [(key "on",some (.number 1))]
      | some 4 => [(key "bonus",none)]
      | _ => [])
    else none}

def delayed := contract_json% r#"{
  "initial":{"on":0},"watch":["on","zip","bonus"],
  "steps":[{"set":["zip",2]}]}"#
def erase := contract_json% r#"{
  "initial":{"on":1,"bonus":7},"watch":["on","zip","bonus"],
  "steps":[{"merge":{"on":0,"zip":4}},{"set":["on",1]}]}"#

#guard settled (run h 4 2 doc delayed) ==
  some [["0","undefined","off"],["1","3","5"]]
#guard settled (run h 4 2 doc erase) ==
  some [["1","undefined","7"],["0","4","off"],["1","4","7"]]

-- A terminal owns its opaque children even while it is hidden.
def terminal := contract_json% r#"{
  "type":"object","properties":{
    "zip":{"type":"number"},"on":{"type":"number"},
    "bonus":{"type":"object","options":{"terminal":true},"controls":{"active":"../on === 1"}}
  }}"#
def payload := contract_json% r#"{
  "initial":{"on":1,"bonus":{"k":7}},"watch":["bonus"],
  "steps":[{"merge":{"on":0,"zip":4}},{"set":["on",1]}]}"#
def showK : Tree.Raw Nat → String
  | some (.object o) => showValue (o.read "k")
  | v => showValue v

#guard settled (run h 4 2 terminal payload showK) == some [["7"],["off"],["7"]]

-- A new slot has no predecessor. Keep both the field and the parent's
-- extra if the same request hides the array until the next input.
def closing := contract_json% r#"{
  "type":"object","properties":{
    "zip":{"type":"number"},"on":{"type":"number"},
    "rows":{"type":"array","controls":{"active":"../on === 1"},
      "items":{"type":"object","properties":{"a":{"type":"number"}}}}
  }}"#
def extendRows : Host := {h with inject := fun d =>
  if d == [.key "properties",.key "zip"] then some (fun _ v _ =>
    if v == some 1 then [(key "on",some (.number 0)),
      (key "rows",some (contract_json% r#"[{"a":1},{"a":2,"k":6}]"#).value)]
    else []) else none}
def reopen := contract_json% r#"{
  "initial":{"on":1,"rows":[{"a":7}]},"watch":[["rows",1],["rows",1,"a"]],
  "steps":[{"set":["zip",1]},{"set":["on",1]}]}"#

#guard settled (run extendRows 40 8 closing reopen showK) ==
  some [["off","off"],["off","off"],["6","2"]]

-- The whole incoming object has a destination even when it immediately hides.
def nullable := contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"p":{"type":["object","null"],"controls":{"active":"../on === 1"},
    "properties":{"a":{"type":"number"}}}}}"#
def first := contract_json% r#"{
  "initial":{"on":1,"p":null},"watch":["p",["p","a"]],
  "steps":[{"merge":{"on":0,"p":{"a":2,"k":4}}},{"set":["on",1]}]}"#
#guard settled (run host 40 8 nullable first showK) ==
  some [["null","off"],["off","off"],["4","2"]]

end Checks.Blueprint.Contract.Frozen
