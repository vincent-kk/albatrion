import Checks.Blueprint.Contract.Conditions

namespace Checks.Blueprint.Contract.Terminal

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Services
local instance : DecidableEq Step := Schema.eqStep

-- Compare the original owned by a field, the positional extra, the
-- public parent value, and a direct field read at the very same path.
def sample (doc : Data) : Option ((Bool × Option Nat × Option Nat) × Nat × Option Nat × Option Nat) := do
  let a ← (compile host 2 doc).toOption
  let t ← (Engine.boot a 2 id (some (contract_json% "[7]").value)).join
  let num := (Engine.numeric Nat).take
  let first := fun v => num (read? v [.index 0]).join
  let r := Engine.field a t []
  return ((Engine.live a t [.index 0],first t.1.1.root,num (t.2.slot [] 0)),
    (positions r).length,first r,num (Engine.field a t [.index 0]))

-- Child declarations remain legal at a terminal reference site.
def diagnostic (doc : Data) : Option String :=
  match compile host 4 doc with
  | .ok _ => none
  | .error message => some message

-- The same type syntax and errors apply with and without the flag.
private def typeCheck (ty : Data) (terminal : Bool) :=
  diagnostic (.obj ([("type",ty)] ++
    if terminal then [("options",.obj [("terminal",.bool true)])] else []))

#guard [false,true].all fun flag =>
  typeCheck (.arr [.str "object",.str "null"]) flag == none &&
  typeCheck (.arr [.str "array",.str "null"]) flag == none &&
  typeCheck (.str "number") flag == none &&
  typeCheck (.arr []) flag == some "# empty type list" &&
  typeCheck (.str "unknown") flag == some "# unsupported type"

#guard diagnostic (contract_json% r#"{"options":{"terminal":1}}"#) ==
  some "#/options expected boolean terminal"

#guard diagnostic (contract_json% r##"{
  "$defs":{"t":{"type":"array","options":{"terminal":true}},"alias":{"$ref":"#/$defs/t"}},
  "$ref":"#/$defs/alias","items":{"type":"number"}
}"##) == none

#guard diagnostic (contract_json% r##"{
  "$defs":{"t":{"type":"array","options":{"terminal":true}},"alias":{"$ref":"#/$defs/t"}},
  "$ref":"#/$defs/alias","default":[]
}"##) == none

def opaqueArray := contract_json% r#"{"type":"array","options":{"terminal":true},
  "items":{"type":"string"}}"#

theorem owned :
    sample (contract_json% r#"{"type":"array"}"#) = some ((false,none,some 7),1,some 7,none) ∧
    sample opaqueArray = some ((false,none,some 7),1,some 7,none) ∧
    sample (contract_json% r#"{"type":"array","items":{}}"#) =
      some ((true,some 7,none),1,some 7,some 7) ∧
    sample (contract_json% r#"{"type":"array","items":{"controls":{"active":false}}}"#) =
      some ((false,some 7,none),1,none,none) := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

#print axioms owned

def nested := contract_json% r#"{"type":"object","properties":{
  "rows":{"type":"array","options":{"terminal":true},"items":{"type":"object",
    "properties":{"x":{"type":"string"}}}}}}"#

def inside : Option (Option Nat × Bool × Bool × Bool) := do
  let a ← (compile host 2 nested).toOption
  let raw := (contract_json% r#"{"rows":[{"x":7}]}"#).value
  let t ← (Engine.boot a 2 id (some raw)).join
  let p := [.key "rows"]
  let q := p ++ [.index 0]
  let k := q ++ [.key "x"]
  return ((Engine.numeric Nat).take (read? (Engine.field a t p) [.index 0,.key "x"]).join,
    Engine.live a t q,Engine.live a t k,(Engine.field a t k).isNone)

theorem throughParent : inside = some (some 7,false,false,true) := by decide +kernel
#print axioms throughParent

open Scenario

def showArray : Tree.Raw Nat → String
  | some (.array a) => "[" ++ String.intercalate "," (a.items.map showValue) ++ "]"
  | other => showValue other

-- Neither terminal site repeats the type provided by its reference or part.
def nullable := contract_json% r##"{"type":"object",
  "$defs":{"box":{"type":["object","null"],"properties":{"a":{"type":"number"}}}},
  "properties":{
    "box":{"$ref":"#/$defs/box","options":{"terminal":true}},
    "rows":{"allOf":[{"type":["array","null"],"items":{"type":"number"}}],
      "options":{"terminal":true}}}}"##

def nullableTable := run host 10 4 nullable (contract_json% r#"{
  "initial":{"box":{"a":7},"rows":[9]},
  "watch":["box",["box","a"],"rows",["rows",0]],
  "steps":[{"set":["box",null]},{"set":["rows",null]}]}"#) showArray
#eval IO.println (render nullableTable)
#guard settled nullableTable == some [["object","off","[9]","off"],
  ["null","off","[9]","off"],["null","off","null","off"]]

-- The same terminal may be provided by a fragment, a reference, or
-- another declaration at the same data path. Keep the empty string in
-- the owner. No local reading or public child field exists.
def objectCheck (doc : Data) : Option (Bool × Bool × Option String × Option String) := do
  let init := contract_json% r#"{"box":{"a":""}}"#
  let a ← (compile host 10 doc).toOption
  let t ← (Engine.boot a 4 (Commands.snapshot a init) (some init.value)).join
  let p := [Step.key "box",Step.key "a"]
  let str := fun r => match r with | some (Value.string v : Value Nat) => some v | _ => none
  return (Engine.live a t p,(Engine.publicField a t p).isSome,
    str (read? (Engine.root a t) p).join,
    str ((t.2 [.key "box"]).read "a"))

def directRef := contract_json% r##"{
  "$defs":{"t":{"type":"object","options":{"terminal":true}}},
  "type":"object","properties":{"box":{"$ref":"#/$defs/t",
    "properties":{"a":{"type":"number","default":5},"s":{"type":"string"}}}}
}"##

def throughPart := contract_json% r#"{"type":"object","properties":{
  "box":{"type":"object","properties":{"a":{"type":"string","options":{"omitEmpty":true}}},
    "allOf":[{"type":"object","options":{"terminal":true}}]}}}"#

def samePath := contract_json% r#"{"type":"object","properties":{
  "box":{"type":"object","properties":{"a":{"type":"string"}}}},
  "allOf":[{"properties":{"box":{"type":"object","options":{"terminal":true}}}}]}"#

def aliasPart := contract_json% r##"{"type":"object",
  "$defs":{"t":{"type":"object","options":{"terminal":true}}},
  "properties":{"box":{"type":"object","allOf":[{"$ref":"#/$defs/t"},
    {"properties":{"a":{"type":"string"}}}]}}}"##

theorem combined :
    objectCheck directRef = some (false,false,some "",some "") ∧
    objectCheck throughPart = some (false,false,some "",some "") ∧
    objectCheck samePath = some (false,false,some "",some "") ∧
    objectCheck aliasPart = some (false,false,some "",some "") := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

#print axioms combined

def partArray := contract_json% r#"{"type":"object","properties":{
  "rows":{"type":"array","options":{"omitTrailingEmpty":true},
    "items":{"type":"string","options":{"omitEmpty":true}},
    "allOf":[{"type":"array","options":{"terminal":true}}]}}}"#

def partTable := run host 10 4 partArray (contract_json% r#"{
  "initial":{"rows":[""]},"watch":["rows",["rows",0]],"steps":[]}"#) showArray
#eval IO.println (render partTable)
#guard settled partTable == some [["[\"\"]","off"]]

-- The plugin receives the original document. This binding witnesses
-- the child schema and checks the single condition in this example.
def terminalSchema := contract_json% r#"{"type":"object",
  "properties":{"box":{"type":"object","options":{"terminal":true},
    "properties":{"a":{"type":"number"}}}},
  "if":{"properties":{"box":{"properties":{"a":{"const":7}}}}},
  "then":{"properties":{"ok":{"type":"number","default":1}}}}"#

def witness : Validator := fun doc p => do
  let some (.str "number") := (doc.index []).lookup
    [.key "properties",.key "box",.key "properties",.key "a",.key "type"] | none
  let some (.num n) := (doc.index []).lookup (p ++
    [.key "properties",.key "box",.key "properties",.key "a",.key "const"]) | none
  return fun v => (Engine.numeric Nat).take (read? v [.key "box",.key "a"]).join == some n

def checked := run {host with validator := some witness} 10 4 terminalSchema (contract_json% r#"{
  "initial":{"box":{"a":7}},"watch":["box",["box","a"],"ok"],
  "steps":[{"merge":{"box":{"a":8}}}]}"#)
#eval IO.println (render checked)
#guard settled checked == some [["object","off","1"],["object","off","off"]]

-- An unassigned slot and a frozen field use different originals.
def switchDoc := contract_json% r#"{
  "type":"object","properties":{
    "on":{"type":"number"},
    "x":{"type":"number","default":3,"controls":{"active":"../on === 1"}},
    "rows":{"type":"array"}
  },
  "if":{"type":"object","required":["on"],"properties":{"on":{"const":1}}},
  "then":{"properties":{"rows":{"prefixItems":[{"type":"number","default":5}]}}}
}"#

def switches := contract_json% r#"{
  "initial":{"on":0,"x":8,"rows":[7]},"watch":["on","x","rows",["rows",0]],
  "steps":[{"set":["on",1]},{"set":[["rows",0],9]},{"set":["on",0]},
    {"set":["on",1]},{"reset":true}]
}"#

def report := run Conditions.plugged 5 3 switchDoc switches showArray
#eval IO.println (render report)
#guard settled report == some [["0","off","[7]","off"],["1","8","[5]","5"],
  ["1","8","[9]","9"],["0","off","[undefined]","off"],["1","8","[9]","9"],
  ["0","off","[7]","off"]]

def edits := contract_json% r#"{
  "initial":[7],"watch":[[],[0]],"steps":[{"push":[[]]},{"insert":[[],0,3]},
    {"remove":[[],0]},{"pop":[[]]},{"clear":[[]]},{"push":[[]]},
    {"set":[[],[4,6]]},{"reset":true}]
}"#

def terminalRows := run host 1 2 opaqueArray edits showArray
def prefixRows := run host 2 2
  (contract_json% r#"{"type":"array","prefixItems":[{"type":"number"}]}"#) edits showArray

def expected := ["[7]","[7,undefined]","[3,7,undefined]","[7,undefined]",
  "[7]","[]","[undefined]","[4,6]","[7]"]
#guard settled terminalRows == some (expected.map fun v => [v,"off"])
#guard settled prefixRows == some (expected.zipWith (fun v f => [v,f])
  ["7","7","3","7","7","off","undefined","4","7"])

#eval IO.println (render terminalRows)
#eval IO.println (render prefixRows)

-- An unrelated push must not reveal the old original of a field.
def hiddenRows := run Conditions.plugged 5 3 switchDoc (contract_json% r#"{
  "initial":{"on":1,"rows":[9]},"watch":["rows",["rows",0]],
  "steps":[{"set":["on",0]},{"push":["rows",4]},{"set":["on",1]}]
}"#) showArray

#guard settled hiddenRows == some [["[9]","9"],["[undefined]","off"],
  ["[undefined,4]","off"],["[9,4]","9"]]
#eval IO.println (render hiddenRows)

def gated : Option (Bool × Option Nat × Option Nat) := do
  let a ← (compile host 3 switchDoc).toOption
  let init ← switches.get "initial"
  let s ← (Engine.boot a 3 id (some init.value)).join
  let get := fun r => (Engine.numeric Nat).take (read? r [.key "x"]).join
  return (Engine.live a s [.key "x"],get s.1.1.root,get (Engine.root a s))

theorem frozenAtBoot : gated = some (false,some 8,none) := by decide +kernel
#print axioms frozenAtBoot

def nestedGate := run host 5 3 (contract_json% r#"{
  "type":"object","properties":{
    "on":{"type":"number"},
    "p":{"type":"object","controls":{"active":"../on === 1"},
      "properties":{"x":{"type":"number","default":3}}}
  }
}"#) (contract_json% r#"{
  "initial":{"on":0,"p":{"x":8}},"watch":["on","p",["p","x"]],
  "steps":[{"set":["on",1]}]
}"#)
#guard settled nestedGate == some [["0","off","off"],["1","object","8"]]
#eval IO.println (render nestedGate)

end Checks.Blueprint.Contract.Terminal
