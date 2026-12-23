import Checks.Blueprint.Contract.RowReading
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Checks.Blueprint.Contract Checks.Blueprint.Contract.Scenario
open Wave.StepWave.Tree (Addr)

namespace Checks.Blueprint.Contract.RowOwners

def inspectRun (doc : Data) (label : String) (input : Data) (p : Addr)
    (commands : List (String × Data)) (host : Host := RowReading.host) : IO Table := do
  let watch := [p,p ++ [.key "a"]]
  let script := RowReading.script input watch commands
  IO.println (label ++ "\n" ++ render (run host 40 8 doc script))
  let .ok c := compileInput (withKeys host script) 40 doc | throw (IO.userError label)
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

-- The edit can replace a different owner through structure evaluation.
-- Check its stored extras at the replacement and after it becomes an object again.
def numberAt (r : Tree.Raw Nat) (p : Addr) :=
  (Engine.numeric Nat).take (read? r p).join

def ownerHost : Host := { RowReading.host with
  active := fun s code =>
    let chosen := fun r => (positions (read? r [.key "rows"]).join).length == 2 ||
      numberAt r [.key "rows",.index 0,.key "a"] == some 2 ||
      numberAt r [.key "flag"] == some 1
    match code with
    | "selected" => some fun r _ => chosen r
    | "enabled" => some fun r _ => chosen r || numberAt r [.key "on"] == some 1
    | _ => RowReading.host.active s code }

#eval show IO Unit from do
  let hide := ("set",contract_json% r#"["on",0]"#)
  let showAgain := ("set",contract_json% r#"["on",1]"#)
  let moving := contract_json% r#"{"type":"object","properties":{
    "on":{"type":"number"},"rows":{"type":"array","prefixItems":[
      {"type":"object","default":{},"controls":{"active":"/on === 1"},"properties":{"a":{"type":"number"}}},
      {"type":"number","default":5}]}}}"#
  let first := contract_json% r#"{"on":1,"rows":[{"a":1,"extra":99}]}"#
  let back ← inspectRun moving "cross" first [.key "rows",.index 0] [hide,
    ("insert",contract_json% r#"["rows",0,{}]"#),("remove",contract_json% r#"["rows",0]"#),showAgain]
  unless (back.getLast?.getD []).drop 1 == ["object","undefined","object","undefined","undefined"] do
    throw (IO.userError "old row extra")
  let sibling := contract_json% r#"{"type":"object","properties":{
    "on":{"type":"number"},"flag":{"type":"number"},
    "rows":{"type":"array","items":{"type":"object","properties":{"a":{"type":"number"}}}},
    "other":{"controls":{"active":"enabled"},"allOf":[
      {"controls":{"active":"/on === 1"},"type":"object","default":{},"properties":{"a":{"type":"number"}}},
      {"controls":{"active":"selected"},"type":"number","default":5}]}}}"#
  let init := contract_json% r#"{"on":1,"flag":0,"rows":[{"a":1}],"other":{"a":1,"extra":99}}"#
  for (label,first,last) in [
      ("length",("push",contract_json% r#"["rows",{}]"#),("pop",contract_json% r#"["rows"]"#)),
      ("indexed",("set",contract_json% r#"[["rows",0,"a"],2]"#),("set",contract_json% r#"[["rows",0,"a"],1]"#)),
      ("direct",("set",contract_json% r#"["flag",1]"#),("set",contract_json% r#"["flag",0]"#))] do
    let rows ← inspectRun sibling label init [.key "other"] [hide,first,last,showAgain] ownerHost
    unless ((rows[5]?.getD []).take 3).drop 1 == ["5","undefined"] do
      throw (IO.userError label)
    -- The named sibling omits its empty object on output.
    unless (rows.getLast?.getD []).drop 1 == ["object","undefined","undefined","undefined","undefined"] do
      throw (IO.userError label)

-- These tests supply effective defaults directly to the Lean program.
-- The JSON example only binds scalar and empty container defaults.
section
local instance : DecidableEq Step := Schema.eqStep

def bootAt (a : Model) (input : Data) (p : Addr) : IO State := do
  let .ok (t,rows) := settle showValue a 8 [p] "boot" (Commands.start a input) []
    | throw (IO.userError "boot failed")
  IO.println (render (.ok rows))
  return t

def editAt (a : Model) (t : State) (p : Addr) (merge : Bool) (key : String) (n : Nat) : IO State := do
  let cmd : Engine.Command Nat := (merge,Object.empty.write key (some (Input.ofValue (.number n))))
  let label := (if merge then "merge " else "overwrite ") ++ key ++ "=" ++ toString n
  let .ok (u,rows) := settle showValue a 8 [p] label
      (some (NestedEdit.submit cmd a t)) (a.frame t.1.1.shape).keys
    | throw (IO.userError label)
  IO.println (render (.ok rows))
  return u

#eval show IO Unit from do
  let doc := contract_json% r#"{"type":"object","properties":{
    "on":{"type":"number"},"rows":{"type":"array","controls":{"active":"/on === 1"},
    "prefixItems":[{"type":"number"}]}}}"#
  let p : Addr := [.key "rows"]
  let .ok c := compileInput RowReading.host 40 doc | throw (IO.userError "array schema")
  for second in [none,some (Value.number 55)] do
    let d := Value.array (Wave.Algebra.Array.ofItems [some (.number 100),second])
    let a : Model := { c.program with
      fallback := fun x q => if q == p then some d else c.program.fallback x q }
    let t ← bootAt a (contract_json% r#"{"on":1,"rows":[10,20]}"#) p
    let off ← editAt a t p true "on" 0
    for merge in [true,false] do
      let u ← editAt a off p merge "on" 1
      let items := (positions (Engine.field a u p)).items.map showValue
      IO.println (reprStr items)
      let expected := if merge then ["10","20"] else ["100",showValue second]
      unless items == expected && some (showValue (u.2.slot p 1)) == expected[1]? &&
          (read? u.1.1.root (p ++ [.index 1])).join.isNone do
        throw (IO.userError "array payload")

#eval show IO Unit from do
  let doc := contract_json% r#"{"type":"object","properties":{
    "trigger":{"type":"number"},"on":{"type":"number","controls":{"derived":"../trigger"}},
    "p":{"type":"object","controls":{"active":"/on === 1"},"properties":{"a":{"type":"number"}}}}}"#
  let host : Host := { RowReading.host with
    extraKeys := ["e"]
    derived := fun _ code => if code == "../trigger" then some (Services.unary "trigger" id) else none }
  let .ok c := compileInput host 40 doc | throw (IO.userError "object schema")
  let p : Addr := [.key "p"]
  let d := (contract_json% r#"{"a":1,"e":99}"#).value
  for protectedEntry in [true,false] do
    let a : Model := { c.program with
      protect := fun _ _ _ => protectedEntry
      fallback := fun x q => if q == p then some d else c.program.fallback x q }
    let on ← bootAt a (contract_json% r#"{"trigger":1,"on":1}"#) p
    let off ← bootAt a (contract_json% r#"{"trigger":0,"on":0}"#) p
    let direct ← editAt a off p true "on" 1
    let wave ← editAt a off p true "trigger" 1
    for t in [on,direct,wave] do
      let o := Value.fields (Engine.field a t p)
      let pair := [showValue (o.read "a"),showValue (o.read "e")]
      IO.println (reprStr pair)
      unless pair == ["1","99"] && showValue ((t.2 p).read "e") == "99" &&
          (read? t.1.1.root (p ++ [.key "e"])).join.isNone do
        throw (IO.userError "object payload")
end

-- Replacing an unreadable or omitted parent by a default starts a new
-- owner even if a child stays hidden for one more input.
#eval show IO Unit from do
  let doc := contract_json% r#"{"type":"object","properties":{
    "on":{"type":"number"},"rows":{"type":"array","items":{"type":"number"}},
    "p":{"type":"object","default":{},"controls":{"active":"/on >= 1"},
         "properties":{"a":{"type":"number","controls":{"active":"/on === 2"}}}}}}"#
  let h : Host := { RowReading.host with
    active := fun site code => match code with
      | "/on >= 1" => some fun r _ => (numberAt r [.key "on"]).any (· ≥ 1)
      | "/on === 2" => some fun r _ => numberAt r [.key "on"] == some 2
      | _ => RowReading.host.active site code }
  let initial := contract_json% r#"{"on":0,"p":{"a":42}}"#
  let p : Addr := [.key "p"]
  for (mode,d,expected) in [
      ("overwrite",contract_json% r#"{"on":1}"#,"undefined"),
      ("overwrite",contract_json% r#"{"on":1,"rows":[1]}"#,"undefined"),
      ("merge",contract_json% r#"{"on":1,"p":99}"#,"undefined"),
      ("merge",contract_json% r#"{"on":1,"p":99,"rows":[1]}"#,"undefined"),
      ("merge",contract_json% r#"{"on":1,"rows":[1]}"#,"42")] do
    let script := RowReading.script initial [p,p ++ [.key "a"]]
      [(mode,d),("merge",contract_json% r#"{"on":2}"#)]
    let out := run h 40 8 doc script
    IO.println (render out)
    unless settled out == some [["off","off"],["object","off"],["object",expected]] do
      throw (IO.userError "replaced default owner")

end Checks.Blueprint.Contract.RowOwners
