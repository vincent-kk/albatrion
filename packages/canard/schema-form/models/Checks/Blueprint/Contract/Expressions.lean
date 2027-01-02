import Checks.Blueprint.Contract.Services
import Checks.Blueprint.Contract.Scenario

namespace Checks.Blueprint.Contract.Expressions

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Services Scenario
local instance : DecidableEq Step := Schema.eqStep

-- Serializable projection of Checks/Scenes/VisiblePrice.js. The handler
-- is registered by source pointer. The captured fee is fixed per run.
def doc := contract_json% r#"{
  "type":"object","properties":{
    "on":{"type":"number"},
    "price":{"type":"number","controls":{"active":"../on === 1"}},
    "quantity":{"type":"number"},
    "copy":{"type":"number","controls":{"derived":"../price"}},
    "total":{"type":"number"}
  }
}"#

def priceKey := Address.key [.key "price"]
def totalKey := Address.key [.key "total"]

def charge (fee : Nat) : Handler := fun _ v root =>
  let amount := do
    let x ← v
    let y ← root priceKey
    return Value.number (x * y + fee)
  [(totalKey,amount)]

def connected (fee : Nat) : Host := {host with
  inject := fun d => if d = [.key "properties",.key "quantity"] then some (charge fee) else none
  permits := fun _ k j => k == Address.key [.key "quantity"] && j == totalKey}

def inputs := contract_json% r#"{
  "initial":{"on":1,"price":2,"quantity":3},
  "watch":["price","quantity","copy","total"],
  "steps":[{"merge":{"price":4}},{"merge":{"quantity":2}},
    {"merge":{"on":0}},{"merge":{"quantity":5}}]
}"#

def report := run (connected 0) 6 3 doc inputs

theorem capture (n fee : Nat) (root : String → Option Nat) (v : Nat)
    (hit : root priceKey = some v) :
    charge fee [.key "quantity"] (some n) root = [(totalKey,some (.number (n*v+fee)))] := by
  simp [charge,hit]

#print axioms capture
def readings (r : Result Table) := (settled r).map (·.map (·.drop 2))

#guard readings report == some [["2","6"],["4","6"],["4","8"],["4","8"],["4","undefined"]]
#guard readings (run (connected 1) 6 3 doc inputs) ==
  some [["2","7"],["4","7"],["4","9"],["4","9"],["4","undefined"]]

#eval IO.println (render report)

end Checks.Blueprint.Contract.Expressions
