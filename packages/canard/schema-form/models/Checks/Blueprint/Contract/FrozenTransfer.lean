import Checks.Blueprint.Contract.Services
import Checks.Blueprint.Contract.Scenario

namespace Checks.Blueprint.Contract.FrozenTransfer
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Scenario
local instance : DecidableEq Step := Schema.eqStep

def gates : Host := {Services.host with
  active := fun _ e => match e with
    | "./mode === 1" => some fun r _ => (Engine.numeric Nat).take (read? r [.key "mode"]).join == some 1
    | "/showF === 1" => some fun r _ => (Engine.numeric Nat).take (read? r [.key "showF"]).join == some 1
    | _ => none }

def doc := contract_json% r#"{
  "type":"object",
  "properties":{
    "mode":{"type":"number"},
    "showF":{"type":"number"},
    "p":{"type":"object","properties":{
      "a":{"type":"number"},
      "f":{"type":"number","controls":{"active":"/showF === 1"}}
    }}
  },
  "allOf":[{"controls":{"active":"./mode === 1"},
            "properties":{"p":{"options":{"terminal":true}}}}]
}"#

def fmt (r : Tree.Raw Nat) : String :=
  match r with
  | some (.object o) => "{" ++ String.intercalate "," (["a","f"].filterMap
      fun k => (o.read k).map fun v => k ++ "=" ++ showValue (some v)) ++ "}"
  | _ => showValue r
def sameName := run gates 40 8 doc (contract_json% r#"{
  "initial":{"mode":0,"showF":0,"p":{"a":1,"f":99}},
  "watch":["mode","showF","p",["p","f"]],
  "steps":[{"merge":{"mode":1}},{"merge":{"p":{"f":5}}},{"merge":{"mode":0}},{"merge":{"showF":1}}]
}"#) fmt
#eval IO.println (render sameName)
#guard settled sameName == some [
  ["0","0","{a=1}","off"],["1","0","{a=1}","off"],
  ["1","0","{a=1,f=5}","off"],["0","0","{a=1,f=5}","off"],
  ["0","1","{a=1,f=99}","99"]]

-- Closing a branch must preserve inactive originals even with no output policy.
def unfiltered : Option (List String) := do
  let model ← (compile gates 12 doc).toOption
  let a := {model with output := none}
  let init := contract_json% r#"{"mode":0,"showF":0,"p":{"a":1,"f":99}}"#
  let save := Memo.saveWith ["mode","showF","p","a","f"]
  let t ← (Engine.attempt a ((Commands.start a init).map save) [] 4).join
  let u ← (Engine.edit a 4 (save t) (true,Object.empty.write "mode" (some (.number 1)))).join
  let cmd := (Object.empty.write "mode" (some (.number 0))).write "showF" (some (.number 1))
  let v ← (Engine.edit a 4 (save u) (true,cmd)).join
  let f := [Step.key "p",.key "f"]
  return [showValue (read? u.1.1.root f).join,showValue (Engine.field a v f)]

#guard unfiltered == some ["99","99"]

-- A terminal key without an independent original supplies the dormant
-- declaration and its nested extra data together.
def nested := run gates 40 8 (contract_json% r#"{
  "type":"object","properties":{"mode":{"type":"number"},"showF":{"type":"number"},
  "p":{"type":"object","properties":{"f":{"type":"object","controls":{"active":"/showF === 1"},
  "properties":{"a":{"type":"number"}}}}}},
  "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"p":{"options":{"terminal":true}}}}]}"#)
  (contract_json% r#"{"initial":{"mode":1,"showF":0,"p":{"f":{"a":1,"extra":2}}},
   "watch":[["p","f"]],"steps":[{"merge":{"mode":0}},{"merge":{"showF":1}}]}"#)
  (fun v => showValue (read? v [.key "extra"]).join)
#eval IO.println (render nested)
#guard settled nested == some [["off"],["off"],["2"]]

-- A component with no declaration stays an extra. Replacing its owner
-- removes it, even if a later fragment introduces the same spelling.
def gone := run gates 40 8 (contract_json% r#"{
  "type":"object","properties":{"mode":{"type":"number"},"showF":{"type":"number"},
  "p":{"type":"object","properties":{"a":{"type":"number"}}}},
  "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"p":{"options":{"terminal":true}}}},
    {"controls":{"active":"/showF === 1"},"properties":{"p":{"properties":{"f":{"type":"number"}}}}}]}"#)
  (contract_json% r#"{"initial":{"mode":1,"showF":0,"p":{"a":1}},
    "watch":["p",["p","f"]],"steps":[{"merge":{"mode":0,"p":{"f":7}}},
    {"overwrite":{"mode":0,"showF":0,"p":{"a":1}}},{"merge":{"showF":1}}]}"#) fmt
#eval IO.println (render gone)
#guard settled gone == some [["{a=1}","off"],["{a=1,f=7}","off"],
  ["{a=1}","off"],["{a=1}","undefined"]]

-- The first callback opens p. The next callback writes one wave later.
-- The earlier proposal has no entry priority over the later one.
def opening (nestedWrite : Bool) : Host := {gates with
  inject := fun ptr =>
    if ptr == ([Step.key "properties",.key "trig"] : Tree.Addr) then
      some fun _ v _ => if v == some 1 then
        let switch := [(Address.key [.key "mode"],some (Value.number 0)),
                       (Address.key [.key "k"],some (.number 1))]
        if nestedWrite then switch else
          (Address.key [.key "p"],some (.object (Object.empty.write "a" (some (.number 10))))) :: switch
      else []
    else if ptr == ([Step.key "properties",.key "k"] : Tree.Addr) then
      some fun _ v _ => if v == some 1 then
        if nestedWrite then [(Address.key [.key "p",.key "sub"],
          some (.object (Object.empty.write "extra" (some (.number 999)))))]
        else [(Address.key [.key "p",.key "a"],some (.number 20))]
      else []
    else none
  permits := fun _ _ _ => true }

def proposed := run (opening false) 40 8 (contract_json% r#"{
  "type":"object","properties":{"mode":{"type":"number"},"trig":{"type":"number"},
  "k":{"type":"number"},"p":{"type":"object","properties":{"a":{"type":"number"}}}},
  "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"p":{"options":{"terminal":true}}}}]}"#)
  (contract_json% r#"{"initial":{"mode":1,"trig":0,"k":0,"p":{}},
    "watch":[["p","a"]],"steps":[{"merge":{"trig":1}}]}"#)
def granted := run (opening false) 40 8 (contract_json% r#"{
  "type":"object","properties":{"mode":{"type":"number"},"trig":{"type":"number"},
  "k":{"type":"number"},"p":{"type":"object","properties":{"a":{"type":"number","default":5}}}},
  "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"p":{"options":{"terminal":true}}}}]}"#)
  (contract_json% r#"{"initial":{"mode":1,"trig":0,"k":0},
    "watch":[["p","a"]],"steps":[{"merge":{"trig":1}}]}"#)
def interior := run (opening true) 40 8 (contract_json% r#"{
  "type":"object","properties":{"mode":{"type":"number"},"trig":{"type":"number"},
  "k":{"type":"number"},"p":{"type":"object","properties":{
    "sub":{"type":"object","options":{"terminal":true}}}}},
  "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"p":{"options":{"terminal":true}}}}]}"#)
  (contract_json% r#"{"initial":{"mode":1,"trig":0,"k":0,"p":{"sub":{"extra":77}}},
    "watch":[["p","sub"]],"steps":[{"merge":{"trig":1}}]}"#)
  (fun v => showValue (read? v [.key "extra"]).join)
#eval IO.println (render proposed)
#eval IO.println (render granted)
#eval IO.println (render interior)
#guard settled proposed == some [["off"],["20"]]
#guard settled granted == some [["off"],["5"]]
#guard settled interior == some [["off"],["77"]]

end Checks.Blueprint.Contract.FrozenTransfer
