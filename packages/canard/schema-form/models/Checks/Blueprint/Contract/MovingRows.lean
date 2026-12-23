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

end Checks.Blueprint.Contract.MovingRows
