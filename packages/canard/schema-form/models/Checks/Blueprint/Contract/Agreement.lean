import Checks.Blueprint.Contract.Terminal

namespace Checks.Blueprint.Contract.Agreement

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Services Scenario
local instance : DecidableEq Step := Schema.eqStep

-- Vary the schema representation or the input boundary. Keep the
-- actual readings visible even when the fixed point is unexpected.
def direct := contract_json% r#"{
  "type":"object","properties":{"on":{"type":"number"},
    "p":{"type":"object","controls":{"active":"../on === 1"},
      "properties":{"x":{"type":"number","default":3}}}}
}"#

def linked := contract_json% r##"{
  "$defs":{"body":{"type":"object","properties":{"x":{"type":"number","default":3}}}},
  "type":"object","properties":{"on":{"type":"number"},
    "p":{"$ref":"#/$defs/body","controls":{"active":"../on === 1"}}}
}"##

def cold := contract_json% r#"{
  "initial":{"on":0,"p":{"x":8}},"watch":["on","p",["p","x"]],
  "steps":[{"set":["on",1]}]
}"#

def warm := contract_json% r#"{
  "initial":{"on":1,"p":{"x":8}},"watch":["on","p",["p","x"]],
  "steps":[{"set":["on",0]},{"set":["on",1]}]
}"#

def dormant (doc script : Data) := run host 5 3 doc script

def gate := contract_json% r#"{
  "type":"object","properties":{"on":{"type":"number"},
    "rows":{"type":"array","items":{"type":"object","properties":{
      "k":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}
}"#

def gateHost : Host := {host with
  active := fun p expr =>
    if expr == "/on === 1" then some (fun r _ => Conditions.onOne r)
    else host.active p expr}

def loaded := contract_json% r#"{
  "initial":{"on":0,"rows":[{"k":9}]},"watch":["on",["rows",0,"k"]],
  "steps":[{"set":["on",1]}]
}"#
def pushed := contract_json% r#"{
  "initial":{"on":0,"rows":[]},"watch":["on",["rows",0,"k"]],
  "steps":[{"push":["rows",{"k":9}]},{"set":["on",1]}]
}"#
def replaced := contract_json% r#"{
  "initial":{"on":0,"rows":[]},"watch":["on",["rows",0,"k"]],
  "steps":[{"set":["rows",[{"k":9}]]},{"set":["on",1]}]
}"#
def arrival (script : Data) := run gateHost 5 3 gate script

-- The same gate under an existing, empty object. Distinguish a write
-- while hidden from a write that also activates the child.
def parent := contract_json% r#"{
  "type":"object","properties":{"on":{"type":"number"},
    "p":{"type":"object","properties":{
      "k":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}
}"#
def later := contract_json% r#"{
  "initial":{"on":0,"p":{}},"watch":["on",["p","k"]],
  "steps":[{"merge":{"p":{"k":9}}},{"set":["on",1]}]
}"#
def together := contract_json% r#"{
  "initial":{"on":0,"p":{}},"watch":["on",["p","k"]],
  "steps":[{"merge":{"on":1,"p":{"k":9}}}]
}"#
def objectGate (script : Data) := run gateHost 5 3 parent script

def typed := contract_json% r#"{
  "type":"object","properties":{"on":{"type":"number"},
    "x":{"type":"number","default":5,"controls":{"active":"../on === 1"}},
    "saved":{"type":"number"}}
}"#

def fromText := contract_json% r#"{
  "initial":{"on":"1"},"watch":["on","x","saved"],"steps":[]
}"#
def fromNumber := contract_json% r#"{
  "initial":{"on":1},"watch":["on","x","saved"],"steps":[]
}"#

def again := contract_json% r#"{
  "initial":{"on":"1"},"watch":["on","x","saved"],
  "steps":[{"set":["on",0]},{"reset":true}]
}"#

def onKey := Address.key [.key "on"]
def savedKey := Address.key [.key "saved"]

def recorder : Host := {host with
  inject := fun d => if d = [.key "properties",.key "on"] then
    some (fun _ _ root => [(savedKey,some (.number ((root (Address.key [.key "x"])).getD 0)))])
    else none
  permits := fun _ k j => k == onKey && j == savedKey}

def first (script : Data) := run recorder 4 3 typed script

-- Keep exactly the same string original. Change only the value supplied
-- to the initial guard, using the blueprint rather than a case-specific reader.
def savedAtBoot (snapshot : Model → Data → Tree.Raw Nat → Tree.Raw Nat) : Option (Bool × Option Nat) := do
  let a ← (compile recorder 4 typed).toOption
  let init ← fromText.get "initial"
  let t ← (Engine.boot a 3 (snapshot a init) (some init.value)).join
  let intact := match (read? t.1.1.root [.key "on"]).join with
    | some (.string "1") => true
    | _ => false
  return (intact,(Engine.numeric Nat).take (Engine.field a t [.key "saved"]))

theorem snapshotMatters :
    savedAtBoot (fun _ _ => id) = some (true,some 0) ∧
    savedAtBoot Commands.snapshot = some (true,some 5) := by
  constructor <;> decide +kernel
#print axioms snapshotMatters

-- Both writes target the whole array. No permission check inside a
-- terminal, and no old item or initial protected value at the time.
def target := contract_json% r#"{
  "type":"object","properties":{"source":{"type":"number"},
    "rows":{"type":"array","options":{"terminal":true}}}
}"#
def sourceKey := Address.key [.key "source"]
def rowsKey := Address.key [.key "rows"]

def send : Handler := fun _ v _ =>
  match v with
  | none => []
  | some n => [(rowsKey,some (.array (.ofItems [some (.number n)])))]

def writer : Host := {host with
  inject := fun d => if d = [.key "properties",.key "source"] then some send else none
  permits := fun _ k j => k == sourceKey && j == rowsKey}

def external := contract_json% r#"{
  "initial":{"rows":[]},"watch":["source","rows",["rows",0]],
  "steps":[{"set":["rows",[7]]}]
}"#
def calculated := contract_json% r#"{
  "initial":{"rows":[]},"watch":["source","rows",["rows",0]],
  "steps":[{"set":["source",7]}]
}"#

-- Inspect the original and the parent's extras before opening p.
def rawSplit (doc : Data) : Option (Option Nat × Option Nat) := do
  let a ← (compile host 5 doc).toOption
  let init ← cold.get "initial"
  let s ← (Engine.boot a 3 (Commands.snapshot a init) (some init.value)).join
  let p := [Step.key "p"]
  let num := (Engine.numeric Nat).take
  return (num (read? s.1.1.root (p ++ [.key "x"])).join,num ((s.2 p).read "x"))

theorem splitAtBoot :
    rawSplit direct = some (some 8,none) ∧ rawSplit linked = some (some 8,none) := by
  constructor <;> decide +kernel
#print axioms splitAtBoot

theorem payload (n : Nat) (root : String → Option Nat) :
    send [.key "source"] (some n) root =
      [(rowsKey,some (.array (.ofItems [some (.number n)])))] := rfl
#print axioms payload

def whole (script : Data) := run writer 5 3 target script Terminal.showArray

def populated := contract_json% r#"{
  "initial":{"rows":[2]},"watch":["source","rows",["rows",0]],
  "steps":[{"set":["source",7]}]
}"#

-- Observe the stored child, parent's extra and public item after
-- the checked engine has settled, without relying on table formatting.
def afterSend (script : Data) : Option (Option Nat × Option Nat × Option Nat) := do
  let a ← (compile writer 5 target).toOption
  let init ← script.get "initial"
  let t ← (Engine.boot a 3 id (some init.value)).join
  let c := (true,Object.empty.write "source" (some (Input.ofValue (.number 7))))
  -- Force the shared boot state once before the second uncached run.
  -- Memo.saveFor_eq and Memo.materialize_eq preserve the entire state.
  let u ← (Engine.edit a 3 (Memo.saveFor a (Memo.materialize a t)) c).join
  let p := [Step.key "rows"]
  let num := (Engine.numeric Nat).take
  return (num (read? u.1.1.root (p ++ [.index 0])).join, num (u.2.slot p 0),
    num (read? (Engine.field a u p) [.index 0]).join)

#guard afterSend calculated == some (none,some 7,some 7)
#guard afterSend populated == some (none,some 7,some 7)

def indexed := contract_json% r#"{
  "type":"object","properties":{"source":{"type":"number"},
    "rows":{"type":"array","items":{"type":"number"}}}
}"#
def item := run writer 5 3 indexed calculated Terminal.showArray

def reopen := contract_json% r#"{
  "initial":{"on":0,"x":7},"watch":["on","x"],
  "steps":[{"merge":{"on":1}},{"reset":true},{"overwrite":{"on":1}}]
}"#

def overlap := contract_json% r#"{
  "type":"object","properties":{"source":{"type":"number"},
    "twice":{"type":"number","controls":{"derived":"../source * 2"}}}
}"#

def twiceKey := Address.key [.key "twice"]
def plusOne : Host := {host with
  inject := fun d => if d = [.key "properties",.key "source"] then
    some (fun _ v _ => v.toList.map fun n => (twiceKey,some (.number (n+1))))
    else none
  permits := fun _ k j => k == sourceKey && j == twiceKey}

def competing := contract_json% r#"{
  "initial":{"source":2,"twice":9},"watch":["source","twice"],
  "steps":[{"set":["source",3]},{"delete":["source"]}]
}"#

def restored := run host 4 3 typed reopen
def priority (h : Host) := run h 3 3 overlap competing

-- Observations of this revision, including counterexamples. Revisit the
-- latter when changing the contract. They do not specify desired results.
#guard settled (dormant direct cold) == some [["0","off","off"],["1","object","8"]]
#guard (dormant linked cold).toOption == (dormant direct cold).toOption
#guard settled (dormant direct warm) ==
  some [["1","object","8"],["0","off","off"],["1","object","8"]]
#guard (dormant linked warm).toOption == (dormant direct warm).toOption
#guard settled (arrival loaded) == some [["0","off"],["1","9"]]
#guard settled (arrival pushed) == some [["0","off"],["0","off"],["1","9"]]
#guard settled (arrival replaced) == settled (arrival pushed)
#guard settled (objectGate later) == some [["0","off"],["0","off"],["1","5"]]
#guard settled (objectGate together) == some [["0","off"],["1","9"]]
#guard settled (first fromNumber) == some [["1","5","5"]]
#guard (first fromText).toOption == (first fromNumber).toOption
#guard settled (first again) == some [["1","5","5"],["0","off","0"],["1","5","5"]]
#guard settled (whole external) == some [["undefined","[]","off"],["undefined","[7]","off"]]
#guard settled (whole calculated) == some [["undefined","[]","off"],["7","[7]","off"]]
#guard settled (whole populated) == some [["undefined","[2]","off"],["7","[7]","off"]]
#guard settled item == some [["undefined","[]","off"],["7","[7]","7"]]
#guard settled restored == some [["0","off"],["1","7"],["0","off"],["1","5"]]
#guard settled (priority host) == some [["2","9"],["3","6"],["undefined","6"]]
#guard settled (priority plusOne) == some [["2","9"],["3","4"],["undefined","4"]]

-- Preserve every row. Empty cells on the shorter side are only padding.
def beside (left right : Result Table) : Result Table := do
  let a ← left
  let b ← right
  let cells := fun (label : String) (rows : Table) (i : Nat) =>
    let row := rows[i]?.getD (List.replicate (rows.headD []).length "")
    if i == 0 then row.map (label ++ ·) else row
  return (List.range (max a.length b.length)).map fun i => cells "A " a i ++ cells "B " b i

#eval IO.println (render (beside (dormant direct cold) (dormant linked cold)))
#eval IO.println (render (beside (dormant direct warm) (dormant linked warm)))
#eval IO.println (render (beside (arrival loaded) (arrival pushed)))
#eval IO.println (render (arrival replaced))
#eval IO.println (render (beside (objectGate later) (objectGate together)))
#eval IO.println (render (beside (first fromNumber) (first fromText)))
#eval IO.println (render (first again))
#eval IO.println (render (beside (whole external) (whole calculated)))
#eval IO.println (render (beside item (whole calculated)))
#eval IO.println (render (whole populated))
#eval IO.println (render restored)
#eval IO.println (render (beside (priority host) (priority plusOne)))

end Checks.Blueprint.Contract.Agreement
