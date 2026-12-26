import Checks.Blueprint.Contract.RowReading

namespace Checks.Blueprint.Contract.MovingRows
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)
open Scenario

def host : Host := { RowReading.host with
  active := fun site code => if code == "./v === undefined" then
    some (fun r p => (read? r (p ++ [.key "v"])).join.isNone)
    else RowReading.host.active site code }

def doc := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array","items":{
  "type":"object","properties":{"m":{"type":"number"},"v":{"type":"number"}},
  "allOf":[{"controls":{"active":"./v === undefined"},"properties":{"w":{"type":"number"}}}]}}}}"#

def union := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array","items":{
  "type":["object","null","number"],"properties":{"m":{"type":"number"},"v":{"type":"number"}},
  "allOf":[{"controls":{"active":"./v === undefined"},"properties":{"w":{"type":"number"}}}]}}}}"#

def original := contract_json% r#"{"m":1,"v":1,"w":0}"#
def other := contract_json% r#"{"m":2,"v":2}"#
def tests : List (String × List Data × String × List Data × Nat) := [
  ("insert",[original],"insert",[.num 0,other],1),
  ("bare",[original],"insert",[.num 0],1),
  ("push",[original],"push",[other],0),
  ("remove",[other,original],"remove",[.num 0],0),
  ("replace",[original],"set",[.arr [other,original]],1),
  ("last",[other,original],"insert",[.num 0,other],2)]

def trace (schema : Data) (init : List Data) (cmd : String) (args : List Data) (j : Nat) :
    Result Table := do
  let input := Data.obj [("rows",.arr init)]
  let p : Addr := [.key "rows"]
  let q := p ++ [.index j]
  let watch := [p,q,q ++ [.key "v"],q ++ [.key "w"]]
  let arg := Data.arr (.str "rows" :: args)
  let script := RowReading.script input watch [(cmd,arg)]
  let c ← compileInput (withKeys host script) 40 schema
  let a := c.program
  let (t,boot) ← settle showValue a 8 watch "boot" (Commands.start a input) []
  let old := positions (read? t.1.1.root p).join
  let (e,items) ← Commands.arrayEdit old.length cmd args
  let v := ArrayInput.snapshot a t p (ArrayInput.origins old e) e (Form.apply t.1.1.root p e)
  let look := ArrayInput.reading c.first t p old e items
  let xs := ArrayInput.preview a t p (ArrayInput.origins old e) v look
  let guardRoot := a.publicRoot look ((a.attached xs).view look v)
  let (some u,past) ← Commands.submit c t schema input cmd arg | throw "missing input"
  let (z,table) ← settle showValue a 8 watch cmd (some u) past
  let inspect := fun label r =>
    [label,"-"] ++ watch.map (RowReading.pick r) ++ ["-","-","-"]
  let header := ["input","wave"] ++ headings watch ++ ["derived","inject","fixed"]
  return [header,header.map fun _ => "---"] ++ boot ++
    [inspect "proposal" v,inspect "guard" guardRoot,inspect "public 0" (Engine.root a u)] ++
    table ++ [inspect "settled public" (Engine.root a z)]

-- Here the row leaving index zero really does acquire a declared w at
-- the destination. Its extra must still lose the name collision.
def different := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "prefixItems":[{"type":"object","properties":{"m":{"type":"number"},"v":{"type":"number"}}}],
  "items":{"type":"object","properties":{"m":{"type":"number"},"v":{"type":"number"},
    "w":{"type":"number","default":5}}}}}}"#

-- The occupied destination controls whether v is visible on the first read.
def conditional := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":"object","properties":{"mode":{"type":"number"}},
    "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}},
             {"controls":{"active":"./v === undefined"},"properties":{"w":{"type":"number"}}}]}}}}"#

def prefixOnly := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "prefixItems":[{"type":"object","properties":{"v":{"type":"number"}}}]}}}"#

#eval show IO Unit from do
  let active := contract_json% r#"{"mode":1,"v":1,"w":0}"#
  let inactive := contract_json% r#"{"mode":0}"#
  let cases := tests.map (fun (k,xs,cmd,args,j) => (k,trace doc xs cmd args j)) ++ [
    ("nullable-remove",trace union [.null,original] "remove" [.num 0] 0),
    ("nullable-insert",trace union [original,.null] "insert" [.num 0,other] 1),
    ("numeric-remove",trace union [.num 7,original] "remove" [.num 0] 0),
    ("numeric-insert",trace union [original,.num 7] "insert" [.num 0,other] 1),
    ("conditional-insert",trace conditional [active,inactive] "insert" [.num 0,inactive] 1),
    ("conditional-remove",trace conditional [inactive,active] "remove" [.num 0] 0),
    ("reverse",trace prefixOnly [other,original] "remove" [.num 0] 0),
    ("cross",trace prefixOnly [original] "insert" [.num 0,other] 1),
    ("different",trace different [original] "insert" [.num 0,other] 1)]
  for (label,table) in cases do
    IO.println (label ++ "\n" ++ render table)
    let .ok rows := table | throw (IO.userError label)
    let blocked := label.startsWith "conditional-"
    let first := if blocked then ["undefined","undefined"] else ["1","0"]
    let last := if blocked then "undefined" else if label == "different" then "5" else "0"
    unless ((rows[4]?.getD []).drop 4).take 2 == first &&
        ((rows.getLast?.getD []).drop 4).take 2 == ["1",last] &&
        (rows[6]?.getD [])[5]? == some (if label == "different" then "5"
          else if blocked then "undefined" else "off") &&
        rows.length == (if blocked then 9 else 8) do throw (IO.userError label)

-- A field crossing into an opaque slot carries its interpreted output.
-- Guards and the final array must agree even when the raw types differ.
def readingDoc := contract_json% r#"{"type":"object","properties":{
  "bad":{"type":"number","default":1,"controls":{"active":"bad"}},
  "number":{"type":"number","default":1,"controls":{"active":"number"}},
  "rows":{"type":"array","prefixItems":[{"type":"object","properties":{
    "a":{"type":"number"},"b":{"type":"number"},"c":{"type":"string"},
    "d":{"type":"number","properties":{"secret":{"type":"number"}}},
    "sub":{"type":"object","properties":{"a":{"type":"string"}}}}}]}}}"#

def readingHost : Host := { host with active := fun s code =>
  let key := fun r k => (read? r [.key "rows",.index 1,.key k]).join
  match code with
  | "bad" => some fun r _ => (key r "a").isSome
  | "number" => some fun r _ => (Engine.numeric Nat).take (key r "b") == some 123
  | _ => host.active s code }

def display : Tree.Raw Nat → String
  | some (.array a) => "[" ++ String.intercalate "," (a.items.map fun r =>
      let o := Value.fields r
      "{" ++ String.intercalate "," (["a","b","c","d","sub","e"].filterMap fun k =>
        (o.read k).map fun v => k ++ "=" ++ showValue (some v)) ++ "}") ++ "]"
  | v => showValue v

#eval show IO Unit from do
  let input := contract_json% r#"{"rows":[{"a":"bad","b":"123","c":"",
    "d":{"secret":7,"e":5},"sub":{"a":""},"e":4}]}"#
  let script := RowReading.script input [[.key "rows"],[.key "bad"],[.key "number"]]
    [("insert",contract_json% r#"["rows",0,{"a":9}]"#),("remove",contract_json% r#"["rows",0]"#)]
  let r := run readingHost 40 8 readingDoc script display
  IO.println (render r)
  let initial := ["[{b=123,e=4}]","off","off"]
  let moved := ["[{a=9},{b=123,e=4}]","off","1"]
  unless settled r == some [initial,moved,initial] &&
      (r.toOption.bind (·[3]?)) == some (["insert 1","0"] ++ moved ++ ["-","-","true"]) do
    throw (IO.userError "opaque reading")

-- An opaque row becomes a private field in the preceding branch.
-- Removing the first row closes that branch. Push reopens it.
def movingValue : Nat → Tree.Raw Nat → String
  | 0, r => showValue r
  | n+1, some (.array rs) => "[" ++ String.intercalate "," (rs.items.map (movingValue n)) ++ "]"
  | n+1, some (.object o) =>
    "{" ++ String.intercalate "," (["a","ex"].filterMap fun k =>
      (o.read k).map fun v => k ++ "=" ++ movingValue n (some v)) ++ "}"
  | _+1, r => showValue r

#eval show IO Unit from do
  let schema := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
    "allOf":[{"controls":{"active":"/rows.length === 2"},"prefixItems":[
      {"type":["object","number","array"],"properties":{"a":{"type":"number"}},
       "items":{"type":"number"}}]}]}}}"#
  let h : Host := { host with
    active := fun site code => if code == "/rows.length === 2" then
      some (fun r _ => (positions (read? r [.key "rows"]).join).length == 2)
      else host.active site code }
  let p : Addr := [.key "rows"]
  for item in [Data.num 42,contract_json% r#"{"a":5,"ex":77}"#,contract_json% "[5]",
      contract_json% r#"{"a":5,"ex":[{"a":7}]}"#] do
    let initial := Data.obj [("rows",.arr [.num 1,item])]
    let script := RowReading.script initial [p,p ++ [.index 0]] [
      ("remove",contract_json% r#"["rows",0]"#),("push",contract_json% r#"["rows",9]"#)]
    let out := run h 40 8 schema script (movingValue 6)
    IO.println (render out)
    let v := movingValue 5 (some item.value)
    unless settled out == some [["[1," ++ v ++ "]","1"],["[undefined]","off"],
        ["[" ++ v ++ ",9]",v]] do throw (IO.userError "frozen destination")

-- A terminal row's typed destination must see its complete payload
-- on the very first read, even when the terminal is below the row.
def movedTerminal := run host 40 8 (contract_json% r#"{
  "type":"object","properties":{"rows":{"type":"array","prefixItems":[
    {"type":"object","options":{"terminal":true}},
    {"type":"object","properties":{"mode":{"type":"number"}},
     "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}]}}}"#)
  (contract_json% r#"{"initial":{"rows":[{"mode":"1","v":77}]},"steps":[{"insert":["rows",0,{}]}],
    "watch":[["rows",1,"mode"],["rows",1,"v"]]}"#)
#eval IO.println (render movedTerminal)
#guard settled movedTerminal == some [["off","off"],["1","77"]]

def movedWithin := run host 40 8 (contract_json% r#"{
  "type":"object","properties":{"rows":{"type":"array","prefixItems":[
    {"type":"object","properties":{"sub":{"type":"object","options":{"terminal":true}}}},
    {"type":"object","properties":{"sub":{"type":"object","properties":{"mode":{"type":"number"}},
     "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}}}]}}}"#)
  (contract_json% r#"{"initial":{"rows":[{"sub":{"mode":"1","v":77}}]},"steps":[{"insert":["rows",0,{}]}],
    "watch":[["rows",1,"sub","mode"],["rows",1,"sub","v"]]}"#)
#eval IO.println (render movedWithin)
#guard settled movedWithin == some [["off","off"],["1","77"]]

def atOne : Host := { host with
  active := fun site code => if code == "/rows.length === 1" then
    some (fun r _ => (positions (read? r [.key "rows"]).join).length == 1)
    else host.active site code }

#eval show IO Unit from do
  for (ty,expected) in [("object","{}"),("array","[]")] do
    let item : Data := .obj [("type",.str ty)]
    let schema : Data := .obj [("type",.str "object"),("properties",.obj [("rows",.obj
      [("type",.str "array"),("items",item)])]),("allOf", contract_json% r#"[
      {"controls":{"active":"/rows.length === 1"},"properties":{"rows":{"options":{"terminal":true}}}}]"#)]
    for (cmd,j) in [("insert",0),("push",1)] do
      let args := if j == 0 then [Data.str "rows",.num 0] else [.str "rows"]
      let script := Data.obj [("initial",contract_json% r#"{"rows":[null]}"#),
        ("steps",.arr [.obj [(cmd,.arr args)]]),("watch",.arr [.arr [.str "rows",.num j]])]
      let out := run atOne 40 8 schema script (movingValue 4)
      IO.println (render out)
      unless settled out == some [["off"],[expected]] do throw (IO.userError (cmd ++ ty))

end Checks.Blueprint.Contract.MovingRows
