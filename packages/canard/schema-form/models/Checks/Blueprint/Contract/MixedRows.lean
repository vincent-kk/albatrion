import Checks.Blueprint.Contract.RowReading
import Checks.Blueprint.Contract.Rows

namespace Checks.Blueprint.Contract.MixedRows

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)
open Scenario

-- Two array roots, the flag that opens the row field and a sibling
-- omission share the same atomic object command.
def doc := contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"keep":{"type":"number"},
  "rows":{"type":"array","items":{"type":"object","properties":{
    "q":{"type":"number","default":2},"n":{"type":"number","default":7,
      "controls":{"active":"/on === 1"}}}}},
  "p":{"type":"object","properties":{"numbers":{"type":"array","items":{"type":"number"}}}}}}"#
def init := contract_json% r#"{"on":0,"keep":8,"rows":[{"q":3,"old":1}],
  "p":{"numbers":[1,2]}}"#
def edit := contract_json% r#"{"on":1,"rows":[{"fresh":4}],
  "p":{"numbers":[9]},"opaque":[7]}"#

#eval show IO Unit from do
  let q : Addr := [.key "rows",.index 0]
  let watch : List Addr := [[.key "on"],[.key "keep"],q ++ [.key "q"],q ++ [.key "n"],
    [.key "p",.key "numbers"],[.key "p",.key "numbers",.index 0]]
  for cmd in ["merge","overwrite"] do
    let script := RowReading.script init watch [(cmd,edit)]
    let output := run RowReading.host 40 8 doc script
    IO.println (render output)
    let .ok rows := output | throw (IO.userError cmd)
    let keep := if cmd == "merge" then "8" else "undefined"
    unless rows.length == 4 && settled output == some [
      ["0","8","3","off","length=2","1"],["1",keep,"2","7","length=1","9"]] do
      throw (IO.userError cmd)
    let .ok c := compileInput (withKeys RowReading.host script) 40 doc | throw (IO.userError cmd)
    let a := c.program
    let .ok (t,_) := settle showValue a 8 watch "boot" (Commands.start a init) [] | throw (IO.userError cmd)
    let .ok (some u,_) := Commands.submit c t doc init cmd edit | throw (IO.userError cmd)
    let keys := [q ++ [.key "old"],q ++ [.key "fresh"],[.key "opaque",.index 0]]
    let extra := keys.map (RowReading.pick (Engine.root a u))
    IO.println (reprStr extra)
    unless extra == ["undefined","4","7"] do throw (IO.userError cmd)

-- The same input must restart calculations at a reused index.
#eval show IO Unit from do
  for cmd in ["merge","overwrite"] do
    let script := RowReading.script (contract_json% r#"{"rows":[{"q":3}]}"#)
      [[.key "rows",.index 0,.key "cost"]] [
        ("set",contract_json% r#"[["rows",0,"cost"],99]"#),
        (cmd,contract_json% r#"{"rows":[{"q":3}]}"#)]
    let output := run RowReading.host 40 8 Rows.doc script
    IO.println (render output)
    unless settled output == some [["30"],["99"],["30"]] do throw (IO.userError cmd)

-- An unreadable replacement does not reactivate a continuing parent.
#eval show IO Unit from do
  let schema := contract_json% r#"{"type":"object","properties":{"n":{"type":"number","default":5}}}"#
  for cmd in [contract_json% r#"{"set":["n",[]]}"#,contract_json% r#"{"merge":{"n":[]}}"#,
              contract_json% r#"{"overwrite":{"n":[]}}"#] do
    let script := Data.obj [("initial",contract_json% r#"{"n":7}"#),
      ("watch",.arr [.str "n"]),("steps",.arr [cmd])]
    let output := run RowReading.host 40 8 schema script
    IO.println (render output)
    unless settled output == some [["7"],["undefined"]] do throw (IO.userError "parent")

-- Writing an active array and hiding it in the same proposal differs
-- from writing a key while its field is already absent.
#eval show IO Unit from do
  let a := contract_json% r#"{"type":"object","properties":{"on":{"type":"number"}},"allOf":[{"controls":{"active":"./on === 1"},"properties":{"rows":{"type":"array","items":{"type":"number"}}}}]}"#
  let b := contract_json% r#"{"type":"object","properties":{"on":{"type":"number"},"rows":{"type":"array","controls":{"active":"../on === 1"},"items":{"type":"number"}}}}"#
  let c := contract_json% r#"{"type":"object","properties":{"on":{"type":"number"}},"allOf":[{"controls":{"active":"./on === 1"},"properties":{"rows":{"type":"array","items":{"type":"object","properties":{"n":{"type":"number"}}}}}}]}"#
  for doc in [a,b] do
    for s in [contract_json% r#"{"initial":{"on":1,"rows":[2]},"watch":["on","rows",["rows",0]],"steps":[{"merge":{"on":0,"rows":[3]}},{"set":["on",1]}]}"#,
              contract_json% r#"{"initial":{"on":1,"rows":[2]},"watch":["on","rows",["rows",0]],"steps":[{"set":["on",0]},{"merge":{"rows":[3]}},{"set":["on",1]}]}"#,
              contract_json% r#"{"initial":{"on":1,"rows":[2]},"watch":["on","rows",["rows",0]],"steps":[{"set":["on",0]},{"merge":{"on":1,"rows":[3]}}]}"#] do
      let output := run Services.host 40 8 doc s
      IO.println (render output)
      let some rows := settled output | throw (IO.userError "freeze")
      let expected := if rows.length == 4 then "2" else "3"
      unless rows.getLast? == some ["1","length=1",expected] do throw (IO.userError "freeze")
  let nested := run Services.host 40 8 c (contract_json% r#"{"initial":{"on":1,"rows":[{"n":2}]},"watch":["on","rows",["rows",0,"n"]],"steps":[{"merge":{"on":0,"rows":[{"n":3}]}},{"set":["on",1]}]}"#)
  IO.println (render nested)
  unless (settled nested).bind List.getLast? == some ["1","length=1","3"] do
    throw (IO.userError "frozen object")

#eval show IO Unit from do
  let host : Host := { RowReading.host with active := fun _ _ => some (fun r _ =>
    (Engine.numeric Nat).take (read? r [.key "on"]).join == some 1 ||
    match (read? r [.key "rows"]).join with
    | some (.array a) => a.length == 0
    | _ => false) }
  let doc := contract_json% r#"{"type":"object","properties":{"on":{"type":"number"}},"allOf":[{"controls":{"active":"./on === 1 || ./rows?.length === 0"},"properties":{"rows":{"type":"array","options":{"omitEmpty":false},"items":{"type":"number"}}}}]}"#
  for cmd in [contract_json% r#"{"set":["rows",[3]]}"#,contract_json% r#"{"push":["rows",3]}"#,contract_json% r#"{"merge":{"rows":[3]}}"#] do
    let script := Data.obj [("initial",contract_json% r#"{"on":0,"rows":[]}"#),("watch",contract_json% r#"["on","rows",["rows",0]]"#),("steps",.arr [cmd,contract_json% r#"{"set":["on",1]}"#])]
    let output := run host 40 8 doc script
    IO.println (render output)
    unless (settled output).bind List.getLast? == some ["1","length=1","3"] do
      throw (IO.userError "self hiding")

end Checks.Blueprint.Contract.MixedRows
