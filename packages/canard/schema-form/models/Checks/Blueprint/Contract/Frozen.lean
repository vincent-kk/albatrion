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

end Checks.Blueprint.Contract.Frozen
