import Checks.Blueprint.Contract.Agreement

namespace Checks.Blueprint.Contract.Calculated

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Services Scenario
local instance : DecidableEq Step := Schema.eqStep

def key (name : String) := Address.key [.key name]

def delayed := contract_json% r#"{
  "type":"object","properties":{"source":{"type":"number"},"on":{"type":"number"},
    "rows":{"type":"array","options":{"terminal":true},"controls":{"active":"../on === 1"}}}
}"#

def chain : Host := {host with
  inject := fun d => match d with
    | [.key "properties",.key "source"] =>
      some (fun _ v _ => v.toList.map fun _ => (key "on",some (.number 1)))
    | [.key "properties",.key "on"] =>
      some (fun _ v _ => v.toList.map fun _ =>
        (key "rows",some (.array (.ofItems [some (.number 8)]))))
    | _ => none
  permits := fun _ k j => (k == key "source" && j == key "on") ||
    (k == key "on" && j == key "rows")}

def early := contract_json% r#"{
  "initial":{"on":1,"rows":[7]},"watch":["on","rows",["rows",0]],"steps":[]
}"#
def late := contract_json% r#"{
  "initial":{"source":1,"rows":[7]},"watch":["on","rows",["rows",0]],"steps":[]
}"#

def result (script : Data) := run chain 5 4 delayed script Terminal.showArray
#guard settled (result early) == some [["1","[7]","off"]]
#guard settled (result late) == settled (result early)
#eval IO.println (render (Agreement.beside (result early) (result late)))

-- Both requests occur in the same batch. The old value is supplied
-- only when the field appears. A later input releases the hold.
def together : Host := {chain with
  inject := fun d => if d == [.key "properties",.key "source"] then
    some (fun _ v _ => match v with
      | some n => [(key "on",some (.number 1)),(key "rows",some (.array (.ofItems [some (.number n)])))]
      | none => [])
    else none
  permits := fun _ k j => k == key "source" && (j == key "on" || j == key "rows")}

def original := contract_json% r#"{
  "initial":{"source":8,"rows":[7]},"watch":["on","rows",["rows",0]],
  "steps":[{"set":["source",9]}]
}"#
def vacant := contract_json% r#"{
  "initial":{"source":8,"rows":[]},"watch":["on","rows",["rows",0]],
  "steps":[{"set":["source",9]}]
}"#
def coupled (input : Data) := run together 5 4 delayed input Terminal.showArray
#guard settled (coupled original) == some [["1","[7]","off"],["1","[9]","off"]]
#guard settled (coupled vacant) == some [["1","[]","off"],["1","[9]","off"]]
#eval IO.println (render (Agreement.beside (coupled original) (coupled vacant)))

def doc := contract_json% r#"{
  "type":"object","properties":{"source":{"type":"number"},
    "p":{"type":"object","additionalProperties":true},
    "cost":{"type":"number","default":5,"controls":{"active":"../p/meta/0 === 7"}}}
}"#

def first : Tree.Addr := [.key "p",.key "meta",.index 0]

def writer : Host := {host with
  active := fun _ s => if s == "../p/meta/0 === 7" then
    some (fun r _ => (Engine.numeric Nat).take (read? r first).join == some 7)
    else none
  inject := fun d => if d == [.key "properties",.key "source"] then
    some (fun _ v _ => match v with
      | some 7 => [(Address.key first,some (.number 7))]
      | some 8 => [(key "p",some (contract_json% r#"{"meta":[4]}"#).value),
          (Address.key first,some (.number 8))]
      | some 9 => [(key "p",some (.object Object.empty))]
      | _ => [])
    else none
  permits := fun _ k j => k == key "source" && (j == key "p" || j == Address.key first)}

def script := contract_json% r#"{
  "initial":{"p":{"meta":[2,3]}},"watch":["source","p",["p","meta"],"cost"],
  "steps":[{"set":["source",7]},{"set":["source",8]},{"set":["source",9]}]
}"#
def display : Tree.Raw Nat → String
  | some (.object o) => "meta=" ++ Terminal.showArray (o.read "meta")
  | v => showValue v

def table := run writer 5 4 doc script display
#guard settled table == some [["undefined","meta=[2,3]","off","off"],
  ["7","meta=[7,3]","off","5"],["8","meta=[8]","off","off"],
  ["9","meta=undefined","off","off"]]
#eval IO.println (render table)

end Checks.Blueprint.Contract.Calculated
