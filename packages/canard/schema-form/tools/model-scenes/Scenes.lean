-- The scenes a schema-form engine is judged by. Run with Lake from `models/`.
-- Each scene prints the full settlement table and the public reading of every
-- watched path after each input. `scenes.json` holds the parsed output.
-- `permits` is always true, so every calculated write reaches its target.
import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

open Checks.Blueprint.Contract Checks.Blueprint.Contract.Services Checks.Blueprint.Contract.Scenario
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)
local instance : DecidableEq Step := Schema.eqStep

def key (name : String) := Address.key [.key name]
def rootIs (k : String) (n : Nat) : Gate := fun r _ => (Engine.numeric Nat).take (read? r [.key k]).join == some n
def hostIs (k : String) (n : Nat) : Gate := fun r p => (Engine.numeric Nat).take (read? r (p ++ [.key k])).join == some n
def absent (k : String) : Gate := fun r p => (((sibling p k).bind fun q => (read? r q).join)).isNone
def H : Host := {host with
  derived := fun d s => match s with
    | "../x" => some (unary "x" id)
    | "../y" => some (unary "y" id)
    | "../x + 1" => some (unary "x" (· + 1))
    | "../y + 1" => some (unary "y" (· + 1))
    | _ => host.derived d s
  active := fun d s => match s with
    | "/on === 1" => some (rootIs "on" 1)
    | "./mode === 1" => some (hostIs "mode" 1)
    | "../a === undefined" => some (absent "a")
    | "../b === undefined" => some (absent "b")
    | "../a === 1" => some (isOne "a")
    | "../s === ''" => some (fun r p => match (sibling p "s").bind fun q => (read? r q).join with | some (.string "") => true | _ => false)
    | "../s === undefined" => some (absent "s")
    | "../p === undefined" => some (absent "p")
    | _ => host.active d s
  permits := fun _ _ _ => true}

def V : Host := {H with validator := some (fun _ _ => some (fun r => match r with
  | some (.object o) => (o.read "s").isSome
  | _ => false))}

-- The table shows what an input component reads. Expressions, validation and the
-- form output see the public reading, so collect it from the same settled frames.
def publics (host : Host) (fuel limit : Nat) (doc script : Data) : Result Table := do
  let compiled ← compileInput (withKeys host script) fuel doc
  let a := compiled.program
  let some init := script.get "initial" | throw "missing initial"
  let some (.arr fields) := script.get "watch" | throw "expected watch list"
  let watch ← fields.mapM Commands.path
  let some (.arr steps) := script.get "steps" | throw "expected steps"
  let cells := fun (t : State) => watch.map fun p =>
    if Engine.live a t p then showValue (Engine.publicField a t p) else "off"
  let (start,_) ← settle showValue a limit watch "boot" (Commands.start a init) []
  let mut current := start
  let mut out := [cells start]
  for (cmd,_) in steps.zipIdx do
    let .obj [(mode,d)] := cmd | throw "expected one command"
    let (start,past) ← Commands.submit compiled current doc init mode d
    let (t,_) ← settle showValue a limit watch mode start past
    current := t
    out := cells t :: out
  return out.reverse

def scene (name : String) (host : Host) (limit : Nat) (doc script : Data) : IO Unit := do
  IO.println ("@@" ++ name ++ "\n" ++ render (run host 12 limit doc script))
  IO.println ("@public\n" ++ render (publics host 12 limit doc script))

#eval scene "return-keeps-calculated" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"q":{"type":"number"},"cost":{"type":"number","controls":{"active":"../on === 1","derived":"../q * 10"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"q":2},"watch":["on","q","cost"],"steps":[{"set":["on",0]},{"set":["q",3]},{"set":["on",1]}]}"##)

#eval scene "return-keeps-manual" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"q":{"type":"number"},"cost":{"type":"number","controls":{"active":"../on === 1","derived":"../q * 10"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"q":2},"watch":["on","q","cost"],"steps":[{"set":["cost",99]},{"set":["on",0]},{"set":["on",1]}]}"##)

#eval scene "overwrite-omits-calculated" H 8
  (contract_json% r##"{"type":"object","properties":{"price":{"type":"number"},"quantity":{"type":"number"},"total":{"type":"number","controls":{"derived":"../price * ../quantity"}}}}"##)
  (contract_json% r##"{"initial":{"price":3,"quantity":2},"watch":["price","quantity","total"],"steps":[{"overwrite":{"price":3,"quantity":2}}]}"##)

#eval scene "overwrite-supplies-calculated" H 8
  (contract_json% r##"{"type":"object","properties":{"price":{"type":"number"},"quantity":{"type":"number"},"total":{"type":"number","controls":{"derived":"../price * ../quantity"}}}}"##)
  (contract_json% r##"{"initial":{"price":3,"quantity":2},"watch":["price","quantity","total"],"steps":[{"overwrite":{"price":3,"quantity":2,"total":9}}]}"##)

#eval scene "entry-default-over-derived" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"q":{"type":"number"},"p":{"type":"number","default":3,"controls":{"active":"../on === 1","derived":"../q * 10"}}}}"##)
  (contract_json% r##"{"initial":{"on":0,"q":1},"watch":["on","q","p"],"steps":[{"set":["on",1]}]}"##)

#eval scene "entry-default-over-inject" ({H with inject := fun d => if d == [.key "properties",.key "go"] then some (fun _ v _ => match v with | some 1 => [(key "on",some (.number 1)),(key "count",some (.number 2))] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"go":{"type":"number"},"on":{"type":"number"},"count":{"type":"number","default":3,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"go":0,"on":0},"watch":["go","on","count"],"steps":[{"set":["go",1]}]}"##)

#eval scene "entry-input-over-inject" ({H with inject := fun d => if d == [.key "properties",.key "a"] then some (fun _ v _ => match v with | some n => [(key "p",some (.number (n+1)))] | none => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"a":{"type":"number"},"p":{"type":"number","controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"a":0,"p":7},"watch":["on","a","p"],"steps":[{"set":["on",0]},{"merge":{"on":1,"a":1,"p":5}}]}"##)

#eval scene "array-replace-default" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"qty":{"type":"number","default":5}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[{"qty":7}]},"watch":[["rows",0,"qty"]],"steps":[{"set":["rows",[{}]]}]}"##)

#eval scene "array-replace-calculated" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"q":{"type":"number"},"price":{"type":"number","controls":{"derived":"../q * 10"}}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[{"q":1}]},"watch":[["rows",0,"q"],["rows",0,"price"]],"steps":[{"set":["rows",[{"q":2,"price":7}]]}]}"##)

#eval scene "push-calculated" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"q":{"type":"number"},"price":{"type":"number","controls":{"derived":"../q * 10"}}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":[["rows",0,"q"],["rows",0,"price"]],"steps":[{"push":["rows",{"q":5,"price":7}]}]}"##)

#eval scene "inject-undefined-clears" ({H with inject := fun d => if d == [.key "properties",.key "a"] then some (fun _ v _ => match v with | some 1 => [(key "b",none)] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"a":{"type":"number"},"b":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"a":0,"b":4},"watch":["a","b"],"steps":[{"set":["a",1]}]}"##)

#eval scene "last-inject-only" ({H with inject := fun d => if d == [.key "properties",.key "a"] then some (fun _ v _ => match v with | some n => [(key "left",some (.number n))] | none => []) else if d == [.key "allOf",.index 0,.key "properties",.key "a"] then some (fun _ v _ => match v with | some n => [(key "right",some (.number n))] | none => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"a":{"type":"number"},"mode":{"type":"number"},"left":{"type":"number"},"right":{"type":"number"}},"allOf":[{"controls":{"active":"./mode === 1"},"properties":{"a":{}}}]}"##)
  (contract_json% r##"{"initial":{"a":1,"mode":1},"watch":["a","mode","left","right"],"steps":[{"set":["a",2]}]}"##)

#eval scene "inject-reads-wave-start" ({H with inject := fun d => if d == [.key "properties",.key "source"] then some (fun _ _ root => [(key "saved",some (.number ((root (key "twice")).getD 0)))]) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"source":{"type":"number"},"twice":{"type":"number","controls":{"derived":"../source * 2"}},"saved":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"source":1},"watch":["source","twice","saved"],"steps":[{"set":["source",5]}]}"##)

#eval scene "inject-on-intermediate" ({H with inject := fun d => if d == [.key "properties",.key "total"] then some (fun _ v _ => match v with | some 4 => [(key "seen",some (.number 1))] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"source":{"type":"number"},"twice":{"type":"number","controls":{"derived":"../source * 2"}},"total":{"type":"number","controls":{"derived":"../source + ../twice"}},"seen":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"source":1},"watch":["source","twice","total","seen"],"steps":[{"set":["source",2]}]}"##)

#eval scene "inject-over-derived" ({H with inject := fun d => if d == [.key "properties",.key "x"] then some (fun _ v _ => match v with | some 1 => [(key "t",some (.number 7))] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number"},"t":{"type":"number","controls":{"derived":"../x + 1"}}}}"##)
  (contract_json% r##"{"initial":{"x":0},"watch":["x","t"],"steps":[{"set":["x",1]}]}"##)

#eval scene "late-entry-default-over-inject" ({H with inject := fun d => if d == [.key "properties",.key "on"] then some (fun _ v _ => match v with | some 1 => [(key "p",some (.number 9))] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number"},"on":{"type":"number","controls":{"derived":"../x"}},"p":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"x":0},"watch":["x","on","p"],"steps":[{"set":["x",1]},{"set":["x",0]}]}"##)

#eval scene "clear-empty-string" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"s":{"type":"string","default":"d","controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"s":"p"},"watch":["on","s"],"steps":[{"set":["s",""]},{"delete":["s"]},{"set":["on",0]},{"set":["on",1]}]}"##)

#eval scene "rank-fragment-over-field" H 8
  (contract_json% r##"{"type":"object","properties":{"p":{"type":"number","default":1}},"allOf":[{"properties":{"p":{"default":2}}}]}"##)
  (contract_json% r##"{"initial":{},"watch":["p"],"steps":[]}"##)

#eval scene "kind-switch" H 8
  (contract_json% r##"{"type":"object","properties":{},"controls":{"discriminator":"kind"},"oneOf":[{"type":"object","properties":{"kind":{"type":"number","const":0},"v":{"type":"string","default":"x"}}},{"type":"object","properties":{"kind":{"type":"number","const":1},"v":{"type":"number","default":1}}}]}"##)
  (contract_json% r##"{"initial":{"kind":0},"watch":["kind","v"],"steps":[{"set":["v","abc"]},{"set":["kind",1]},{"set":["kind",0]}]}"##)

#eval scene "late-fragment-default" H 8
  (contract_json% r##"{"type":"object","properties":{"mode":{"type":"number","default":1},"p":{"type":"number"}},"allOf":[{"controls":{"active":"./mode === 1"},"properties":{"p":{"default":3}}}]}"##)
  (contract_json% r##"{"initial":{},"watch":["mode","p"],"steps":[{"set":["mode",0]},{"set":["mode",1]}]}"##)

#eval scene "array-appears-with-rows" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"rows":{"type":"array","controls":{"active":"/on === 1"},"items":{"type":"object","properties":{"k":{"type":"number","default":5},"m":{"type":"number"}}}}}}"##)
  (contract_json% r##"{"initial":{"on":0,"rows":[{"m":3}]},"watch":["on","rows",["rows",0,"k"],["rows",0,"m"]],"steps":[{"set":["on",1]}]}"##)

#eval scene "initial-protection" H 8
  (contract_json% r##"{"type":"object","properties":{"q":{"type":"number"},"price":{"type":"number","controls":{"derived":"../q * 10"}}}}"##)
  (contract_json% r##"{"initial":{"q":1,"price":9},"watch":["q","price"],"steps":[{"merge":{"q":2,"price":9}}]}"##)

#eval scene "cleared-field-returns" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"q":{"type":"number"},"cost":{"type":"number","controls":{"active":"../on === 1","derived":"../q * 10"}},"p":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"q":2},"watch":["on","cost","p"],"steps":[{"delete":["cost"]},{"delete":["p"]},{"set":["on",0]},{"set":["on",1]}]}"##)

#eval scene "new-row-hidden-child" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"rows":{"type":"array","items":{"type":"object","properties":{"k":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}}"##)
  (contract_json% r##"{"initial":{"on":0,"rows":[]},"watch":["on",["rows",0,"k"]],"steps":[{"push":["rows",{"k":9}]},{"set":["on",1]}]}"##)

#eval scene "replaced-row-hidden-child" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"rows":{"type":"array","items":{"type":"object","properties":{"k":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}}"##)
  (contract_json% r##"{"initial":{"on":0,"rows":[]},"watch":["on",["rows",0,"k"]],"steps":[{"set":["rows",[{"k":9}]]},{"set":["on",1]}]}"##)

#eval scene "initial-default-over-inject" ({H with inject := fun d => if d == [.key "properties",.key "a"] then some (fun _ v _ => match v with | some n => [(key "b",some (.number n))] | none => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"a":{"type":"number"},"b":{"type":"number","default":3}}}"##)
  (contract_json% r##"{"initial":{"a":1},"watch":["a","b"],"steps":[{"set":["a",2]}]}"##)

#eval scene "hidden-merge-nested" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"p":{"type":"object","properties":{"k":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}"##)
  (contract_json% r##"{"initial":{"on":0,"p":{}},"watch":["on",["p","k"]],"steps":[{"merge":{"p":{"k":9}}},{"set":["on",1]}]}"##)

#eval scene "inject-beyond-length" ({H with inject := fun d => if d == [.key "properties",.key "a"] then some (fun _ v _ => match v with | some 1 => [(Address.key [.key "rows",.index 1],some (.number 9))] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"a":{"type":"number"},"rows":{"type":"array","items":{"type":"number"}}}}"##)
  (contract_json% r##"{"initial":{"a":0,"rows":[4]},"watch":["a",["rows",0],["rows",1]],"steps":[{"set":["a",1]}]}"##)

#eval scene "activation-chain" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"a":{"type":"number","default":1,"controls":{"active":"../on === 1"}},"b":{"type":"number","default":6,"controls":{"active":"../a === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":0},"watch":["on","a","b"],"steps":[{"set":["on",1]}]}"##)

#eval scene "dependency-returns" ({H with inject := fun d => if d == [.key "properties",.key "q"] then some (fun _ v _ => match v with | some 5 => [(key "q",some (.number 1))] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"q":{"type":"number"},"cost":{"type":"number","controls":{"derived":"../q * 10"}}}}"##)
  (contract_json% r##"{"initial":{"q":1,"cost":99},"watch":["q","cost"],"steps":[{"set":["q",5]}]}"##)

#eval scene "active-field-and-fragment" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"mode":{"type":"number"},"p":{"type":"number","controls":{"active":"../on === 1"}}},"allOf":[{"properties":{"p":{"type":"number","controls":{"active":"../mode === 1"}}}}]}"##)
  (contract_json% r##"{"initial":{"on":0,"mode":0,"p":4},"watch":["on","mode","p"],"steps":[{"set":["on",1]},{"set":["mode",1]},{"set":["on",0]}]}"##)

#eval scene "active-fragment-without-guard" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"p":{"type":"number","controls":{"active":"../on === 1"}}},"allOf":[{"properties":{"p":{"type":"number","default":3}}}]}"##)
  (contract_json% r##"{"initial":{"on":0},"watch":["on","p"],"steps":[{"set":["on",1]}]}"##)

#eval scene "active-in-excluded-fragment" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"mode":{"type":"number"},"p":{"type":"number"}},"allOf":[{"controls":{"active":"./mode === 1"},"properties":{"p":{"type":"number","controls":{"active":"../on === 1"}}}}]}"##)
  (contract_json% r##"{"initial":{"on":0,"mode":0,"p":4},"watch":["on","mode","p"],"steps":[{"set":["mode",1]},{"set":["on",1]}]}"##)

#eval scene "active-reference-and-use" H 8
  (contract_json% r##"{"$defs":{"x":{"type":"number","controls":{"active":"../mode === 1"}}},"type":"object","properties":{"on":{"type":"number"},"mode":{"type":"number"},"p":{"$ref":"#/$defs/x","controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"mode":0,"p":4},"watch":["on","mode","p"],"steps":[{"set":["mode",1]}]}"##)

#eval scene "active-parent-and-field" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"mode":{"type":"number"},"p":{"type":"number","controls":{"active":"../on === 1"}}},"controls":{"fields":{"p":{"active":"./mode === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"mode":0,"p":4},"watch":["on","mode","p"],"steps":[{"set":["mode",1]}]}"##)

#eval scene "rank-oneof-before-allof" H 8
  (contract_json% r##"{"type":"object","controls":{"discriminator":"kind"},"oneOf":[{"properties":{"kind":{"type":"number","const":0},"p":{"type":"number","default":4}}}],"allOf":[{"properties":{"p":{"type":"number","default":3}}}],"properties":{"p":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"kind":0},"watch":["p"],"steps":[]}"##)

#eval scene "rank-allof-before-oneof" H 8
  (contract_json% r##"{"type":"object","controls":{"discriminator":"kind"},"properties":{"p":{"type":"number"}},"allOf":[{"properties":{"p":{"type":"number","default":3}}}],"oneOf":[{"properties":{"kind":{"type":"number","const":0},"p":{"type":"number","default":4}}}]}"##)
  (contract_json% r##"{"initial":{"kind":0},"watch":["p"],"steps":[]}"##)

#eval scene "rank-allof-order" H 8
  (contract_json% r##"{"type":"object","properties":{"p":{"type":"number","default":1}},"allOf":[{"properties":{"p":{"type":"number","default":2}}},{"properties":{"p":{"type":"number","default":3}}}]}"##)
  (contract_json% r##"{"initial":{},"watch":["p"],"steps":[]}"##)

#eval scene "rank-outer-over-inner" H 8
  (contract_json% r##"{"type":"object","properties":{"p":{"type":"number","default":1,"allOf":[{"default":5}]}},"allOf":[{"properties":{"p":{"type":"number","default":2}}}]}"##)
  (contract_json% r##"{"initial":{},"watch":["p"],"steps":[]}"##)

#eval scene "rank-inner-over-field" H 8
  (contract_json% r##"{"type":"object","properties":{"p":{"type":"number","default":1,"allOf":[{"default":5}]}}}"##)
  (contract_json% r##"{"initial":{},"watch":["p"],"steps":[]}"##)

#eval scene "rank-reference-use" H 8
  (contract_json% r##"{"$defs":{"x":{"type":"number","default":2}},"type":"object","properties":{"p":{"$ref":"#/$defs/x","default":3}}}"##)
  (contract_json% r##"{"initial":{},"watch":["p"],"steps":[]}"##)

#eval scene "rank-reference-fragment" H 8
  (contract_json% r##"{"$defs":{"x":{"type":"number","allOf":[{"default":2}]}},"type":"object","properties":{"p":{"$ref":"#/$defs/x","default":3}}}"##)
  (contract_json% r##"{"initial":{},"watch":["p"],"steps":[]}"##)

#eval scene "rank-anyof-over-oneof" H 8
  (contract_json% r##"{"type":"object","controls":{"discriminator":"kind"},"properties":{"p":{"type":"number"}},"anyOf":[{"properties":{"kind":{"type":"number","const":0},"p":{"type":"number","default":6}}}],"oneOf":[{"properties":{"kind":{"type":"number","const":0},"p":{"type":"number","default":4}}}]}"##)
  (contract_json% r##"{"initial":{"kind":0},"watch":["p"],"steps":[]}"##)

#eval scene "hidden-inject" ({H with inject := fun d => if d == [.key "properties",.key "zip"] then some (fun _ v _ => match v with | some 2 => [(key "bonus",some (.number 8))] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"zip":{"type":"number"},"bonus":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":0},"watch":["on","zip","bonus"],"steps":[{"set":["zip",2]},{"set":["on",1]}]}"##)

#eval scene "hidden-merge" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"zip":{"type":"number"},"bonus":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":0},"watch":["on","zip","bonus"],"steps":[{"merge":{"bonus":8}},{"set":["on",1]}]}"##)

#eval scene "frozen-inject" ({H with inject := fun d => if d == [.key "properties",.key "zip"] then some (fun _ v _ => match v with | some 2 => [(key "bonus",some (.number 8))] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"zip":{"type":"number"},"bonus":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"bonus":7},"watch":["on","zip","bonus"],"steps":[{"set":["on",0]},{"set":["zip",2]},{"set":["on",1]}]}"##)

#eval scene "frozen-merge" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"zip":{"type":"number"},"bonus":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"bonus":7},"watch":["on","zip","bonus"],"steps":[{"set":["on",0]},{"merge":{"bonus":8}},{"set":["on",1]}]}"##)

#eval scene "hidden-inject-through-parent" ({H with inject := fun d => if d == [.key "properties",.key "zip"] then some (fun _ v _ => match v with | some 2 => [(key "p",some (contract_json% r#"{"k":8}"#).value)] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"zip":{"type":"number"},"p":{"type":"object","properties":{"k":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}"##)
  (contract_json% r##"{"initial":{"on":0,"p":{}},"watch":["on","zip",["p","k"]],"steps":[{"set":["zip",2]},{"set":["on",1]}]}"##)

#eval scene "hidden-inject-then-open" ({H with inject := fun d => if d == [.key "properties",.key "zip"] then some (fun _ v _ => match v with | some 2 => [(key "bonus",some (.number 8)),(key "zip",some (.number 3))] | some 3 => [(key "on",some (.number 1))] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"zip":{"type":"number"},"on":{"type":"number"},"bonus":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":0},"watch":["on","zip","bonus"],"steps":[{"set":["zip",2]}]}"##)

#eval scene "frozen-clear" ({H with inject := fun d => if d == [.key "properties",.key "on"] then some (fun _ v _ => match v with | some 0 => [(key "p",none)] | _ => []) else none}) 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"p":{"type":"number","default":5,"controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"p":7},"watch":["on","p"],"steps":[{"set":["on",0]},{"set":["on",1]}]}"##)

#eval scene "limit-exclusive-fields" H 6
  (contract_json% r##"{"type":"object","properties":{"a":{"type":"number","controls":{"active":"../b === undefined"}},"b":{"type":"number","controls":{"active":"../a === undefined"}}}}"##)
  (contract_json% r##"{"initial":{"a":1,"b":2},"watch":["a","b"],"steps":[]}"##)

#eval scene "limit-copy-cycle before" H 6
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number","controls":{"derived":"../y"}},"y":{"type":"number","controls":{"derived":"../x"}},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"x":1,"y":1,"memo":0},"watch":["x","y","memo"],"steps":[]}"##)

#eval scene "limit-copy-cycle" H 6
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number","controls":{"derived":"../y"}},"y":{"type":"number","controls":{"derived":"../x"}},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"x":1,"y":1,"memo":0},"watch":["x","y","memo"],"steps":[{"merge":{"x":3,"y":4,"memo":9}}]}"##)

#eval scene "limit-derived-growth before" H 6
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number","controls":{"derived":"../y + 1"}},"y":{"type":"number","controls":{"derived":"../x + 1"}},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"x":1,"y":1,"memo":0},"watch":["x","y","memo"],"steps":[]}"##)

#eval scene "limit-derived-growth" H 6
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number","controls":{"derived":"../y + 1"}},"y":{"type":"number","controls":{"derived":"../x + 1"}},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"x":1,"y":1,"memo":0},"watch":["x","y","memo"],"steps":[{"merge":{"x":5,"memo":9}}]}"##)

#eval scene "limit-inject-growth before" ({H with inject := fun d => if d == [.key "properties",.key "a"] then some (fun _ v _ => match v with | some 0 => [] | some n => [(key "a",some (.number (n+1)))] | none => []) else none}) 6
  (contract_json% r##"{"type":"object","properties":{"a":{"type":"number"},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"a":0,"memo":0},"watch":["a","memo"],"steps":[]}"##)

#eval scene "limit-inject-growth" ({H with inject := fun d => if d == [.key "properties",.key "a"] then some (fun _ v _ => match v with | some 0 => [] | some n => [(key "a",some (.number (n+1)))] | none => []) else none}) 6
  (contract_json% r##"{"type":"object","properties":{"a":{"type":"number"},"memo":{"type":"number"}}}"##)
  (contract_json% r##"{"initial":{"a":0,"memo":0},"watch":["a","memo"],"steps":[{"merge":{"a":1,"memo":9}}]}"##)

#eval scene "omit-string-read-by-condition" H 8
  (contract_json% r##"{"type":"object","properties":{"s":{"type":"string"},"shown":{"type":"number","default":7,"controls":{"active":"../s === ''"}},"gone":{"type":"number","default":9,"controls":{"active":"../s === undefined"}}}}"##)
  (contract_json% r##"{"initial":{"s":"a"},"watch":["s","shown","gone"],"steps":[{"set":["s",""]}]}"##)

#eval scene "omit-empty-object" H 8
  (contract_json% r##"{"type":"object","properties":{"p":{"type":"object","properties":{"x":{"type":"string"}}},"none":{"type":"number","default":9,"controls":{"active":"../p === undefined"}}}}"##)
  (contract_json% r##"{"initial":{"p":{"x":"a"}},"watch":[["p","x"],"none"],"steps":[{"set":[["p","x"],""]}]}"##)

#eval scene "omit-keeps-default-out" H 8
  (contract_json% r##"{"type":"object","properties":{"s":{"type":"string","default":"D"},"gone":{"type":"number","default":9,"controls":{"active":"../s === undefined"}}}}"##)
  (contract_json% r##"{"initial":{"s":""},"watch":["s","gone"],"steps":[]}"##)

#eval scene "omit-array-items" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"string"}}}}"##)
  (contract_json% r##"{"initial":{"rows":["a",""]},"watch":[["rows",0],["rows",1]],"steps":[{"set":[["rows",0],""]}]}"##)

#eval scene "omit-string-returns" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"s":{"type":"string","default":"D","controls":{"active":"../on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"s":"a"},"watch":["on","s"],"steps":[{"set":["s",""]},{"set":["on",0]},{"set":["on",1]}]}"##)

#eval scene "omit-read-by-if" V 8
  (contract_json% r##"{"type":"object","properties":{"s":{"type":"string"}},"if":{"required":["s"]},"then":{"properties":{"q":{"type":"number","default":1}}},"else":{"properties":{"r":{"type":"number","default":2}}}}"##)
  (contract_json% r##"{"initial":{"s":"a"},"watch":["s","q","r"],"steps":[{"set":["s",""]}]}"##)

#eval scene "omit-empty-row" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"name":{"type":"string"},"age":{"type":"number"}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":["rows",["rows",0],["rows",0,"name"]],"steps":[{"push":["rows",{}]},{"set":[["rows",0,"name"],"a"]}]}"##)

#eval scene "omit-item-explicit" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"string","options":{"omitEmpty":true}}}}}"##)
  (contract_json% r##"{"initial":{"rows":["a",""]},"watch":["rows",["rows",0],["rows",1]],"steps":[{"set":[["rows",0],""]}]}"##)

#eval scene "omit-item-containers" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","prefixItems":[{"type":"object"},{"type":"array"},{"type":"object","options":{"omitEmpty":true}},{"type":"array","options":{"omitEmpty":true}}]}}}"##)
  (contract_json% r##"{"initial":{"rows":[{},[],{},[]]},"watch":["rows",["rows",0],["rows",1],["rows",2],["rows",3]],"steps":[]}"##)

#eval scene "omit-item-by-reference" H 8
  (contract_json% r##"{"type":"object","$defs":{"s":{"type":"string"}},"properties":{"p":{"$ref":"#/$defs/s"},"rows":{"type":"array","items":{"$ref":"#/$defs/s"}}}}"##)
  (contract_json% r##"{"initial":{"p":"","rows":[""]},"watch":["p","rows",["rows",0]],"steps":[]}"##)

#eval scene "trim-values" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":["string","null"]},"options":{"omitTrailingEmpty":true}}}}"##)
  (contract_json% r##"{"initial":{"rows":["","x","",null]},"watch":["rows",["rows",0],["rows",1],["rows",2],["rows",3]],"steps":[{"set":[["rows",3],"y"]}]}"##)

#eval scene "trim-empty-row" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"name":{"type":"string"}}},"options":{"omitTrailingEmpty":true}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":["rows",["rows",0],["rows",0,"name"]],"steps":[{"push":["rows",{}]},{"set":[["rows",0,"name"],"a"]},{"set":[["rows",0,"name"],""]}]}"##)

#eval scene "trim-then-push" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"string"},"options":{"omitTrailingEmpty":true}}}}"##)
  (contract_json% r##"{"initial":{"rows":["a",""]},"watch":["rows",["rows",0],["rows",1],["rows",2]],"steps":[{"push":["rows","b"]}]}"##)

#eval scene "push-without-value" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"name":{"type":"string"},"age":{"type":"number"}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":["rows",["rows",0],["rows",0,"name"]],"steps":[{"push":["rows"]}]}"##)

#eval scene "push-default-row" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","default":{},"properties":{"name":{"type":"string"}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":["rows",["rows",0],["rows",0,"name"]],"steps":[{"push":["rows"]}]}"##)

#eval scene "push-child-default" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"name":{"type":"string","default":"D"}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":["rows",["rows",0],["rows",0,"name"]],"steps":[{"push":["rows"]},{"push":["rows",{}]}]}"##)

#eval scene "insert-without-value" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"name":{"type":"string"},"age":{"type":"number"}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[{"name":"a"}]},"watch":["rows",["rows",0],["rows",0,"name"],["rows",1,"name"]],"steps":[{"insert":["rows",0]}]}"##)

#eval scene "push-array-item" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"array","items":{"type":"string"}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":["rows",["rows",0]],"steps":[{"push":["rows"]}]}"##)

#eval scene "push-string-item" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"string"}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":["rows",["rows",0]],"steps":[{"push":["rows"]}]}"##)

#eval scene "push-nullable-item" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":["object","null"],"properties":{"name":{"type":"string"}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":["rows",["rows",0],["rows",0,"name"]],"steps":[{"push":["rows"]},{"push":["rows",null]}]}"##)

#eval scene "push-union-item" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":["object","string"],"properties":{"name":{"type":"string"}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":["rows",["rows",0],["rows",0,"name"]],"steps":[{"push":["rows"]}]}"##)

#eval scene "push-narrowed-item" H 8
  (contract_json% r##"{"type":"object","$defs":{"row":{"type":["object","null"]}},"properties":{"rows":{"type":"array","items":{"$ref":"#/$defs/row","allOf":[{"type":["object","string"]}]}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":["rows",["rows",0]],"steps":[{"push":["rows"]}]}"##)

#eval scene "insert-before-vacancy" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"name":{"type":"string"},"age":{"type":"number"}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[{}]},"watch":["rows",["rows",0],["rows",1]],"steps":[{"delete":[["rows",0]]},{"insert":["rows",0]},{"remove":["rows",0]}]}"##)

#eval scene "child-cleared-in-vacancy" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"name":{"type":"string"}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[{}]},"watch":["rows",["rows",0],["rows",0,"name"]],"steps":[{"delete":[["rows",0]]},{"delete":[["rows",0,"name"]]}]}"##)

#eval scene "mismatched-object-item" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"name":{"type":"string"}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":["a",null]},"watch":["rows",["rows",0],["rows",1],["rows",0,"name"]],"steps":[{"set":[["rows",0,"name"],"b"]}]}"##)

#eval scene "absent-containers" H 8
  (contract_json% r##"{"type":"object","properties":{"o":{"type":"object","properties":{"x":{"type":"string"}}},"rows":{"type":"array","items":{"type":"string"}}}}"##)
  (contract_json% r##"{"initial":{},"steps":[{"set":[["o","x"],"a"]},{"delete":[["o","x"]]},{"set":["rows",[]]},{"merge":{"o":{}}},{"overwrite":{}}],"watch":[["o"],["o","x"],["rows"]]}"##)

#eval scene "late-default-absent-object" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"o":{"type":"object","properties":{"y":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}"##)
  (contract_json% r##"{"initial":{"on":0},"steps":[{"set":["on",1]},{"delete":["o"]},{"set":["on",0]},{"merge":{"on":1}}],"watch":[["on"],["o"],["o","y"]]}"##)

#eval scene "late-default-cleared-row" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"rows":{"type":"array","items":{"type":"object","properties":{"y":{"type":"number","default":5,"controls":{"active":"/on === 1"}}}}}}}"##)
  (contract_json% r##"{"initial":{"on":0,"rows":[{}]},"steps":[{"delete":[["rows",0]]},{"set":["on",1]},{"remove":["rows",0]},{"set":["on",0]},{"set":["on",1]}],"watch":[["on"],["rows"],["rows",0],["rows",0,"y"]]}"##)

#eval scene "tuple-default-keeps-length" H 8
  (contract_json% r##"{"type":"object","properties":{"pos":{"type":"array","prefixItems":[{"type":"string","default":"D"},{"type":"number"}]}}}"##)
  (contract_json% r##"{"initial":{"pos":[]},"steps":[{"push":["pos"]},{"set":["pos",[null,3]]},{"set":["pos",[]]}],"watch":[["pos"],["pos",0],["pos",1]]}"##)

#eval scene "new-row-fragment-value" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"mode":{"type":"number"}},"allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}}}}"##)
  (contract_json% r##"{"initial":{"rows":[]},"watch":["rows",["rows",0,"v"],["rows",1,"v"]],"steps":[{"push":["rows",{"mode":1,"v":3}]},{"insert":["rows",1,{"mode":1,"v":4}]},{"set":["rows",[{"mode":0}]]},{"set":["rows",[{"mode":1,"v":3},{"mode":1,"v":4}]]}]}"##)

#eval scene "fragment-by-default-value" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"mode":{"type":"number","default":1}},"allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}}}}"##)
  (contract_json% r##"{"initial":{"rows":[{"v":3}]},"watch":[["rows",0,"mode"],["rows",0,"v"],["rows",1,"v"]],"steps":[{"push":["rows",{"v":4}]}]}"##)

#eval scene "merge-before-calculated-gate" H 8
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number"},"on":{"type":"number","controls":{"derived":"../x"}},"p":{"type":"number","controls":{"active":"/on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"x":0},"watch":["x","on","p"],"steps":[{"merge":{"x":1,"p":3}}]}"##)

#eval scene "frozen-before-calculated-gate" H 8
  (contract_json% r##"{"type":"object","properties":{"x":{"type":"number"},"on":{"type":"number","controls":{"derived":"../x"}},"p":{"type":"number","controls":{"active":"/on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"x":1,"p":7},"watch":["x","on","p"],"steps":[{"set":["x",0]},{"merge":{"x":1,"p":3}}]}"##)

#eval scene "nested-new-rows" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"inner":{"type":"array","items":{"type":"object","properties":{"mode":{"type":"number"}},"allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}}}}}}}"##)
  (contract_json% r##"{"initial":{"rows":[{"inner":[]}]},"watch":[["rows"],["rows",0,"inner"],["rows",0,"inner",0,"v"],["rows",0,"inner",1,"v"],["rows",0,"inner",2,"v"]],"steps":[{"insert":["rows",0,{"inner":[{"mode":1,"v":3}]}]},{"set":["rows",[{"inner":[{"mode":1,"v":5},{"mode":1,"v":6}]}]]},{"merge":{"rows":[{"inner":[{"mode":0},{"mode":0},{"mode":1,"v":7}]}]}}]}"##)

#eval scene "array-hidden-while-written" H 8
  (contract_json% r##"{"type":"object","properties":{"on":{"type":"number"},"rows":{"type":"array","items":{"type":"number"},"controls":{"active":"/on === 1"}}}}"##)
  (contract_json% r##"{"initial":{"on":1,"rows":[2]},"watch":[["on"],["rows"],["rows",0]],"steps":[{"merge":{"on":0,"rows":[3]}},{"set":["on",1]},{"set":["on",0]},{"merge":{"rows":[4]}},{"set":["on",1]}]}"##)

#eval scene "row-edit-opens-fragment" H 8
  (contract_json% r##"{"type":"object","properties":{"rows":{"type":"array","items":{"type":"object","properties":{"mode":{"type":"number"}},"allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}}}}"##)
  (contract_json% r##"{"initial":{"rows":[{"mode":0,"v":3}]},"watch":[["rows",0,"mode"],["rows",0,"v"]],"steps":[{"set":[["rows",0,"mode"],1]},{"set":[["rows",0,"v"],8]},{"set":[["rows",0,"mode"],0]},{"set":[["rows",0,"mode"],1]}]}"##)
