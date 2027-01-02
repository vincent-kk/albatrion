import Checks.Blueprint.Contract.RowReading

namespace Checks.Blueprint.Contract.TerminalTransfer
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave
open Scenario

-- Observe the payload through the owner as well as through each child.
def display : Tree.Raw Nat → String
  | some (.object o) => "a=" ++ showValue (o.read "a")
  | some (.array a) => "[" ++ String.intercalate "," (a.items.map showValue) ++ "]"
  | other => showValue other

def doc := contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},
  "box":{"type":"object","options":{"omitEmpty":false},"properties":{"a":{"type":"number"}}},
  "rows":{"type":"array","items":{"type":"number"}}},
  "allOf":[{"controls":{"active":"/on === 1"},"properties":{
    "box":{"options":{"terminal":true}},"rows":{"options":{"terminal":true}}}}]}"#

def check (d script : Data) := run RowReading.host 40 8 d script display

def roundTrip := check doc (contract_json% r#"{
  "initial":{"on":0,"box":{"a":"123"},"rows":["123"]},
  "watch":["on","box",["box","a"],"rows",["rows",0]],
  "steps":[{"set":["on",1]},{"set":["on",0]},{"set":["on",1]},
           {"merge":{"box":{"a":9},"rows":[9]}},{"set":["on",0]}]}"#)
#eval IO.println (render roundTrip)
#guard settled roundTrip == some [
  ["0","a=123","123","[123]","123"],["1","a=\"123\"","off","[\"123\"]","off"],
  ["0","a=123","123","[123]","123"],["1","a=\"123\"","off","[\"123\"]","off"],
  ["1","a=9","off","[9]","off"],["0","a=9","9","[9]","9"]]

def opened := check doc (contract_json% r#"{
  "initial":{"on":1,"box":{"a":7},"rows":[7]},
  "watch":["box",["box","a"],"rows",["rows",0]],
  "steps":[{"set":["on",0]},{"set":["on",1]},
           {"overwrite":{"on":1,"box":{},"rows":[]}},{"set":["on",0]}]}"#)
#eval IO.println (render opened)
#guard settled opened == some [
  ["a=7","off","[7]","off"],["a=7","7","[7]","7"],["a=7","off","[7]","off"],
  ["a=undefined","off","[]","off"],["a=undefined","undefined","[]","off"]]

-- A calculated switch takes place after the atomic edit.
def calculated := check (contract_json% r#"{"type":"object","properties":{
  "x":{"type":"number"},"on":{"type":"number","controls":{"derived":"../x"}},
  "box":{"type":"object","properties":{"a":{"type":"number","default":5}}}},
  "allOf":[{"controls":{"active":"/on === 1"},"properties":{
    "box":{"options":{"terminal":true}}}}]}"#)
  (contract_json% r#"{"initial":{"x":0,"box":{"a":"123"}},
    "watch":["on","box",["box","a"]],"steps":[{"set":["x",1]},{"set":["x",0]}]}"#)
#eval IO.println (render calculated)
#guard settled calculated == some [
  ["0","a=123","123"],["1","a=\"123\"","off"],["0","a=123","123"]]

-- Edits of the terminal itself keep slot positions and use raw input.
def byLength := check (contract_json% r#"{"type":"object","properties":{
    "rows":{"type":"array","items":{"type":"number"}}},
    "allOf":[{"controls":{"active":"/rows.length === 1"},
       "properties":{"rows":{"options":{"terminal":true}}}}]}"#)
  (contract_json% r#"{"initial":{"rows":["7","8"]},"watch":["rows",["rows",0],["rows",1]],
    "steps":[{"remove":["rows",0]},{"insert":["rows",0,"9"]}]}"#)
#eval IO.println (render byLength)
#guard settled byLength == some [
  ["[7,8]","7","8"],["[\"8\"]","off","off"],["[9,8]","9","8"]]

-- Frozen data is neither copied into the terminal nor discarded.
def gates : Host := { RowReading.host with
  active := fun p e => if e == "/keep === 1" then
      some (fun r _ => (Engine.numeric Nat).take (read? r [.key "keep"]).join == some 1)
    else RowReading.host.active p e }

def dormant := run gates 40 8 (contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"keep":{"type":"number"},
  "box":{"type":"object","options":{"omitEmpty":false},"properties":{
    "a":{"type":"number","controls":{"active":"/keep === 1"}}}}},
  "allOf":[{"controls":{"active":"/on === 1"},"properties":{
    "box":{"options":{"terminal":true}}}}]}"#)
  (contract_json% r#"{"initial":{"on":0,"keep":1,"box":{"a":8}},
   "watch":["box",["box","a"]],
   "steps":[{"set":["keep",0]},{"set":["on",1]},{"set":["on",0]},{"set":["keep",1]}]}"#) display
#eval IO.println (render dormant)
#guard settled dormant == some [["a=8","8"],["a=undefined","off"],
  ["a=undefined","off"],["a=undefined","off"],["a=8","8"]]

open Wave.StepWave.Form

-- The injection runs. The original still has entry priority on that wave.
def give : Host := {RowReading.host with
  inject := fun d => match d with
    | [.key "properties",.key "on"] => some fun _ x _ =>
        if x == some 0 then [(Address.key [.key "box",.key "a"],some (.number 9))] else []
    | _ => none
  permits := fun _ k j => k == Address.key [.key "on"] && j == Address.key [.key "box",.key "a"] }

def guarded := run give 40 8 doc (contract_json% r#"{
  "initial":{"on":1,"box":{"a":7}},
  "watch":["on","box",["box","a"]],"steps":[{"set":["on",0]}]}"#) display
#eval IO.println (render guarded)
#guard settled guarded == some [["1","a=7","off"],["0","a=7","7"]]
#guard (guarded.toOption.getD []).any fun row => row.contains "#/box/a=9"

-- Move both components to the parent before the second injection.
def closing := run {RowReading.host with
  inject := fun d => if Address.key d == Address.key [.key "properties",.key "on"] then
    some fun _ x _ =>
      let put := fun p n => (Address.key p, some (Value.number n))
      if x.isNone then [put [.key "on"] 1]
      else [put [.key "box",.key "a"] 999,put [.key "rows",.index 0] 999]
    else none
  permits := fun _ _ _ => true } 40 8 doc
  (contract_json% r#"{"initial":{"box":{"a":77},"rows":[77]},
    "watch":["on","box",["box","a"],"rows",["rows",0]],"steps":[]}"#) display
#eval IO.println (render closing)
#guard settled closing == some [["1","a=77","off","[77]","off"]]
#guard (closing.toOption.getD []).any fun r => r.contains "#/box/a=999, #/rows/0=999"

-- A partial preview cannot erase the input of a later descendant.
def reopening := run {give with
  inject := fun d => if Address.key d == Address.key [.key "properties",.key "t"] then
    some fun _ v _ => if v == some 1 then
      [(Address.key [.key "on"],some (.number 0)),(Address.key [.key "p",.key "s"],some .null)]
      else []
    else none
  permits := fun _ _ _ => true } 40 8
  (contract_json% r#"{"type":"object","properties":{
    "on":{"type":"number"},"t":{"type":"number"},
    "p":{"type":"object","properties":{"s":{"type":["object","null"],
      "properties":{"a":{"type":"number"}}}}}},
    "allOf":[{"controls":{"active":"/on === 1"},"properties":{"p":{"options":{"terminal":true}}}}]}"#)
  (contract_json% r#"{"initial":{"on":1,"t":0,"p":{"s":{"a":10,"extra":77}}},
    "watch":["on",["p","s"],["p","s","a"]],"steps":[{"set":["t",1]}]}"#) display
#eval IO.println (render reopening)
#guard settled reopening == some [["1","off","off"],["0","a=10","10"]]

-- A representation change alone has no authority to create a missing path.
def occupied := check (contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"p":{"type":["number","object"],
    "properties":{"s":{"type":"object","properties":{"x":{"type":"number","default":5}}}},
    "allOf":[{"controls":{"active":"/on === 1"},"type":"object",
      "properties":{"s":{"options":{"terminal":true}}}}]}}}"#)
  (contract_json% r#"{"initial":{"on":1,"p":7},"watch":["p"],
    "steps":[{"merge":{"on":0}},{"merge":{"on":1}},{"merge":{"on":0,"p":8}}]}"#)
#eval IO.println (render occupied)
#guard settled occupied == some [["undefined"],["7"],["undefined"],["8"]]

end Checks.Blueprint.Contract.TerminalTransfer
