import Checks.Blueprint.Contract.Services
import Checks.Blueprint.Contract.Scenario
open Checks.Blueprint.Contract Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form

namespace Checks.Blueprint.Contract.ContainerReading

-- Comparison only. Each script has one command and a specified owner.
-- The boundary is supplied to the experiment, not inferred by the engine.
-- No command is replayed during settlement.
open Scenario
open Schema (namesAt atSite)
open Wave.StepWave.Tree (Raw Addr)
local instance : DecidableEq Step := Schema.eqStep

def gates : Host := { Services.host with
  active := fun _ s => match s with
   | "/rows/0/sub/0/k === 1" => some fun r _ =>
     (Engine.numeric Nat).take (read? r [.key "rows",.index 0,.key "sub",.index 0,.key "k"]).join == some 1
   | "./k === 1" => some fun r p => (Engine.numeric Nat).take (read? r (p ++ [.key "k"])).join == some 1
   | "/on === 1" => some fun r _ => (Engine.numeric Nat).take (read? r [.key "on"]).join == some 1
   | "/on === 2" => some fun r _ => (Engine.numeric Nat).take (read? r [.key "on"]).join == some 2
   | _ => none }

def display (v : Tree.Raw Nat) : String :=
  match v with
  | some (.object o) => "{" ++ String.intercalate "," (["k","v","kind","p1","p2"].filterMap
      fun k => (o.read k).map fun x => k ++ "=" ++ showValue (some x)) ++ "}"
  | _ => showValue v

-- Before an owner has ever been exposed, its keys declared only in conditional fragments
-- may already be extras. Earlier selection alone cannot reclaim them.
theorem noRecovery {N : Type} (before now : Ownership.Keys)
    (input : Object String (Input N)) (raw extra : Object String (Value N))
    (k : String) (rule : Wave.Schema.Interpretation N)
    (was : before.has k = false) (on : now.has k = true)
    (omitted : input.read k = none) (missing : raw.read k = none) :
    (Ownership.residual before now true input extra).read k = none ∧
    Ownership.originalAt before now true input raw k rule none = none := by
  obtain ⟨clean,entry⟩ := Ownership.arrival before now true input raw extra k was on rule none
  exact ⟨clean,by rw [entry, Ownership.omitted true input raw k omitted, ite_eq_left rfl, missing]; rfl⟩

#print axioms noRecovery

-- Expose the provisional read to all guards, to descendants only,
-- or combine a local read with postponing the initial ownership split.
inductive Variant | original | global | scoped | splitOnly | defer deriving BEq, Repr
structure Probe where
  owner : Addr
  mode : Variant

def Probe.select (test : Probe) (a : Model) (look : Layout Site) (xs : ArrayInput.Extras)
    (v : Raw Nat) : Layout Site :=
  let previous := a.attached xs
  if test.mode == .original || test.mode == .splitOnly then Tree.resolve previous look v else
  let p := test.owner
  let current := previous.view look v
  let shared := a.publicRoot look current
  let raw := (read? v p).join
  -- All tested subtrees are at most four edges deep.
  let first := Wave.Schema.Graph.Reading.compose a.base (fun _ => true) p raw 4
  let tree := write current p first
  let entered := write shared p (first.bind fun val => match a.output with
    | some policy => Output.project policy a.graph.initialSites p val
    | none => some val)
  let visible := fun (q : Addr) =>
    if test.mode == .global || decide (p <+: q) then entered else shared
  let g := {a.graph with
    enabled := fun _ q => a.graph.enabled (visible q.dropLast) q
    expand := fun _ q => a.graph.expand (visible q) q }
  g.table tree a.fuel

-- Specialize ArrayInput.submitAt to a push. Only the first resolution varies.
def submitPush (test : Probe) (c : Compiled) (t : State) (p : Addr) (item : Data) :=
  let a := c.program
  let old := positions (read? t.1.1.root p).join
  let e := Edit.method (Method.push (some item.value))
  let look := ArrayInput.reading c.first t p old e [(old.length,item)]
  let src := ArrayInput.origins old e
  let past := ArrayInput.links a t p src
  let v := Form.apply t.1.1.root p e
  let xs := ArrayInput.preview a t p src v look
  let previous := a.attached xs
  let x := test.select a look xs v
  let data := ArrayInput.supply a t p e src v x v
  let rest := Activity.Extras.Nested.prune (namesAt x) data.2
  let m := a.attached rest
  ((captureFrom m (ArrayInput.entrySource a t p src x v) (Tree.transfer m x data.1 previous t.1.1 (fun k => past.lookup k)),rest),past.map Prod.fst)


-- Sensitivity test only for the first admission immediately after boot.
-- The test provides the boundary, never a hidden field's value.
def firstBoot (test : Probe) (a : Model) (init : Data) : Option State := do
  let s ← Commands.start a init
  if (test.mode != .defer && test.mode != .splitOnly) || (atSite s.1.1.shape test.owner).isSome then return s
  let r := write s.1.1.root test.owner (read? (some init.value) test.owner).join
  return (({s.1.1 with root := r},s.1.2),Commands.cleared test.owner s.2)

def preparedOwner (test : Probe) (a : Model) (x : Layout Site) (t : State) : State :=
  if (test.mode != .defer && test.mode != .splitOnly) || (atSite x test.owner).isNone then t else
  let (r,xs) := Partition.replace (Supply.reserved x a) test.owner t.1.1.root t.2
    (read? t.1.1.root test.owner).join
  (({t.1.1 with root := r},t.1.2),xs)

-- The active switch is a disjoint scalar edit at the root.
def submitOn (test : Probe) (a : Model) (t : State) (v : Data) :=
  let cmd : Engine.Command Nat := (true,Object.empty.write "on" (some (Input.ofValue v.value)))
  let y := t.1.1.shape
  let xs := NestedEdit.preview cmd (namesAt y) t.2
  let root := Form.apply t.1.1.root [] (ObjectEdit.edit cmd.1 cmd.2)
  let x := test.select a y xs root
  let t := preparedOwner test a x t
  let root := Form.apply t.1.1.root [] (ObjectEdit.edit cmd.1 cmd.2)
  let data := NestedEdit.supply cmd a t x root
  let rest := Activity.Extras.Nested.prune (namesAt x) data.2
  let m := a.attached rest
  ((captureFrom m (a.entrySource y xs x root) (Tree.transfer m x data.1 (a.attached xs) t.1.1 some),rest),
    (a.frame y).keys)

def trial (test : Probe) (doc script : Data) : Result Table := do
  let c ← compileInput (withKeys gates script) 40 doc
  let a := c.program
  let some init := script.get "initial" | throw "missing initial"
  let some (.arr fields) := script.get "watch" | throw "missing watch"
  let watch ← fields.mapM Commands.path
  let some (.arr [.obj [(tag,d)]]) := script.get "steps" | throw "expected one step"
  let (s,boot) ← settle display a 8 watch "boot" (firstBoot test a init) []
  let (u,past) ← match tag,d with
    | "push", .arr [p,item] => do pure (submitPush test c s (← Commands.path p) item)
    | "set", .arr [.str "on",v] => pure (submitOn test a s v)
    | _, _ => throw "unsupported"
  let (_,block) ← settle display a 8 watch (tag ++ " 1") (some u) past
  return [["input","wave"] ++ headings watch ++ ["derived","inject","fixed"],
    List.replicate (watch.length + 5) "---"] ++ boot ++ block

def sub := [Step.key "rows",.index 0,.key "sub"]
def rowsDoc := contract_json% r#"{
  "type":"object","properties":{"on":{"type":"number"},
    "rows":{"type":"array","items":{"type":"object",
      "properties":{"sub":{"controls":{"active":"/on === 1"},"type":"array","items":{"type":"object","properties":{"k":{"type":"number"}},
        "allOf":[{"controls":{"active":"./k === 1"},"properties":{"v":{"type":"number"}}}]}}}}}}}"#
def kindDoc := contract_json% r#"{
  "type":"object","properties":{"on":{"type":"number"},"c":{"type":"object","controls":{"active":"/on === 1","discriminator":"kind"},
    "oneOf":[{"properties":{"kind":{"const":1},"p1":{"type":"number"}}},{"properties":{"kind":{"const":2},"p2":{"type":"number"}}}]}}}"#
def sharedDoc := contract_json% r#"{
  "type":"object","properties":{"on":{"type":"number"},"q":{"type":"number","default":9,"controls":{"active":"/rows/0/sub/0/k === 1"}},
    "rows":{"type":"array","items":{"type":"object",
      "properties":{"sub":{"controls":{"active":"/on === 1"},"type":"array","items":{"type":"object","properties":{"k":{"type":"number"}},
        "allOf":[{"controls":{"active":"/rows/0/sub/0/k === 1"},"properties":{"v":{"type":"number"}}}]}}}}}}}"#

def cases : List (String × Addr × Data × Data) := [
  ("push",sub,rowsDoc,contract_json% r#"{"initial":{"on":1,"rows":[]},
    "steps":[{"push":["rows",{"sub":[{"k":1,"v":4}]}]}],
    "watch":["on",["rows",0,"sub",0],["rows",0,"sub",0,"k"],["rows",0,"sub",0,"v"]]}"#),
  ("unfreeze",sub,rowsDoc,contract_json% r#"{"initial":{"on":0,"rows":[{"sub":[{"k":1,"v":4}]}]},
    "steps":[{"set":["on",1]}],
    "watch":["on",["rows",0,"sub",0],["rows",0,"sub",0,"k"],["rows",0,"sub",0,"v"]]}"#),
  ("kind",[.key "c"],kindDoc,contract_json% r#"{"initial":{"on":0,"c":{"kind":1,"p1":5,"p2":6}},
    "steps":[{"set":["on",1]}],
    "watch":["on","c",["c","kind"],["c","p1"],["c","p2"]]}"#),
  ("open",sub,sharedDoc,contract_json% r#"{"initial":{"on":1,"rows":[]},
    "steps":[{"push":["rows",{"sub":[{"k":1,"v":4}]}]}],
    "watch":["on","q",["rows",0,"sub",0],["rows",0,"sub",0,"k"],["rows",0,"sub",0,"v"]]}"#),
  ("closed",sub,sharedDoc,contract_json% r#"{"initial":{"on":0,"rows":[]},
    "steps":[{"push":["rows",{"sub":[{"k":1,"v":4}]}]}],
    "watch":["on","q",["rows",0,"sub",0],["rows",0,"sub",0,"k"],["rows",0,"sub",0,"v"]]}"#)]

#eval show IO Unit from do
  for (label,p,doc,script) in cases do
    let modes := match label with
      | "closed" | "open" => [Variant.original,.global,.scoped]
      | "push" => [.original,.scoped]
      | _ => [.original,.scoped,.splitOnly,.defer]
    for mode in modes do
      let tab := trial ⟨p,mode⟩ doc script
      IO.println (label ++ " " ++ reprStr mode ++ "\n" ++ render tab)
      if mode == .original && render tab != render (run gates 40 8 doc script display) then
        throw (IO.userError "baseline mismatch")

      let some table := tab.toOption | throw (IO.userError label)
      let some first := (table.drop 2).find? (fun row => row.head? != some "boot")
        | throw (IO.userError "missing input row")
      let some last := table.getLast? | throw (IO.userError "missing last row")
      let matchesCase : Bool := match label with
        | "push" => last[5]? == some (if mode == .scoped then "4" else "undefined")
        | "kind" => last[5]? == some (if mode == .defer then "5" else "undefined") &&
            last[3]? == some (if mode == .defer then "{kind=1,p1=5,p2=6}" else "{kind=1,p2=6}")
        | "unfreeze" => last[5]? == some (if mode == .defer then "4" else "undefined")
        | "closed" => first[3]? == some (if mode == .global then "9" else "off") &&
            first[6]? == some "off" && last[3]? == some "off"
        | "open" => first[3]? == some (if mode == .global then "9" else "off") &&
            first[6]? == some (if mode == .original then "off" else "4") && last[3]? == some "9"
        | _ => false
      unless matchesCase do throw (IO.userError (label ++ reprStr mode))

-- Compare the exact same key after cold loading and after an ordinary
-- extra has survived closing. These are projections of the state.
def origins : Result (List (String × String × Bool)) := do
  let init := contract_json% r#"{"on":0,"c":{"kind":1,"p1":5}}"#
  let c ← compileInput gates 40 kindDoc
  let a := c.program
  let p := [Step.key "c"]
  let view := fun (t : State) =>
    (display (read? t.1.1.root p).join, display (some (.object (t.2 p))), Engine.live a t p)
  let (s,_) ← settle display a 8 [p] "boot" (Commands.start a init) []
  let mut log := [view s]
  let mut t := s
  let steps := [("set",contract_json% r#"["on",1]"#),
    ("set",contract_json% r#"[["c","kind"],2]"#),
    ("merge",contract_json% r#"{"c":{"p1":5}}"#),
    ("merge",contract_json% r#"{"on":0,"c":{"kind":1}}"#),
    ("set",contract_json% r#"["on",1]"#)]
  for (tag,d) in steps do
    let (u,past) ← Commands.submit c t kindDoc init tag d
    let (v,_) ← settle display a 8 [p] tag u past
    log := log ++ [view v]
    t := v
  return log

#eval show IO Unit from do
  let .ok seen := origins | throw (IO.userError "history failed")
  IO.println (reprStr seen)
  let cold := ("{kind=1}","{p1=5}",false)
  let reopened := ("{kind=1}","{}",true)
  unless seen == [cold,reopened,("{kind=2}","{}",true),("{kind=2}","{p1=5}",true),
    cold,reopened] do throw (IO.userError "history changed")

-- Controls under the unchanged contract. Child declarations are fixed
-- and their visibility is conditional. The discriminator still selects
-- its original oneOf fragments.
def directHost : Host := { gates with
  active := fun d e =>
    let test := fun (k : String) (n : Nat) => some fun r (p : Addr) =>
      (Engine.numeric Nat).take (read? r (p.dropLast ++ [.key k])).join == some n
    match e with
    | "../k === 1" => test "k" 1
    | "../kind === 1" => test "kind" 1
    | "../kind === 2" => test "kind" 2
    | _ => gates.active d e }

def rowsFixed := contract_json% r#"{
  "type":"object","properties":{"on":{"type":"number"},
  "rows":{"type":"array","items":{"type":"object","properties":{
    "sub":{"controls":{"active":"/on === 1"},"type":"array","items":{
      "type":"object","properties":{"k":{"type":"number"},
        "v":{"type":"number","controls":{"active":"../k === 1"}}}}}}}}}}"#

def retypedFixed := contract_json% r#"{
  "type":"object","properties":{"on":{"type":"number"}},"allOf":[
    {"controls":{"active":"/on === 1"},"properties":{"c":{"type":"number"}}},
    {"controls":{"active":"/on === 2"},"properties":{"c":{"type":"array","items":{
      "type":"object","properties":{"k":{"type":"number"},
        "v":{"type":"number","controls":{"active":"../k === 1"}}}}}}}]}"#

def kindFixed := contract_json% r#"{
  "type":"object","properties":{"on":{"type":"number"},
  "c":{"type":"object","controls":{"active":"/on === 1","discriminator":"kind"},
    "properties":{"p1":{"type":"number","controls":{"active":"../kind === 1"}},
                  "p2":{"type":"number","controls":{"active":"../kind === 2"}}},
    "oneOf":[{"properties":{"kind":{"const":1},"p1":{"type":"number"}}},
             {"properties":{"kind":{"const":2},"p2":{"type":"number"}}}]}}}"#

#eval show IO Unit from do
  let replaced := contract_json% r#"{"initial":{"on":1,"c":6},
    "steps":[{"overwrite":{"on":2,"c":[{"k":1,"v":4}]}}],
    "watch":["on","c",["c",0],["c",0,"k"],["c",0,"v"]]}"#
  let inputs := cases.take 2 |>.map fun (_,_,_,s) => (rowsFixed,s)
  for (doc,script) in inputs ++ [(retypedFixed,replaced)] do
    let tab := run directHost 40 8 doc script display
    IO.println (render tab)
    if let .error e := tab then throw (IO.userError e)
    unless ((settled tab).bind List.getLast?).bind List.getLast? == some "4" do
      throw (IO.userError "missing fixed child")
  let tab := run directHost 40 8 kindFixed (contract_json% r#"{
    "initial":{"on":0,"c":{"kind":1,"p1":5,"p2":6}},
    "steps":[{"set":["on",1]},{"set":[["c","kind"],2]}],
    "watch":["on","c",["c","kind"],["c","p1"],["c","p2"]]}"#) display
  IO.println (render tab)
  unless settled tab == some [["0","off","off","off","off"],
      ["1","{kind=1,p1=5}","1","5","off"],["1","{kind=2,p2=6}","2","off","6"]] do
    throw (IO.userError "fixed discriminator children")

end Checks.Blueprint.Contract.ContainerReading
