import Checks.Blueprint.Contract.RowReading
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Checks.Blueprint.Contract Checks.Blueprint.Contract.Scenario
open Wave.StepWave.Tree (Addr)

namespace Checks.Blueprint.Contract.NestedRows

#eval show IO Unit from do
  let doc := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array","items":{
    "type":"object","properties":{"name":{"type":"string"},"inner":{"type":"array","items":{
      "type":"object","properties":{"mode":{"type":"number"}},
      "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]
    }}}}}}}"#
  let one := contract_json% r#"{"inner":[{"mode":1,"v":3}]}"#
  let two := contract_json% r#"{"inner":[{"mode":1,"v":3},{"mode":1,"v":4}]}"#
  let empty := contract_json% r#"{"inner":[]}"#
  let old := contract_json% r#"{"inner":[{"mode":0}]}"#
  let inner := [Step.key "rows",.index 0,.key "inner"]
  let watch := [inner,inner ++ [.index 0,.key "mode"],inner ++ [.index 0,.key "v"],
    inner ++ [.index 1,.key "mode"],inner ++ [.index 1,.key "v"],
    [.key "rows",.index 1,.key "inner",.index 0,.key "v"]]
  let tests : List (String × List Data × List (String × Data)) := [
    ("open",[one],[]),
    ("merge",[empty],[("merge",.obj [("rows",.arr [one])])]),
    ("overwrite",[empty],[("overwrite",.obj [("rows",.arr [one])])]),
    ("merge-two",[old],[("merge",.obj [("rows",.arr [two])])]),
    ("overwrite-two",[old],[("overwrite",.obj [("rows",.arr [two])])]),
    ("push-empty",[],[("push",.arr [.str "rows",one])]),
    ("push-tail",[empty],[("push",.arr [.str "rows",one])]),
    ("insert-front",[empty],[("insert",.arr [.str "rows",.num 0,one])]),
    ("set-outer",[empty],[("set",.arr [.str "rows",.arr [one]])]),
    ("set-outer-two",[old],[("set",.arr [.str "rows",.arr [two]])]),
    ("set-inner",[empty],[("set",contract_json% r#"[["rows",0,"inner"],[{"mode":1,"v":3}]]"#)]),
    ("set-inner-two",[old],[("set",contract_json% r#"[["rows",0,"inner"],[{"mode":1,"v":3},{"mode":1,"v":4}]]"#)]),
    ("set-outer-no-inner",[contract_json% "{}"],[("set",.arr [.str "rows",.arr [one]])])]
  for (label,rows,commands) in tests do
    let input := Data.obj [("rows",.arr rows)]
    let script := RowReading.script input watch commands
    let report := run RowReading.host 40 8 doc script
    IO.println (label ++ "\n" ++ render report)
    let some last := report.toOption.bind List.getLast? | throw (IO.userError label)
    let expected := if label == "push-tail" then ["length=0","off","off","off","off","3"]
      else if label.endsWith "-two" then ["length=2","1","3","1","4","off"]
      else ["length=1","1","3","off","off","off"]
    unless last[1]? == some "0" && (last.drop 2).take 6 == expected do throw (IO.userError label)
    if ["set-outer","set-outer-two","set-inner"].contains label then
      let [(_,cmd)] := commands | throw (IO.userError label)
      let trace := RowReading.contrast .adopted doc input watch "set" cmd
      IO.println (render trace)
      if trace.toOption.isNone then throw (IO.userError label)

-- An occupied outer row and middle row do not hide a new leaf.
#eval show IO Unit from do
  let doc := contract_json% r#"{"type":"array","items":{"type":"array","items":{"type":"array",
    "items":{"type":"object","properties":{"mode":{"type":"number"}},
      "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}}}}"#
  let script := contract_json% r#"{"initial":[[[]]],"watch":[[0,0,0,"v"]],
    "steps":[{"set":[[],[[[{"mode":1,"v":3}]]]]}]}"#
  let report := run RowReading.host 40 8 doc script
  IO.println (render report)
  unless settled report == some [["off"],["3"]] do throw (IO.userError "three arrays")

end Checks.Blueprint.Contract.NestedRows
