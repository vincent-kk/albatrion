import Checks.Blueprint.Contract.Bind
import Checks.Schema.Field

namespace Checks.Blueprint.Contract.Services

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)

local instance : DecidableEq Step := Schema.eqStep

-- A small binding dictionary for existing scene strings. The host may
-- supply its own compiler. Resolve sibling names at the use site.
def sibling (p : Addr) (k : String) := Reference.relative 1 [.key k] p

def unary (k : String) (f : Nat → Nat) : Expression := fun p =>
  ⟨((sibling p k).map Address.key).toList,fun xs => xs.head?.join.map f⟩

def binary (x y : String) (f : Nat → Nat → Nat) : Expression := fun p =>
  let args := [x,y].filterMap fun k => (sibling p k).map Address.key
  ⟨args,fun xs => match xs with
    | [some a,some b] => some (f a b)
    | _ => none⟩

def isOne (k : String) : Gate := fun r p =>
  let flag := (sibling p k).bind fun q => (read? r q).join
  (Engine.numeric Nat).take flag == some 1

def host : Host where
  base := fun _ => Checks.Schema.Field.numeric
  derived := fun _ s => match s with
    | "../price * ../quantity" => some (binary "price" "quantity" (· * ·))
    | "../q * 10" => some (unary "q" (· * 10))
    | "../price" => some (unary "price" id)
    | "../source * 2" => some (unary "source" (· * 2))
    | "../twice + 1" => some (unary "twice" (· + 1))
    | "../source + ../twice" => some (binary "source" "twice" (· + ·))
    | _ => none
  active := fun _ s => match s with
    | "../on === 1" => some (isOne "on")
    | "../mode === 1" => some (isOne "mode")
    | "./on === 1" => some (fun r p =>
        (Engine.numeric Nat).take (read? r (p ++ [.key "on"])).join == some 1)
    | _ => none

def price := contract_json% (include_str "PriceByRef.json")
def costDoc := contract_json% (include_str "../../Scenes/Cost.json")
def plain := contract_json% (include_str "../../Scenes/PriceTotal.json")

def quick : Option Nat := do
  let a ← (compile host 4 price).toOption
  let t ← (Engine.boot a 2 id (some (.object Object.empty))).join
  (Engine.numeric Nat).take (Engine.field a t [.key "total"])

theorem boot : quick = some 6 := by decide +kernel
#print axioms boot
-- An unbound declaration must not quietly turn into an ordinary field.
theorem missing :
    (match compile {host with derived := fun _ _ => none} 4 price with
      | .ok _ => ""
      | .error e => e) = "#/$defs/product/controls/derived no host binding" := by
  decide +kernel

def reused := contract_json% r##"{
  "$defs": {"line": {"$ref":"#/$defs/item"},
    "item": {"type":"object","properties":{
      "price":{"type":"number"},"quantity":{"type":"number"},
      "total":{"type":"number","controls":{"derived":"../price * ../quantity"}}
    }}},
  "type":"object","properties":{"left":{"$ref":"#/$defs/line"},"right":{"$ref":"#/$defs/line"}}
}"##

-- Same provider, different data addresses and subscriptions.
def sources (a : Model) (k : String) : Option (Addr × List Addr) := do
  let p := [.key k, .key "total"]
  let x := a.graph.table (some (.object Object.empty)) a.fuel
  let d ← (a.frame x).formula x (a.key p)
  return (d,((a.expr (a.key p) d).sources.map a.addr))

theorem occurrences :
    let d : Addr := [.key "$defs",.key "item",.key "properties",.key "total"]
    let expected := fun s => some (d,([[.key s,.key "price"],[.key s,.key "quantity"]] : List Addr))
    (compile host 9 reused).toOption.map (fun a => (sources a "left",sources a "right")) =
      some (expected "left",expected "right") := by
  decide +kernel

def onCost (n : Nat) : Option Bool := do
  let a ← (compile host 4 costDoc).toOption
  let v := some (Value.object (Object.empty.write "on" (some (.number n))))
  let x ← a.graph.table v 4
  return (Schema.atSite (some x) [.key "cost"]).isSome

theorem active : onCost 0 = some false ∧ onCost 1 = some true := by decide +kernel

-- A JS function address lives outside the serializable document.
-- This test host emits a pre-bound sibling key and grants only that edge.
def hook : Host := {host with
  inject := fun d => if d = [.key "properties",.key "source"] then
    some (fun p v _ => ((sibling p "copy").map
      (fun q => (Address.key q,v.map Value.number))).toList) else none
  permits := fun _ k j => k == Address.key [.key "source"] && j == Address.key [.key "copy"]}

def hooked := contract_json% r#"{"type":"object","properties":{
  "source":{"type":"number"},"copy":{"type":"number"}}}"#

def copied (h : Host) : Option (Option Nat) := do
  let a ← (compile h 3 hooked).toOption
  let t ← (Engine.boot a 2 id (some (.object (Object.empty.write "source" (some (.number 7)))))).join
  return (Engine.numeric Nat).take (Engine.field a t [.key "copy"])

theorem sidecar : copied hook = some (some 7) ∧ copied host = some none := by decide +kernel

#print axioms missing
#print axioms occurrences
#print axioms active
#print axioms sidecar

end Checks.Blueprint.Contract.Services
