import Checks.Blueprint.Contract.RowReading

namespace Checks.Blueprint.Contract.Transition.Regression
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Scenario
local instance : DecidableEq Step := Schema.eqStep

def one (k : String) : Gate := fun r _ =>
  (Engine.numeric Nat).take (read? r [.key k]).join == some 1
def put (p : Tree.Addr) (n : Nat) : String × Tree.Raw Nat := (Address.key p,some (.number n))

def host (close : Bool) : Host := { RowReading.host with
  active := fun _ e => match e with
    | "/g === 1" => some (one "g")
    | "/mode === 1" => some (one "mode")
    | _ => none
  inject := fun d => match d with
    | [.key "properties",.key "g"] => some fun _ v _ =>
        if v == some 1 then (if close then [put [.key "mode"] 1] else []) ++ [put [.key "step"] 1] else []
    | [.key "properties",.key "step"] => some fun _ v _ =>
        if v == some 1 then [put [.key "box",.key "a"] 999,(Address.key [.key "rows"],some (contract_json% r#"[{"x":999,"y":888},{"y":7}]"#).value)] else []
    | _ => none
  permits := fun _ _ _ => true }

def item : Tree.Raw Nat → String
  | some (.object o) => "{x=" ++ showValue (o.read "x") ++ ",y=" ++ showValue (o.read "y") ++ "}"
  | v => showValue v

def show' : Tree.Raw Nat → String
  | some (.array a) => "[" ++ String.intercalate "," (a.items.map item) ++ "]"
  | some (.object o) => "a=" ++ showValue (o.read "a")
  | v => showValue v

def doc := contract_json% r#"{"type":"object","properties":{
  "g":{"type":"number"},"mode":{"type":"number"},"step":{"type":"number"},
  "box":{"type":"object","properties":{"a":{"type":"number","controls":{"active":"/g === 1"}}}},
  "rows":{"type":"array","items":{"type":"object","properties":{"x":{"type":"number","controls":{"active":"/g === 1"}},"y":{"type":"number"}}}}},
  "allOf":[{"controls":{"active":"/mode === 1"},"properties":{"box":{"options":{"terminal":true}},"rows":{"options":{"terminal":true}}}}]}"#
def script := contract_json% r#"{"initial":{"g":0,"box":{"a":55},"rows":[{"x":77}]},
  "watch":["g","mode","step","box",["box","a"],"rows",["rows",0,"x"]],"steps":[{"merge":{"g":1}},{"set":["mode",0]}]}"#


-- Both children enter without their owners. Close the owners together,
-- inject, then reopen. A sibling write and the longer array still win.
def both (close : Bool) := run (host close) 24 6 doc script show'
#eval IO.println (render (both true))
#eval IO.println (render (both false))
#guard (settled (both true)).map (·.drop 1) == some [
  ["1","1","1","a=55","off","[{x=77,y=888},{x=undefined,y=7}]","off"],
  ["1","0","1","a=55","55","[{x=77,y=888},{x=undefined,y=7}]","77"]]
#guard (settled (both false)).bind (·.getLast?) == (settled (both true)).bind (·.getLast?)

def wake : Host := { RowReading.host with
  active := fun _ e => match e with
    | "/g === 1" => some (one "g")
    | "/on === 1" => some (one "on")
    | _ => none }

def field := contract_json% r#"{"type":"object","properties":{
  "x":{"type":"number"},"on":{"type":"number"},"g":{"type":"number"},
  "p":{"type":"object","controls":{"active":"/on === 1"},"properties":{
    "c":{"type":"number"},"f":{"type":"number","controls":{"active":"/g === 1"}}}}}}"#

def erase (cut : Bool) := run {wake with
  inject := fun d => match d with
    | [.key "properties",.key "x"] => some fun _ v _ =>
      if v == some 1 then
        let key := Address.key [.key "p"]
        (if cut then [(key,none)] else []) ++ [(key,some (contract_json% r#"{"c":1}"#).value)]
      else []
    | _ => none
  permits := fun _ _ _ => true } 40 8 field
  (contract_json% r#"{"initial":{"x":0,"on":1,"g":0,"p":{"c":3,"f":99}},
    "watch":[["p","c"],["p","f"]],"steps":[{"merge":{"x":1}},{"merge":{"g":1}}]}"#)

#eval IO.println (render (erase true))
#eval IO.println (render (erase false))
#guard (settled (erase true)).bind (·.getLast?) == some ["1","undefined"]
#guard (settled (erase false)).bind (·.getLast?) == some ["1","99"]

def first := run wake 40 8 field (contract_json% r#"{"initial":{"on":0,"g":0},
  "watch":[["p","c"],["p","f"]],"steps":[{"merge":{"on":1,"p":{"c":1,"f":2}}},{"merge":{"g":1}}]}"#)
#eval IO.println (render first)
#guard settled first == some [["off","off"],["1","off"],["1","2"]]

-- Reopening uses the terminal's current payload, regardless of the
-- command that exposes the same descendants. A default starts fresh.
def reopen (trigger : Data) (replace : Bool) :=
  let gate : Gate := fun r p => one "mode" r p &&
    (Engine.numeric Nat).take (read? r [.key "rows",.index 0]).join == some 1
  let h : Host := { wake with
    active := fun path e => if e == "/mode === 1 && /rows/0 === 1" then some gate else wake.active path e
    inject := fun d => match d with
      | [.key "properties",.key "x"] => some fun _ v _ =>
        if v == some 1 then [put [.key "p",.key "s"] 5]
        else if v == some 2 then [put [.key "mode"] 0] else []
      | _ => none
    permits := fun _ _ _ => true }
  let schema := contract_json% r#"{"type":"object","properties":{
    "x":{"type":"number"},"g":{"type":"number"},"mode":{"type":"number"},
    "rows":{"type":"array","items":{"type":"number"}},
    "p":{"type":"object","properties":{"s":{"type":"object","default":{},"properties":{
      "c":{"type":"number"},"f":{"type":"number","controls":{"active":"/g === 1"}}}}}}},
    "allOf":[{"controls":{"active":"/mode === 1 && /rows/0 === 1"},
      "properties":{"p":{"options":{"terminal":true}}}}]}"#
  let start := contract_json% r#"{"x":0,"g":0,"mode":0,"rows":[1],"p":{"s":{"c":2,"f":99}}}"#
  let steps := [contract_json% r#"{"merge":{"mode":1}}"#] ++
    (if replace then [contract_json% r#"{"merge":{"x":1}}"#] else []) ++
    [trigger,contract_json% r#"{"merge":{"g":1}}"#]
  run h 40 8 schema (.obj [("initial",start),("steps",.arr steps),
    ("watch",contract_json% r#"["mode",["rows",0],["p","s"],["p","s","f"]]"#)])

#eval show IO Unit from do
  for trigger in [contract_json% r#"{"merge":{"mode":0}}"#,contract_json% r#"{"merge":{"x":2}}"#,
      contract_json% r#"{"set":[["rows",0],0]}"#,contract_json% r#"{"pop":["rows"]}"#] do
    for replace in [true,false] do
      let result := reopen trigger replace
      IO.println (render result)
      let some rows := settled result | throw (IO.userError "reopening failed")
      unless (rows[1]?.bind (·.getLast?)) == some "off" &&
          (rows.getLast?.bind (·.drop 2 |>.head?)) == some "object" &&
          (rows.getLast?.bind (·.getLast?)) == some (if replace then "undefined" else "99") do
        throw (IO.userError "wrong owner after reopening")

-- A selected fragment can declare a key without a live child under
-- a scalar. Its old declaration alone cannot consume a new extra.
#eval show IO Unit from do
  let h : Host := { RowReading.host with
    active := fun _ e => if e == "/g !== 1" then some (fun r p => !one "g" r p) else none }
  let fragment := contract_json% r#"{"type":"object","properties":{
    "g":{"type":"number"},"p":{"type":["object","null","number"],"properties":{"c":{"type":"number"}},
    "allOf":[{"controls":{"active":"/g !== 1"},"properties":{"v":{"type":"number"}}}]}}}"#
  let direct := contract_json% r#"{"type":"object","properties":{
    "g":{"type":"number"},"p":{"type":["object","null","number"],"properties":{
      "c":{"type":"number"},"v":{"type":"number","controls":{"active":"/g !== 1"}}}}}}"#
  let fmt := fun v : Tree.Raw Nat => match v with
    | some (.object o) => "v=" ++ showValue (o.read "v")
    | _ => showValue v
  for op in ["merge","overwrite"] do
    for (schema,init,extra) in [(fragment,contract_json% r#"{"p":null}"#,true),
        (fragment,contract_json% r#"{"p":3}"#,true),(fragment,contract_json% r#"{}"#,false),
        (fragment,contract_json% r#"{"p":{}}"#,false),(direct,contract_json% r#"{"p":null}"#,false)] do
      let edit := Data.obj [(op,contract_json% r#"{"g":1,"p":{"c":1,"v":4}}"#)]
      let script := Data.obj [("initial",init),("watch",contract_json% r#"["g","p",["p","c"],["p","v"]]"#),
        ("steps",.arr [edit,contract_json% r#"{"set":["g",0]}"#])]
      let result := run h 40 8 schema script fmt
      IO.println (render result)
      let value := if extra then "undefined" else "4"
      unless (settled result).map (·.drop 1) == some [
          ["1",if extra then "v=4" else "v=undefined","1","off"],
          ["0","v=" ++ value,"1",value]] do
        throw (IO.userError "wrong owner on first object input")

end Checks.Blueprint.Contract.Transition.Regression
