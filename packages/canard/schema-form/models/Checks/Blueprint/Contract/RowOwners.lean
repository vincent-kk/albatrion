import Checks.Blueprint.Contract.RowReading
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Checks.Blueprint.Contract Checks.Blueprint.Contract.Scenario
open Wave.StepWave.Tree (Addr)

namespace Checks.Blueprint.Contract.RowOwners

def inspectRun (doc : Data) (label : String) (input : Data) (p : Addr)
    (commands : List (String × Data)) : IO Table := do
  let watch := [p,p ++ [.key "a"]]
  let script := RowReading.script input watch commands
  IO.println (label ++ "\n" ++ render (run RowReading.host 40 8 doc script))
  let .ok c := compileInput (withKeys RowReading.host script) 40 doc | throw (IO.userError label)
  let a := c.program
  let .ok (t,_) := settle showValue a 8 watch "boot" (Commands.start a input) [] | throw (IO.userError label)
  let inspect := fun (t : State) =>
    let raw := (read? t.1.1.root p).join
    let pub := (read? (Engine.root a t) p).join
    [showValue raw,showValue ((t.2 p).read "extra"),showValue pub,
      showValue ((Value.fields pub).read "a"),showValue ((Value.fields pub).read "extra")]
  let mut rows := [["stage","owner raw","owned extra","public owner","public a","public extra"],
    ["---","---","---","---","---","---"],"boot" :: inspect t]
  let mut current := t
  for (cmd,arg) in commands do
    let .ok (some start,past) := Commands.submit c current doc input cmd arg | throw (IO.userError label)
    let .ok (u,_) := settle showValue a 8 watch cmd (some start) past | throw (IO.userError label)
    rows := rows ++ [(cmd ++ " 0") :: inspect start, (cmd ++ " settled") :: inspect u]
    current := u
  IO.println (render (.ok rows))
  return rows

#eval show IO Unit from do
  let doc := contract_json% r#"{"type":"object","properties":{
    "o":{"type":"object","properties":{"a":{"type":"number"}}},
    "rows":{"type":"array","items":{"type":"object","properties":{"a":{"type":"number"}}}}}}"#
  let initObject := contract_json% r#"{"o":{"a":1,"extra":2}}"#
  let initRows := contract_json% r#"{"rows":[{"a":1,"extra":2}]}"#
  let row : Addr := [.key "rows",.index 0]
  let o : Addr := [.key "o"]
  let write := ("set",contract_json% r#"[["rows",0,"a"],5]"#)
  let clearRow := ("delete",contract_json% r#"[["rows",0]]"#)
  let tests : List (String × Data × Addr × List (String × Data)) := [
    ("delete-object",initObject,o,[("delete",.arr [.str "o"]),("set",contract_json% r#"[["o","a"],5]"#)]),
    ("delete-row",initRows,row,[clearRow,write]),
    ("number-row",initRows,row,[("set",contract_json% r#"[["rows",0],7]"#),write]),
    ("edit-child",initRows,row,[write]),
    ("delete-child",initRows,row,[("delete",contract_json% r#"[["rows",0,"a"]]"#),write]),
    ("remove-push",initRows,row,[("remove",contract_json% r#"["rows",0]"#),("push",contract_json% r#"["rows",{}]"#),write]),
    ("insert-remove",initRows,row,[("insert",contract_json% r#"["rows",0,{}]"#),("remove",contract_json% r#"["rows",0]"#),write])]
  for (label,input,p,commands) in tests do
    let rows ← inspectRun doc label input p commands
    let expected := if ["delete-row","number-row","delete-object","remove-push"].contains label
      then "undefined" else "2"
    unless (rows.getLast?.getD []).drop 4 == ["5",expected] do throw (IO.userError label)
    if ["delete-row","number-row"].contains label && (rows[3]?.bind (·[2]?)) != some "undefined" then
      throw (IO.userError label)

-- A scalar edit can also change the active fragment. The entering field
-- receives its default, without disturbing other owners.
#eval show IO Unit from do
  let doc := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
    "items":{"type":"object","properties":{"mode":{"type":"number"}},
      "allOf":[{"controls":{"active":"./mode === 1"},
        "properties":{"v":{"type":"number","default":5}}}]}}}}"#
  let input := contract_json% r#"{"rows":[{"mode":0,"extra":2},{"mode":0,"extra":9}]}"#
  let p : Addr := [.key "rows",.index 0]
  let watch := [p ++ [.key "mode"],p ++ [.key "v"]]
  let script := RowReading.script input watch [
    ("set",contract_json% r#"[["rows",0,"mode"],1]"#),
    ("delete",contract_json% r#"[["rows",0]]"#)]
  let output := run RowReading.host 40 8 doc script
  IO.println (render output)
  let .ok rows := output | throw (IO.userError "entry")
  unless (rows.drop 2).map (fun r => (r.drop 2).take 2) ==
    [["0","off"],["1","5"],["undefined","off"]] do throw (IO.userError "indexed entry")

-- Changing the container kind also ends the old owner's lifetime.
#eval show IO Unit from do
  let doc := contract_json% r#"{"type":"object","properties":{
    "o":{"type":["object","array"],"items":{"type":"number"},"properties":{"a":{"type":"number"}}},
    "rows":{"type":"array","items":{"type":["array","object"],"items":{"type":"number"},"properties":{"a":{"type":"number"}}}}}}"#
  let initObject := contract_json% r#"{"o":{"a":1,"extra":2}}"#
  let initRows := contract_json% r#"{"rows":[{"a":1,"extra":2}]}"#
  let row : Addr := [.key "rows",.index 0]
  let o : Addr := [.key "o"]
  let tests : List (String × Data × Addr × List (String × Data)) := [
    ("array-row",initRows,row,[("set",contract_json% r#"[["rows",0],[1]]"#)]),
    ("array-object",initObject,o,[("set",contract_json% r#"["o",[1]]"#),("merge",contract_json% r#"{"o":{"a":5}}"#)])]
  for (label,input,p,commands) in tests do
    let rows ← inspectRun doc label input p commands
    for stage in rows.drop 3 do
      unless stage[2]? == some "undefined" && stage[5]? == some "undefined" do
        throw (IO.userError label)

end Checks.Blueprint.Contract.RowOwners
