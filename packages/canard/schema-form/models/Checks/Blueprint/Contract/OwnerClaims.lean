import Checks.Blueprint.Contract.RowReading

namespace Checks.Blueprint.Contract.OwnerClaims
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Scenario
local instance : DecidableEq Step := Schema.eqStep

-- A conditional field replaces a parent-only component. Its first
-- formula result must remain writable when its source changes again.
def host : Host := {RowReading.host with
  derived := fun p e => match e with
    | "1" => some fun _ => ⟨[],fun _ => some 1⟩
    | "/on" => some fun _ => ⟨[Address.key [.key "on"]],fun vs => vs.head?.join⟩
    | "/next ? 20 : 10" => some fun _ =>
      ⟨[Address.key [.key "next"]],fun vs => some (if vs.head?.join == some 1 then 20 else 10)⟩
    | _ => RowReading.host.derived p e }

def doc := contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number","controls":{"derived":"1"}},
  "next":{"type":"number","controls":{"derived":"/on"}},
  "box":{"type":"object","allOf":[{"controls":{"active":"/on === 1"},
    "properties":{"sub":{"type":"number","controls":{"derived":"/next ? 20 : 10"}}}}]},
  "rows":{"type":"array","allOf":[{"controls":{"active":"/on === 1"},
    "items":{"type":"number","controls":{"derived":"/next ? 20 : 10"}}}]}}}"#

def entered := run host 40 8 doc (contract_json% r#"{
  "initial":{"box":{"sub":99},"rows":[99]},
  "watch":["on","next",["box","sub"],["rows",0]],"steps":[]}"#)
#eval IO.println (render entered)
#guard settled entered == some [["1","1","20","20"]]
#guard (entered.toOption.getD []).any fun r => (r.drop 4).take 2 == ["10","10"]

-- An insert moves the first row across the end of the old prefix.
-- At the new address a former extra is discarded, and a former
-- inactive original is admitted. Only the latter has entry priority.
def movedHost : Host := {host with
  active := fun p e => match e with
    | "len2" => some fun r q => (positions (read? r q).join).length == 2
    | "flag0" => some fun r _ => (Engine.numeric Nat).take (read? r [.key "flag"]).join == some 0
    | _ => host.active p e
  derived := fun p e => if e == "moved" then
    some fun _ => ⟨[Address.key [.key "rows",.index 1,.key "a"]],
       fun vs => vs.head?.join.map fun _ => 1⟩
    else host.derived p e
  inject := fun p => match p.getLast? with
    | some (.key "flag") => some fun _ v _ => if v == some 1 then
      [(Address.key [.key "rows",.index 1,.key "e"],some .null)] else []
    | some (.key "h") => some fun _ v _ => if v == some 77 then
      [(Address.key [.key "rows",.index 1,.key "h"],some (.number 999))] else []
    | _ => none
  permits := fun _ _ j => ["e","h"].any fun k =>
    j == Address.key [.key "rows",.index 1,.key k] }

def moved := run movedHost 40 8 (contract_json% r#"{"type":"object","properties":{
  "flag":{"type":"number","controls":{"derived":"moved"}},
  "rows":{"type":"array","prefixItems":[{"type":"object","properties":{
    "a":{"type":"number"},"h":{"type":"number","controls":{"active":false}}}}],
    "allOf":[{"controls":{"active":"len2"},"items":{"type":"object","properties":{
      "a":{"type":"number"},"h":{"type":"number"},
      "e":{"type":["object","null"],"properties":{
        "z":{"type":"number","default":5,"controls":{"active":"flag0"}}}}}}}]}}}"#)
  (contract_json% r#"{"initial":{"flag":0,"rows":[{"a":1,"h":77,"e":{}}]},
    "watch":["flag",["rows",1,"e"],["rows",1,"e","z"],["rows",1,"h"]],
    "steps":[{"insert":["rows",0,{"a":2}]}]}"#)
#eval IO.println (render moved)
#guard settled moved == some [["0","off","off","off"],["1","null","off","77"]]

-- A deactivated field cannot lend its ancestor's mark to a later extra.
def releaseHost : Host := {host with
  active := fun _ e => if e == "./mode === undefined" then
    some fun r _ => (read? r [.key "mode"]).join.isNone else none
  inject := fun ptr => if ptr == [.key "properties",.key "step"] then
    some fun _ v _ =>
      let put := fun k n => (Address.key [.key k],some (Value.number n))
      match v with
      | none => [put "mode" 1,put "step" 1]
      | some 1 => [put "o" 999,put "step" 2]
      | some 2 => [put "o" 888]
      | _ => []
    else none
  permits := fun _ _ _ => true }

def release := run releaseHost 40 8 (contract_json% r#"{"type":"object","properties":{
  "mode":{"type":"number"},"step":{"type":"number"}},
  "allOf":[{"controls":{"active":"./mode === undefined"},
    "properties":{"o":{"type":"object","properties":{"a":{"type":"number"}}}}}]}"#)
  (contract_json% r#"{"initial":{"o":{"a":1}},"watch":[[],"o"],"steps":[]}"#)
  (fun r => showValue (read? r [.key "o"]).join)
#eval IO.println (render release)
#guard settled release == some [["888","off"]]

end Checks.Blueprint.Contract.OwnerClaims
