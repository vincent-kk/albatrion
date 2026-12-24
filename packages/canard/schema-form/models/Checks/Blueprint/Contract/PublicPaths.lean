import Checks.Blueprint.Contract.Services
import Checks.Blueprint.Contract.Scenario

namespace Checks.Blueprint.Contract.PublicPaths
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Scenario
local instance : DecidableEq Step := Schema.eqStep

def host : Host := {Services.host with
  active := fun p e => match e with
    | "../m === 1" => some (Services.isOne "m")
    | "../p === 3" => some fun r atp =>
      (Engine.numeric Nat).take ((Services.sibling atp "p").bind fun q => (read? r q).join) == some 3
    | "/d === 2" => some fun r _ =>
      (Engine.numeric Nat).take (read? r [.key "d"]).join == some 2
    | _ => Services.host.active p e
  derived := fun p e => match e with
    | "../m + 1" => some (Services.unary "m" (· + 1))
    | "../p + 1" => some (Services.unary "p" (· + 1))
    | "../box/m + 1" => some fun _ =>
      ⟨[Address.key [.key "box",.key "m"]],fun xs => xs.head?.join.map (· + 1)⟩
    | _ => Services.host.derived p e }

-- Include the root reading in the table. An off path can still have a
-- public value. Every example keeps its root output options at identity.
def display (r : Tree.Raw Nat) : String :=
  match r with
  | some (.object o) => "{" ++ String.intercalate "," (["on","m","p","q","d","x","saved"].filterMap
      fun k => (o.read k).map fun v => k ++ "=" ++ showValue (some v)) ++ "}"
  | _ => showValue r

def doc := contract_json% r#"{"type":"object","properties":{
  "q":{"type":"number","controls":{"active":"../m === 1"}},
  "d":{"type":"number","controls":{"derived":"../m + 1"}}}}"#

def script := contract_json% r#"{"initial":{"m":1,"q":5},
  "watch":[[],"m","q","d"],"steps":[{"merge":{"m":4}}]}"#

def extra := run host 40 8 doc script display
def text := run host 40 8 doc (contract_json% r#"{"initial":{"m":"1","q":5},
  "watch":[[],"m","q","d"],"steps":[]}"#) display
def dormant := run host 40 8 (contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"p":{"type":"number","controls":{"active":"../on === 1"}},
  "q":{"type":"number","controls":{"active":"../p === 3"}},
  "d":{"type":"number","controls":{"derived":"../p + 1"}}}}"#)
  (contract_json% r#"{"initial":{"on":0,"q":5},"watch":[[],"p","q","d"],
     "steps":[{"merge":{"p":3}},{"set":["on",1]}]}"#) display
def collisionDoc := (contract_json% r#"{"type":"object","properties":{
  "d":{"type":"number","controls":{"derived":"../m + 1"}}},
  "allOf":[{"controls":{"active":"/d === 2"},"properties":{"m":{"type":"number"}}}]}"#)
def collisionInput := (contract_json% r#"{"initial":{"m":1},"watch":[[],"m","d"],"steps":[]}"#)
def collision := run host 40 8 collisionDoc collisionInput display

def injectHost : Host := {host with
  inject := fun p => if p == [.key "properties",.key "x"] then
    some fun _ _ root => [(Address.key [.key "saved"],(root (Address.key [.key "m"])).map Value.number)]
    else none
  permits := fun _ _ _ => true }
def injected := run injectHost 40 8 (contract_json% r#"{"type":"object","properties":{
  "x":{"type":"number"},"saved":{"type":"number"}}}"#)
  (contract_json% r#"{"initial":{"m":1,"x":1},"watch":[[],"m","x","saved"],
    "steps":[{"merge":{"m":4}},{"set":["x",2]}]}"#) display

def terminal := run host 40 8 (contract_json% r#"{"type":"object","properties":{
  "box":{"type":"object","options":{"terminal":true},"properties":{"m":{"type":"number"}}},
  "d":{"type":"number","controls":{"derived":"../box/m + 1"}}}}"#)
  (contract_json% r#"{"initial":{"box":{"m":1}},"watch":[["box","m"],"d"],
    "steps":[{"merge":{"box":{"m":4}}}]}"#)

#eval IO.println (render extra)
#eval IO.println (render dormant)
#eval IO.println (render collision)
#eval IO.println (render text)
#eval IO.println (render injected)
#eval IO.println (render terminal)

-- An inactive field's stored original never supplies a public argument.
def frozen := run host 40 8 (contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"p":{"type":"number","controls":{"active":"../on === 1"}},
  "d":{"type":"number","controls":{"derived":"../p + 1"}}}}"#)
  (contract_json% r#"{"initial":{"on":0,"p":7},"watch":[[],"p","d"],
    "steps":[{"set":["on",1]}]}"#) display
#eval IO.println (render frozen)
#guard settled frozen == some [
  ["{on=0}","off","undefined"],["{on=1,p=7,d=8}","7","8"]]

-- Root lookup inside an injection adds no dependency on the lookup key.
#guard ((injected.toOption.getD []).filter fun r => r.head? == some "merge 1") ==
  [["merge 1","0","{m=4,x=1,saved=1}","off","1","1","-","-","true"]]

-- Field lookup, public value lookup and numeric observation at one path.
def inspect : Result (List String) := do
  let input := contract_json% r#"{"m":"1","q":5}"#
  let a ← compile (withKeys host input) 40 doc
  let (t,_) ← settle showValue a 8 [] "boot" (Commands.start a input) []
  let k := a.key [.key "m"]
  let model := a.attached t.2
  let f := Tree.evaluator model t.1.1.shape
  let u := Tree.context model t.1.1
  return [showValue (Engine.publicField a t [.key "m"]),
    showValue ((Engine.values Nat).take (f.publish u.shape u.raw k (Integrated.read f u.shape u.raw k))),
    showValue ((Integrated.observed f u k).map Value.number)]

#guard inspect.toOption == some ["undefined","\"1\"","undefined"]

-- Check the wave after the fragment takes m. The expression runs
-- with an absent argument, so the old result survives without a write.
def disappears := do
  let a ← compile (withKeys host collisionInput) 40 collisionDoc
  let some t := Commands.start a (contract_json% r#"{"m":1}"#) | throw "boot"
  let next := a.wave t
  let m := a.attached next.2
  return Integrated.evaluateDerived (Tree.evaluator m next.1.1.shape)
    (Tree.context m next.1.1) (a.key [.key "d"])

#guard disappears.toOption == some (some none)

#guard settled extra == some [
  ["{m=1,q=5,d=2}","off","5","2"],["{m=4,d=5}","off","off","5"]]
#guard settled dormant == some [
  ["{on=0}","off","off","undefined"],["{on=0,p=3,q=5,d=4}","off","5","4"],
  ["{on=1,d=4}","undefined","off","4"]]
#guard settled collision == some [["{d=2}","undefined","2"]]
#guard settled text == some [["{m=\"1\"}","off","off","undefined"]]
#guard settled injected == some [
  ["{m=1,x=1,saved=1}","off","1","1"],["{m=4,x=1,saved=1}","off","1","1"],
  ["{m=4,x=2,saved=4}","off","2","4"]]
#guard settled terminal == some [["off","2"],["off","5"]]

end Checks.Blueprint.Contract.PublicPaths
