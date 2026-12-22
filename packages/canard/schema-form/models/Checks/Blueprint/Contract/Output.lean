import Checks.Blueprint.Contract.Services
import Checks.Blueprint.Contract.Scenario

namespace Checks.Blueprint.Contract.OutputChecks
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
open Services Scenario
local instance : DecidableEq Step := Schema.eqStep

-- Test the local cells and the published root from the same settled frame.
def cellPair (a : Model) (s : State) (p : Addr) :=
  (cell showValue a s p,showValue (read? (Engine.root a s) p).join)

def pairs (doc input : Data) (paths : List Addr) := do
  let a ← (compile (withKeys host input) 10 doc).toOption
  let (t,_) ← (settle showValue a 4 [] "boot" (Commands.start a input) []).toOption
  return paths.map (cellPair a t)

def fields := contract_json% r#"{
  "type":"object","properties":{
    "s":{"type":"string","default":"D"},
    "rows":{"type":"array","items":{"type":["string","null"]}},
    "p":{"type":"object","properties":{"x":{"type":"string"}}}
  }}"#
def data := contract_json% r#"{"s":"","rows":["","",null],"p":{"x":""}}"#
def cells := pairs fields data [[],[.key "s"],[.key "p"],[.key "p",.key "x"],
  [.key "rows"],[.key "rows",.index 0],[.key "rows",.index 1],[.key "rows",.index 2]]
#eval cells
#guard cells == some [("object","object"),("\"\"","undefined"),("object","undefined"),
  ("\"\"","undefined"),("length=3","length=3"),("\"\"","undefined"),
  ("\"\"","undefined"),("null","null")]

def trim := contract_json% r#"{"type":"array","options":{"omitTrailingEmpty":true},
  "items":{"type":["string","null"]}}"#
#guard pairs trim (contract_json% r#"["","x","",null]"#) [[],[.index 0],[.index 2],[.index 3]]
  == some [("length=4","length=2"),("\"\"","undefined"),("\"\"","undefined"),("null","undefined")]

-- The guard sees the shortened suffix. A push appends after the
-- actual local extent, so the previous trailing slot becomes interior.
def lengths : Host := { host with active := fun d e => match e with
  | "../rows.length === 1" => some (fun r _ =>
    (positions (read? r [.key "rows"]).join).length == 1)
  | _ => host.active d e }

def trimGuard := run lengths 12 6
  (contract_json% r#"{"type":"object","properties":{
    "rows":{"type":"array","items":{"type":"string"},"options":{"omitTrailingEmpty":true}},
    "short":{"type":"number","default":7,"controls":{"active":"../rows.length === 1"}}}}"#)
  (contract_json% r#"{"initial":{"rows":["a",""]},"watch":["rows",["rows",1],"short"],
    "steps":[{"push":["rows","b"]}]}"#)
#eval IO.println (render trimGuard)
#guard settled trimGuard == some [["length=2","\"\"","7"],["length=3","\"\"","off"]]

def overrideDoc := contract_json% r#"{
  "type":"object","properties":{"p":{"type":"string","options":{"omitEmpty":true}}},
  "allOf":[{"properties":{"p":{"options":{"omitEmpty":false}}}}]}"#
#guard pairs overrideDoc (contract_json% r#"{"p":""}"#) [[.key "p"]] == some [("\"\"","\"\"")]

def extras := contract_json% r#"{"type":"object","properties":{"p":{"type":"object",
  "properties":{"x":{"type":"string"}}}}}"#
#guard pairs extras (contract_json% r#"{"p":{"x":"","extra":false}}"#)
  [[.key "p"],[.key "p",.key "extra"]] == some [("object","object"),("off","false")]

-- Use the full value channel for a single observation. This avoids
-- conflating non-numeric readings with absence in the example host.
def inspect (a : Model) (s : State) (p : Addr) :=
  let m := a.attached s.2
  let f := Tree.evaluator m s.1.1.shape
  let c := Tree.context m s.1.1
  let k := a.key p
  let g : Integrated.Plan Nat (Layout Site) Unit Unit (Engine.values Nat) :=
    { keys := f.keys, initialRule := f.initialRule, resolve := f.resolve, rule := f.rule
      publish := f.publish, live := f.live, fallback := f.fallback
      formula := fun _ _ => some (), expr := fun _ _ => ⟨[k],fun args => args.head?.join⟩
      handler := fun _ _ => some (), body := fun _ _ _ _ => [] }
  let u : Integrated.Memory Nat (Layout Site) Unit Unit (Engine.values Nat) :=
    ⟨c.raw,c.shape,c.held,fun _ => none,fun _ => none⟩
  let args := (Integrated.seenF g u k).map fun pair => pair.2.map showValue
  let self := (Integrated.seenH g u k).map fun pair => showValue pair.2
  let r := Integrated.observed g u (a.key [])
  (showValue (Engine.field a s p),showValue (Engine.publicField a s p),
    args,self,showValue (read? r p).join)

def parent := do
  let doc := contract_json% r#"{"type":"object","properties":{
    "p":{"type":"object","options":{"omitEmpty":false},"properties":{
      "x":{"type":"string","options":{"omitEmpty":true}}}}}}"#
  let input := contract_json% r#"{"p":{"x":""}}"#
  let a ← (compile (withKeys host input) 12 doc).toOption
  let (t,_) ← (settle showValue a 6 [] "boot" (Commands.start a input) []).toOption
  let p := [Step.key "p"]
  let x := [Step.key "x"]
  return (cellPair a t p, (Value.fields (Engine.field a t p)).has "x",cellPair a t (p ++ x))

#eval parent
#guard parent == some (("object","object"),false,("\"\"","undefined"))

-- Check membership independently of reading and length. An empty
-- slot has no binding, whereas null is a binding.
def slots (r : Raw Nat) : Option (List Bool) := do
  let .array a ← r | none
  return (List.finRange a.length).map a.domain.has

def containers := do
  let doc := contract_json% r#"{"type":"array","prefixItems":[
    {"type":"object"},{"type":"array"},{"type":"null"}]}"#
  let input := contract_json% r#"[{},[],null]"#
  let a ← (compile (withKeys host input) 12 doc).toOption
  let (t,_) ← (settle showValue a 6 [] "boot" (Commands.start a input) []).toOption
  return (slots (Engine.root a t),slots (Engine.field a t []),
    [0,1,2].map fun i => cellPair a t [.index i])

#eval containers
#guard containers == some (some [false,false,true],some [false,false,true],
  [("object","undefined"),("length=0","undefined"),("null","null")])

def empty4 := do
  let doc := contract_json% r#"{"type":"object","properties":{
    "rows":{"type":"array","items":{"type":"string"}}}}"#
  let input := contract_json% r#"{"rows":["a",""]}"#
  let a ← (compile (withKeys host input) 12 doc).toOption
  let (t,_) ← (settle showValue a 6 [] "boot" (Commands.start a input) []).toOption
  let (start,past) ← (Commands.submit a t doc input "set"
    (contract_json% r#"[["rows",0],""]"#)).toOption
  let (u,_) ← (settle showValue a 6 [] "set 1" start past).toOption
  let paths := [[Step.key "rows",.index 0],[.key "rows",.index 1]]
  return (inspect a t [.key "rows",.index 0],cellPair a u [.key "rows"],paths.map (inspect a u))

#eval empty4
#guard empty4 == some (("\"a\"","\"a\"",some ["\"a\""],some "\"a\"","\"a\""),
  ("length=2","length=2"),List.replicate 2
    ("\"\"","undefined",some ["undefined"],some "undefined","undefined"))

-- Compare deletion of a value with removal of a position.
def extent := do
  let doc := contract_json% r#"{"type":"array","items":{"type":"string"}}"#
  let input := contract_json% r#"["a",""]"#
  let a ← (compile (withKeys host input) 12 doc).toOption
  let (t,_) ← (settle showValue a 6 [] "boot" (Commands.start a input) []).toOption
  let step := fun s mode cmd => do
    let (start,past) ← (Commands.submit a s doc input mode cmd).toOption
    let (u,_) ← (settle showValue a 6 [] mode start past).toOption
    return u
  let u ← step t "set" (contract_json% r#"[[0],""]"#)
  let v ← step u "delete" (contract_json% r#"[[0]]"#)
  let w ← step v "remove" (contract_json% r#"[[],0]"#)
  return [t,u,v,w].map fun s => (cellPair a s [.index 0],slots (Engine.root a s))

#eval extent
#guard extent == some [(("\"a\"","\"a\""),some [true,false]),
  (("\"\"","undefined"),some [false,false]),(("undefined","undefined"),some [false,false]),
  (("\"\"","undefined"),some [false])]

end Checks.Blueprint.Contract.OutputChecks
