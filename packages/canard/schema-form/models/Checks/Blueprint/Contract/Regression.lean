import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

namespace Checks.Blueprint.Contract.Regression

open Services Scenario

-- Compare every displayed cell with the existing inline schema.
-- Its initial input explicitly supplies the two defaults of PriceByRef.
def explicitInput := contract_json% r#"{
  "initial":{"price":3,"quantity":2}, "watch":["price","quantity","total"],
  "steps":[{"merge":{"quantity":4}},{"overwrite":{"price":5,"quantity":2}}]
}"#

def script := contract_json% (include_str "PriceInputs.json")
def rows := (run host 4 2 price script).toOption

#guard rows.isSome && rows == (run host 4 2 plain explicitInput).toOption
#guard (rows.map fun xs => (xs.drop 2).map fun row => (row[4]?,row[7]?)) ==
  some [(some "undefined",some "false"),(some "6",some "true"),
    (some "6",some "false"),(some "12",some "true"),
    (some "undefined",some "false"),(some "10",some "true")]

#guard render (run host 4 0 price script) == "error boot wave limit 0"
#guard render (run host 0 2 price script) == "error boot structure limit 0"

-- An expression for an inactive occurrence is not a running subscription.
def activation := contract_json% r#"{
  "initial":{"on":0,"q":2},"watch":["on","q","cost"],
  "steps":[{"merge":{"on":1}},{"merge":{"q":3}}]
}"#

def costs := run host 4 2 costDoc activation
#guard (costs.toOption.map fun xs =>
    ((xs.drop 2).filter fun row => row[7]? == some "true").map fun row => row[4]?) ==
  some [some "off",some "20",some "30"]

#eval IO.println (render costs)

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form

-- A scalar guard can inspect its path before any visibility decision.
-- The reading of each ancestor still determines the next input.
theorem numberAt (a : Model) (d : Data) (p : Tree.Addr) (n : Nat)
    (within : p.length ≤ Commands.height d) :
    (read? (Commands.snapshot a d (some d.value)) p).join = some (.number n) ↔
      Wave.Schema.Field.read (a.base p)
        (Wave.Schema.Graph.Reading.inputAt a.base (fun _ => true) [] (some d.value) p) =
          some (.number n) := by
  unfold Commands.snapshot
  rw [← Nat.sub_add_cancel within, Wave.Schema.Graph.Reading.lookup, List.nil_append]
  cases Commands.height d - p.length with
  | zero => rfl
  | succ k =>
    simp only [Wave.Schema.Graph.Reading.compose, ite_true, Wave.Schema.Branch.read]
    cases Wave.Schema.Field.read (a.base p)
      (Wave.Schema.Graph.Reading.inputAt a.base (fun _ => true) [] (some d.value) p) with
    | none => simp
    | some v => cases v <;> simp

#print axioms numberAt

-- The same reference occurs under a prefix and the remaining items.
-- The numeric restriction on the prefix is local to that occurrence.
def kinds := contract_json% r##"{
  "$defs":{"both":{"type":["number","string"]}},
  "type":"array","prefixItems":[{"$ref":"#/$defs/both","allOf":[{"type":"number"}]}],
  "items":{"$ref":"#/$defs/both"}
}"##

def preview (doc input : Data) (ps : List Tree.Addr) := do
  let a ← (compile host 6 doc).toOption
  let view := Commands.snapshot a input (some input.value)
  return ps.map fun p => showValue (read? view p).join

#guard preview kinds (contract_json% r#"["1","1"]"#) [[.index 0],[.index 1]] ==
  some ["1","\"1\""]

-- Visibility and defaults cannot change which values the first guard
-- can inspect. A terminal and an extra key retain their own payloads.
def before := contract_json% r##"{
  "$defs":{"n":{"type":"number"}},
  "type":"object","properties":{
    "hidden":{"$ref":"#/$defs/n","controls":{"active":false}},
    "missing":{"type":"number","default":5},
    "rows":{"type":"array","items":{"properties":{"n":{"$ref":"#/$defs/n"}}}},
    "opaque":{"type":"array","options":{"terminal":true},"items":{"type":"number"}}
  }
}"##

#guard preview before
  (contract_json% r#"{"hidden":"1","rows":[{"n":"2"},{"n":"bad"}],"opaque":["3"],"extra":"4"}"#)
  [[.key "hidden"],[.key "missing"],[.key "rows",.index 0,.key "n"],
   [.key "rows",.index 1,.key "n"],[.key "opaque",.index 0],[.key "extra"]] ==
  some ["1","undefined","2","undefined","\"3\"","\"4\""]

-- A hidden declaration in a referenced item must not leak into its
-- parent's extras while evaluating the replacement's first structure.
def gatedItems := contract_json% r##"{
  "$defs":{"row":{"type":"object","properties":{
    "on":{"type":"number","controls":{"active":false}},
    "cost":{"type":"number","controls":{"active":"../on === 1"}}}}},
  "type":"array","items":{"$ref":"#/$defs/row"}
}"##

local instance : DecidableEq Step := Schema.eqStep

def replacing := do
  let compiled ← (compileInput host 5 gatedItems).toOption
  let a := compiled.program
  let d := contract_json% "[{}]"
  let t ← (Engine.boot a 3 (Commands.snapshot a d) (some d.value)).join
  let r := some (contract_json% r#"[{"on":1}]"#).value
  let rows := positions r
  let one := Replacement.replace a (fun _ => none) t rows
  let two := (ArrayInput.submit compiled t [] (positions t.1.1.root)
    (.overwrite (.array rows)) [(0,contract_json% r#"{"on":1}"#)]).1
  let probe := fun u =>
    let row := [Step.index 0]
    (Engine.live a u row, Engine.live a u [Step.index 0,.key "cost"],
      (Engine.numeric Nat).take (read? u.1.1.root [Step.index 0,.key "on"]).join,
      ((u.2 row).read "on").isNone)
  return (probe one,probe two)

theorem hiddenOnReplacement :
    replacing = some ((true,false,some 1,true),(true,false,some 1,true)) := by decide +kernel
#print axioms hiddenOnReplacement

def replacementInput := contract_json% r#"{
  "initial":[{}],"watch":[[0,"on"],[0,"cost"]],
  "steps":[{"set":[[],[{"on":1}]]}]
}"#
def replacementRows := run host 5 3 gatedItems replacementInput
#guard settled replacementRows == some [["off","off"],["off","off"]]
#eval IO.println (render replacementRows)

end Checks.Blueprint.Contract.Regression
