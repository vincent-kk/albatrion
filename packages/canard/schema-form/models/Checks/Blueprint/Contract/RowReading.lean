import Checks.Blueprint.Contract.LateEntry
import Checks.Blueprint.Contract.Regression

namespace Checks.Blueprint.Contract.RowReading

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Activity.Extras.Nested (at_slot)
open Schema (namesAt depthOf atSite)
open Scenario

local instance : DecidableEq Step := Schema.eqStep

-- For a fresh destination the array view consults the old occupancy.
-- A declared item absent from the old layout has no slot in extras either.
theorem blind (a : Model) (t : State) (p : Addr) (src : Nat → Option Nat)
    (proposed : Raw Nat) (rs : Rows Nat) (i : Fin rs.length) (n : Nat)
    (fresh : src i.val = none)
    (missing : (namesAt t.1.1.shape).slot p i.val = false)
    (declared : (Supply.reserved t.1.1.shape a).slot p i.val = true) :
    let xs := ArrayInput.preview a t p src proposed t.1.1.shape
    (read? (Activity.Extras.Nested.view (namesAt t.1.1.shape) xs p
      (some (.array rs)) (n+1)) [.index i.val]).join = none := by
  intro xs
  rw [at_slot _ _ _ _ _ _ missing]
  simp only [xs, ArrayInput.preview, ite_true, fresh, Partition.extra,
    Activity.Extras.Nested.prune, declared]

#print axioms blind

def host : Host := { LateEntry.bindings with
  active := fun site code => if code == "./mode === 1" then
    some (fun r p => (Engine.numeric Nat).take (read? r (p ++ [.key "mode"])).join == some 1)
    else if code == "./v === 3" then
      some (fun r p => (Engine.numeric Nat).take (read? r (p ++ [.key "v"])).join == some 3)
    else LateEntry.bindings.active site code }

def formA := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":"object","properties":{"mode":{"type":"number"}},
    "allOf":[{"controls":{"active":"./mode === 1"},
              "properties":{"v":{"type":"number"}}}]}}}}"#
def formB := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":"object","properties":{"mode":{"type":"number","default":1}},
    "allOf":[{"controls":{"active":"./mode === 1"},
              "properties":{"v":{"type":"number"}}}]}}}}"#
def objectB := contract_json% r#"{"type":"object","properties":{"o":{"type":"object",
  "properties":{"mode":{"type":"number","default":1}},
  "allOf":[{"controls":{"active":"./mode === 1"},
            "properties":{"v":{"type":"number"}}}]}}}"#
def formC := contract_json% r#"{"type":"object","properties":{"x":{"type":"number"},
  "on":{"type":"number","controls":{"derived":"../x"}},
  "p":{"type":"number","controls":{"active":"/on === 1"}}}}"#
def reentry := contract_json% r#"{"type":"object","properties":{
  "x":{"type":"number"},"price":{"type":"number","controls":{"derived":"../x"}},
  "on":{"type":"number","controls":{"derived":"../price"}},
  "p":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}"#

def control := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":"object","properties":{"mode":{"type":"number"},
    "v":{"type":"number","controls":{"active":"../mode === 1"}}}}}}}"#

def empty := contract_json% r#"{"rows":[]}"#
def one := contract_json% r#"{"rows":[{"mode":0}]}"#
def initA := contract_json% r#"{"rows":[{"mode":1,"v":3}]}"#
def pushA := contract_json% r#"["rows",{"mode":1,"v":3}]"#
def setA := contract_json% r#"["rows",[{"mode":1,"v":3}]]"#
def two := contract_json% r#"["rows",[{"mode":1,"v":3},{"mode":1,"v":4}]]"#

def query (i : Nat) : List Addr :=
  [[.key "rows",.index i,.key "mode"],[.key "rows",.index i,.key "v"]]

def sample (doc input : Data) (watch : List Addr) (steps : List (String × Data)) :=
  (doc,input,watch,steps)

def examples := [
  ("A.boot",sample formA initA (query 0) []),
  ("A.insert",sample formA one (query 0 ++ query 1)
    [("insert",contract_json% r#"["rows",0,{"mode":1,"v":3}]"#)]),
  ("A.end",sample formA empty (query 0)
    [("insert",contract_json% r#"["rows",0,{"mode":1,"v":3}]"#)]),
  ("A.push0",sample formA empty (query 0) [("push",pushA)]),
  ("A.push1",sample formA one (query 0 ++ query 1) [("push",pushA)]),
  ("A.two",sample formA one (query 0 ++ query 1) [("set",two)]),
  ("A.set0",sample formA empty (query 0) [("set",setA)]),
  ("A.set1",sample formA one (query 0) [("set",setA)]),
  ("own",sample control empty (query 0) [("push",pushA)]),
  ("B.boot",sample formB (contract_json% r#"{"rows":[{"v":3}]}"#) (query 0) []),
  ("B.push",sample formB empty (query 0) [("push",contract_json% r#"["rows",{"v":3}]"#)]),
  ("B.object",sample objectB (contract_json% r#"{"o":{"v":3}}"#)
    [[.key "o",.key "mode"],[.key "o",.key "v"]] []),
  ("C.boot",sample formC (contract_json% r#"{"x":1,"p":3}"#)
    [[.key "x"],[.key "on"],[.key "p"]] []),
  ("C.merge",sample formC (contract_json% r#"{"x":0}"#)
    [[.key "x"],[.key "on"],[.key "p"]] [("merge",contract_json% r#"{"x":1,"p":3}"#)]),
  ("C.overwrite",sample formC (contract_json% r#"{"x":0}"#)
    [[.key "x"],[.key "on"],[.key "p"]] [("overwrite",contract_json% r#"{"x":1,"p":3}"#)]),
  ("C.frozen",sample formC (contract_json% r#"{"x":1,"p":7}"#)
    [[.key "x"],[.key "on"],[.key "p"]]
    [("set",contract_json% r#"["x",0]"#),("merge",contract_json% r#"{"x":1,"p":3}"#)]),
  ("C.return",sample reentry (contract_json% r#"{"x":0}"#)
    [[.key "x"],[.key "price"],[.key "on"],[.key "p"]]
    [("merge",contract_json% r#"{"x":1,"price":2,"on":1,"p":3}"#)])]

def script (input : Data) (watch : List Addr) (steps : List (String × Data)) : Data :=
  .obj [("initial",input),("watch",.arr (watch.map fun p => .arr (p.map fun k =>
    match k with | .key name => .str name | .index i => .num i))),
    ("steps",.arr (steps.map fun step => .obj [step]))]

def actual := examples.map fun (name,doc,input,watch,steps) =>
  (name, run host 12 6 doc (script input watch steps))

#eval show IO Unit from do
  for (name,table) in actual do
    IO.println (name ++ "\n" ++ render table)
    let some rows := table.toOption | throw (IO.userError name)
    let values := (rows.drop 2).map fun row => row[row.length - 4]?.getD "-"
    if ["A.push0","A.push1","A.end","own","A.two"].contains name then
      let expected := if name == "A.two" then "4" else "3"
      unless values.getLast? == some expected && rows.length == 4 do throw (IO.userError name)
    if ["B.boot","B.push","B.object","C.merge","C.overwrite"].contains name &&
        values.getLast? != some "undefined" then throw (IO.userError name)
    if name == "C.boot" && values.getLast? != some "3" then throw (IO.userError name)
    if name == "C.return" && values.drop (values.length - 3) != ["3","off","3"] then
      throw (IO.userError name)
    if name == "C.frozen" && values.getLast? != some "7" then
      throw (IO.userError name)

-- Candidate readings change only the argument to the first resolve.
-- No temporary occurrence is admitted to the observation or identity map.
inductive Reading where
  | prior | fixed | adopted | split | fresh
  deriving DecidableEq, Repr

-- Compare the adopted layout to the old reading, all fixed sites
-- (including guarded ones), and rebuilding even occupied destinations.
def reading (kind : Reading) (a : Model) (g : Schema Nat Site)
    (t : State) (p : Addr) (rows : Rows Nat) (e : Edit Nat) (incoming : List (Nat × Data)) :
    Layout Site :=
  let old := t.1.1.shape
  if kind = .prior then old else
  if kind = .adopted || kind = .split then
    ArrayInput.reading g t p rows e incoming else
  let step := if kind = .fixed then a.graph.fixedTargets
    else fun ds k => g.select none [] (g.targets ds k)
  let parent := (atSite old p).getD []
  let keep := (old.getD []).filter fun (q,_) =>
    !(ArrayInput.below p q).any fun (j,_) => (incoming.lookup j).isSome
  let entries := incoming.flatMap fun (j,value) =>
    (value.index []).filterMap fun (tail,_) =>
      let route := Step.index j :: tail
      let sites := route.foldl step parent
      if sites.isEmpty then none else some (p ++ route,sites)
  if incoming.isEmpty then old else some (keep ++ entries)

-- Only the rejected split alternative uses inconsistent preview layouts.
def replay (a : Model) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (look basis : Layout Site) :=
  let src := ArrayInput.origins old e
  let past := ArrayInput.links a t p src
  let raw := Form.apply t.1.1.root p e
  let v := ArrayInput.snapshot a t p src e raw
  let original := ArrayInput.snapshot a t p src e raw false
  let preview := ArrayInput.preview a t p src v basis
  let previous := a.attached preview
  let x := Tree.resolve previous look v
  let data := ArrayInput.supply a t p e src original x v
  let rest := Activity.Extras.Nested.prune (namesAt x) data.2
  let m := a.attached rest
  ((captureFrom m (ArrayInput.entrySource a t p src x original) (Tree.transfer m x data.1 previous t.1.1 (fun k => past.lookup k)),rest),
    past.map Prod.fst)

theorem samePreview (a : Model) (t : State) (p : Addr) (old : Rows Nat) (e : Edit Nat)
    (look : Layout Site) :
    replay a t p old e look look = ArrayInput.submitAt a t p old e look := rfl

#print axioms samePreview

def pick (r : Raw Nat) (path : Addr) := showValue (read? r path).join

def contrast (kind : Reading) (doc input : Data) (watch : List Addr)
    (mode : String) (command : Data) : Result Table := do
  let c ← compileInput (withKeys host (script input watch [(mode,command)])) 12 doc
  let a := c.program
  let (t,boot) ← settle showValue a 6 watch "boot" (Commands.start a input) []
  let .arr (address :: args) := command | throw "missing address"
  let p ← Commands.path address
  unless Engine.live a t p do throw "inactive target"
  let old := positions (read? t.1.1.root p).join
  let (e,items) ← Commands.arrayEdit old.length mode args
  let src := ArrayInput.origins old e
  let v := ArrayInput.snapshot a t p src e (Form.apply t.1.1.root p e)
  let look := reading kind a c.first t p old e items
  let basis := if kind = .split then t.1.1.shape else look
  let preview := ArrayInput.preview a t p src v basis
  let guardRoot := a.publicRoot look ((a.attached preview).view look v)
  let (u,past) := if kind == .adopted then ArrayInput.submit c t p old e items
    else replay a t p old e look basis
  let (_,result) ← settle showValue a 6 watch mode (some u) past
  let inspect := fun label r =>
    [label,"-"] ++ watch.map (pick r) ++ ["-","-","-"]
  let owner := fun path => match path.getLast? with
    | some (.key k) => showValue ((u.2 path.dropLast).read k)
    | _ => "-"
  let header := ["input","wave"] ++ headings watch ++ ["derived","inject","fixed"]
  return [header,header.map fun _ => "---"] ++ boot ++
    [inspect "proposal" v,inspect "guard" guardRoot,inspect "original 0" u.1.1.root,
      ["extra 0","-"] ++ watch.map owner ++ ["-","-","-"],
      inspect "public 0" (Engine.root a u)] ++ result

def trials := examples.filterMap fun (label,doc,input,watch,steps) => do
  let [(mode,cmd)] := steps | none
  guard (["insert","push","set"].contains mode)
  return (label,doc,input,watch,mode,cmd)

def self := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":"object","properties":{"mode":{"type":"number"}},
    "allOf":[{"controls":{"active":"./v === 3"},
              "properties":{"v":{"type":"number"}}}]}}}}"#

def gatedMode := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":"object","properties":{"on":{"type":"number"},
    "mode":{"type":"number","controls":{"active":"../on === 1"}}},
    "allOf":[{"controls":{"active":"./mode === 1"},
              "properties":{"v":{"type":"number"}}}]}}}}"#
def gatedInput := contract_json% r#"["rows",[{"on":1,"mode":1,"v":3}]]"#
def gatedWatch := [[Step.key "rows",.index 0,.key "on"]] ++ query 0

def joint := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":"object","properties":{"mode":{"type":"number"}},
    "allOf":[{"properties":{"mode":{"type":"number","controls":{"active":false}}}},
             {"controls":{"active":"./mode === 1"},
              "properties":{"v":{"type":"number"}}}]}}}}"#

def literal := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":"object","properties":{"mode":{"type":"number","controls":{"active":true}}},
    "allOf":[{"controls":{"active":"./mode === 1"},
              "properties":{"v":{"type":"number"}}}]}}}}"#

def groupOff := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":"object","properties":{"mode":{"type":"number"}},
    "controls":{"fields":{"mode":{"active":false}}},
    "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}}}}"#

def viaRef := contract_json% r##"{"type":"object","$defs":{
  "flags":{"properties":{"mode":{"type":"number"}}}},
  "properties":{"rows":{"type":"array","items":{"type":"object","allOf":[
    {"$ref":"#/$defs/flags","controls":{"active":true}},
    {"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}}}}"##

def edgeCases := [
  ("groupOff",groupOff,empty,query 0,"push",pushA),
  ("viaRef",viaRef,empty,query 0,"push",pushA),
  ("joint",joint,empty,query 0,"push",pushA),
  ("literal",literal,empty,query 0,"push",pushA),
  ("hidden0",Regression.gatedItems,contract_json% "[]",
    [[Step.index 0,.key "on"],[.index 0,.key "cost"]],"set",
    contract_json% r#"[[],[{"on":1}]]"#),
  ("hidden",Regression.gatedItems,contract_json% "[{}]",
    [[Step.index 0,.key "on"],[.index 0,.key "cost"]],"set",
    contract_json% r#"[[],[{"on":1}]]"#),
  ("self0",self,empty,query 0,"set",setA),
  ("self1",self,one,query 0,"set",setA),
  ("gated0",gatedMode,empty,gatedWatch,"set",gatedInput),
  ("gated1",gatedMode,contract_json% r#"{"rows":[{"on":1,"mode":0}]}"#,
    gatedWatch,"set",gatedInput),
  ("gatedOff",gatedMode,contract_json% r#"{"rows":[{"on":0,"mode":0}]}"#,
    gatedWatch,"set",gatedInput),
  ("typed",formA,empty,query 0,"push",contract_json% r#"["rows",{"mode":"1","v":3}]"#)]

def comparisons := (trials ++ edgeCases).flatMap fun (label,doc,input,watch,mode,cmd) =>
  let kinds := match label with
    | "hidden" | "hidden0" | "joint" => [Reading.prior,.fixed,.adopted]
    | "self0" | "self1" => [.prior,.split,.adopted,.fresh]
    | "gated1" => [.prior,.fixed,.adopted,.fresh]
    | _ => [.prior,.adopted]
  kinds.map fun k => (label,k,contrast k doc input watch mode cmd)

def resultAt (tables : List (String × Reading × Result Table)) (name : String) (kind : Reading) : Option (List String) := do
  let (_,_,result) ← tables.find? fun (label,k,_) => label == name && k == kind
  let last ← result.toOption.bind List.getLast?
  return (last.drop 1).take (last.length - 4)

#eval show IO Unit from do
  let tables := comparisons
  for (label,k,table) in tables do
    IO.println (label ++ " " ++ reprStr k ++ "\n" ++ render table)
    if table.toOption.isNone then throw (IO.userError label)
  let last := resultAt tables
  unless last "A.set0" .prior == some ["1","1","undefined"] do throw (IO.userError "A.set0")
  unless last "A.set1" .prior == some ["0","1","3"] do throw (IO.userError "A.set1")
  unless last "A.two" .adopted == some ["0","1","3","1","4"] do throw (IO.userError "A.two")
  unless ["A.set0","A.set1","A.push0","A.end","viaRef","typed","literal","self0","self1"].all (fun k => last k .adopted == some ["0","1","3"]) do throw (IO.userError "A.set0")
  unless last "A.push1" .adopted == some ["0","0","off","1","3"] do throw (IO.userError "A.push1")
  unless last "B.push" .adopted == some ["1","1","undefined"] do throw (IO.userError "B.push")
  unless ["hidden","hidden0","joint","groupOff"].all (fun k => last k .adopted == some ["0","off","off"]) do throw (IO.userError "hidden")
  unless last "hidden0" .fixed == some ["1","off","off"] do throw (IO.userError "hidden0")
  unless last "self0" .split == some ["0","1","3"] do throw (IO.userError "self0")
  unless last "gated1" .fresh == some ["1","1","1","undefined"] do throw (IO.userError "gated1")
  unless last "gated1" .adopted == some ["0","1","1","3"] do throw (IO.userError "gated1")
  unless last "gated0" .adopted == some ["1","1","1","undefined"] do throw (IO.userError "gated0")

end Checks.Blueprint.Contract.RowReading
