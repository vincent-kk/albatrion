import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

namespace Checks.Blueprint.Contract.LateEntry
open Wave.Algebra.Value.Path Wave.StepWave
open Scenario Services

def bindings : Host := { host with
  active := fun p s => if s == "/on === 1" then
    some (fun r _ => (Engine.numeric Nat).take (read? r [.key "on"]).join == some 1)
    else if s == "/rows.length === 1" then
      some (fun r _ => (positions (read? r [.key "rows"]).join).length == 1)
    else host.active p s
  derived := fun p s => if s == "../x" then some (unary "x" id) else host.derived p s }

def direct := contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"o":{"type":"object","properties":{
    "y":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}"#
def initialDefault := contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number","default":1},"o":{"type":"object","properties":{
    "y":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}"#
def calculated := contract_json% r#"{"type":"object","properties":{
  "x":{"type":"number"},"on":{"type":"number","controls":{"derived":"../x"}},
  "o":{"type":"object","properties":{
    "y":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}"#

def check := run bindings 12 6
def cases := [
  ("initial",check direct (contract_json% r#"{"initial":{"on":1},
    "watch":["on","o",["o","y"]],"steps":[]}"#)),
  ("default",check initialDefault (contract_json% r#"{"initial":{},
    "watch":["on","o",["o","y"]],"steps":[]}"#)),
  ("present",check direct (contract_json% r#"{"initial":{"on":0,"o":{}},
    "watch":["on","o",["o","y"]],"steps":[{"set":["on",1]}]}"#)),
  ("absent",check direct (contract_json% r#"{"initial":{"on":0},
    "watch":["on","o",["o","y"]],"steps":[{"set":["on",1]}]}"#)),
  ("merge",check direct (contract_json% r#"{"initial":{"on":0},
    "watch":["on","o",["o","y"]],"steps":[{"merge":{"on":1}}]}"#)),
  ("overwrite",check direct (contract_json% r#"{"initial":{"on":0},
    "watch":["on","o",["o","y"]],"steps":[{"overwrite":{"on":1}}]}"#)),
  ("derived",check calculated (contract_json% r#"{"initial":{"x":0},
    "watch":["on","o",["o","y"]],"steps":[{"set":["x",1]}]}"#))]

def rows := contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"rows":{"type":"array","items":{"type":"object","properties":{
    "y":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}}"#
def derivedRows := contract_json% r#"{"type":"object","properties":{
  "x":{"type":"number"},"on":{"type":"number","controls":{"derived":"../x"}},
  "rows":{"type":"array","items":{"type":"object","properties":{
    "y":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}}"#
def directRow := check rows (contract_json% r#"{"initial":{"on":0,"rows":[{}]},
  "watch":["on","rows",["rows",0],["rows",0,"y"]],
  "steps":[{"delete":[["rows",0]]},{"set":["on",1]}]}"#)
def computedRow := check derivedRows (contract_json% r#"{"initial":{"x":0,"rows":[{}]},
  "watch":["on","rows",["rows",0],["rows",0,"y"]],
  "steps":[{"delete":[["rows",0]]},{"set":["x",1]}]}"#)

def reenter := check direct (contract_json% r#"{"initial":{"on":1},
  "watch":["on","o",["o","y"]],
  "steps":[{"delete":["o"]},{"set":["on",0]},{"set":["on",1]}]}"#)
def removed := check rows (contract_json% r#"{"initial":{"on":0,"rows":[{}]},
  "watch":["on","rows",["rows",0],["rows",0,"y"]],
  "steps":[{"remove":["rows",0]},{"set":["on",1]}]}"#)
def noDefault := check (contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"o":{"type":"object","properties":{
    "y":{"type":"number","controls":{"active":"/on === 1"}}}}}}"#)
  (contract_json% r#"{"initial":{"on":0},"watch":["on","o",["o","y"]],
    "steps":[{"set":["on",1]}]}"#)
def deep := check (contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"o":{"type":"object","properties":{
    "p":{"type":"object","properties":{
      "x":{"type":"number","default":7},
      "y":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}}}"#)
  (contract_json% r#"{"initial":{"on":0},
    "watch":["on","o",["o","p"],["o","p","x"],["o","p","y"]],
    "steps":[{"delete":["o"]},{"set":["on",1]}]}"#)
def repeated := check (contract_json% r#"{"type":"object","properties":{
  "p":{"type":["number","object"],"properties":{"x":{"type":"number","default":5}}}}}"#)
  (contract_json% r#"{"initial":{"p":7},"watch":["p",["p","x"]],
    "steps":[{"delete":["p"]},{"delete":["p"]}]}"#)

def outside := check (contract_json% r#"{"type":"object","properties":{
  "rows":{"type":"array","items":{"type":"string"}},
  "o":{"type":"object","properties":{
    "y":{"type":"number","default":5,"controls":{"active":"/rows.length === 1"}}}}}}"#)
  (contract_json% r#"{"initial":{"rows":[]},"watch":["rows","o",["o","y"]],
    "steps":[{"push":["rows","b"]}]}"#)

#eval show IO Unit from do
  for (name,table) in cases ++ [("direct row",directRow),("derived row",computedRow),
      ("reentry",reenter),("remove",removed),("no default",noDefault),
      ("deep",deep),("union",repeated),("outside",outside)] do
    IO.println (name ++ "\n" ++ render table)

-- Record the first fixed wave as well as the values. A later repair
-- would expose a different input to expressions at wave zero.
#guard cases.map (fun (_,r) => r.toOption.bind List.getLast?) ==
  ["boot","boot","set 1","set 1","merge 1","overwrite 1","set 1"].zipWith
    (fun label wave => some [label,wave,"1","object","5","-","-","true"])
    ["0","1","0","0","0","0","1"]
#guard settled directRow == some [
  ["0","length=1","object","off"],["0","length=1","undefined","off"],
  ["1","length=1","object","5"]]
#guard settled computedRow == settled directRow
#guard settled reenter == some [
  ["1","object","5"],["1","undefined","undefined"],["0","undefined","off"],["1","object","5"]]
#guard settled removed == some [
  ["0","length=1","object","off"],["0","length=0","off","off"],["1","length=0","off","off"]]
#guard settled noDefault == some [["0","undefined","off"],["1","undefined","undefined"]]
#guard settled deep == some [
  ["0","object","object","7","off"],["0","undefined","undefined","undefined","off"],
  ["1","object","object","undefined","5"]]
#guard settled repeated == some [["7","off"],["object","5"],["undefined","undefined"]]
#guard settled outside == some [["length=0","undefined","off"],["length=1","object","5"]]

-- Check the root used by expressions before the first calculation.
def published := do
  let input := contract_json% r#"{"on":0,"rows":[{}]}"#
  let compiled ← (compileInput (withKeys bindings input) 12 rows).toOption
  let a := compiled.program
  let (t,_) ← (settle showValue a 6 [] "boot" (Commands.start a input) []).toOption
  let (s,past) ← (Commands.submit compiled t rows input "delete" (contract_json% r#"[["rows",0]]"#)).toOption
  let (u,_) ← (settle showValue a 6 [] "delete" s past).toOption
  let (some v,_) ← (Commands.submit compiled u rows input "set" (contract_json% r#"["on",1]"#)).toOption
    | none
  let atRows := fun state => (read? (Engine.root a state) [.key "rows"]).join
  return (showValue (atRows u),showValue (read? (atRows u) [.index 0]).join,
    showValue (atRows v),showValue (read? (atRows v) [.index 0,.key "y"]).join)

#guard published == some ("length=1","undefined","length=1","5")

end Checks.Blueprint.Contract.LateEntry
