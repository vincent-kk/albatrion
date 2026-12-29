import Checks.Blueprint.Contract.Alternatives
import Checks.Blueprint.Contract.GroupLaws

namespace Checks.Blueprint.Contract.OwnAlternatives
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form Scenario

def inputs := contract_json% (include_str "OwnAlternatives.json")

def runOne (s : Data) : Result Table := do
  let some doc := s.get "schema" | throw "missing schema"
  let some value := s.get "initial" | throw "missing initial"
  let some steps := s.get "steps" | throw "missing steps"
  let watch := contract_json% r#"["a","p",["p","x"],["p",0],"r",["r",0],["r",1]]"#
  run (Alternatives.bindings s) 40 8 doc (.obj [("initial",value),("steps",steps),("watch",watch)])

-- Assert successful edits as well as readings. A missing child and a
-- vacant position are distinct, even when the enclosing JSON looks alike.
def expected (id : String) (t : Table) : Bool := Id.run do
  let some rows := settled (.ok t) | return false
  let col := fun (i : Nat) => rows.filterMap (·[i]?)
  let p := col 1
  return match id with
    | "T1" => p == ["\"t\"","\"u\"","null"]
    | "T2" => p == ["null","\"u\""]
    | "T3" => p == ["3","null","4"]
    | "T4" | "T6" | "T8" => p == ["\"t\"","4"]
    | "T5" | "T9" => p == ["4","5"]
    | "T7" => p == ["undefined","undefined"]
    | "T10" => p == ["\"t\"","null","4"]
    | "T11" | "T12" | "T13" => p == ["\"t\"","null"]
    | "T14" => p == ["undefined","null","undefined"]
    | "T15" => p == ["undefined","\"t\"","undefined"]
    | "T16" => col 4 == List.replicate 3 "length=2" &&
        col 5 == ["\"t\"","null","null"] && col 6 == ["null","null","\"u\""]
    | "T17" => p == ["object","object","null"] && col 2 == ["3","4","off"]
    | "T18" => p == ["length=1","length=1","null"] && col 3 == ["3","4","off"]
    | "T19" => p == List.replicate 3 "undefined"
    | "T20" => p == ["\"t\"","undefined","\"t\""]
    | _ => false

#eval show IO Unit from do
  let .arr specs := inputs | throw (IO.userError "expected cases")
  let mut ids := []
  for s in specs do
    let some (.str name) := s.get "name" | throw (IO.userError "missing name")
    let some id := (name.splitOn " ").head? | throw (IO.userError "missing case ID")
    ids := id :: ids
    let t := runOne s
    IO.println ("## " ++ name ++ "\n" ++ render t)
    unless t.toOption.any (expected id) do throw (IO.userError name)
  unless ids.eraseDups.length == 20 && ids.length == 20 do throw (IO.userError "expected 20 cases")

def probe (doc script : Data) :=
  settled (run (Alternatives.bindings (.obj [])) 40 8 doc script)

-- T19 with null distinguishes an empty intersection from allowing only null.
#guard probe (contract_json% r#"{"properties":{"a":{},"p":{"type":["string","null"],
  "anyOf":[{"type":"string","controls":{"active":"../a === 1"}},{"type":"null"}]}}}"#)
  (contract_json% r#"{"initial":{"a":1,"p":null},"steps":[{"set":["a",2]},{"set":["a",1]}],
    "watch":["p"]}"#) == some [["undefined"],["null"],["undefined"]]

-- Selected arms intersect even when both succeed. No selected or open
-- arm leaves the field's own constraint intact.
#guard probe (contract_json% r#"{"properties":{"a":{},"p":{"type":"string",
  "oneOf":[{"type":"string","controls":{"active":"../a === 1"}},
           {"type":"number","controls":{"active":"../a === 1"}}]}}}"#)
  (contract_json% r#"{"initial":{"a":1,"p":"t"},"steps":[{"set":["a",3]}],
    "watch":["p"]}"#) == some [["undefined"],["\"t\""]]

-- Each occurrence of the same reference resolves its nested condition
-- before joining the sibling alternative, without sharing a row's result.
#guard probe (contract_json% r##"{"type":"array","items":{"properties":{
  "a":{},"p":{"anyOf":[{"$ref":"#/$defs/S"},{"type":"null"}]}}},
  "$defs":{"S":{"type":["number","string"],"allOf":[
    {"controls":{"active":"../a === 1"},"type":"number"}]}}}"##)
  (contract_json% r#"{"initial":[{"a":1,"p":"t"},{"a":2,"p":"t"},{"a":1,"p":null}],
    "steps":[{"set":[[0,"a"],2]}],"watch":[[0,"p"],[1,"p"],[2,"p"]]}"#) ==
    some [["undefined","\"t\"","null"],["\"t\"","\"t\"","null"]]

-- Check wave zero itself. Later activation could produce the same final value.
#guard (run (Alternatives.bindings (.obj [])) 40 8
  (contract_json% r#"{"properties":{"a":{"oneOf":[{"type":"number"},{"type":"null"}]},
    "p":{"controls":{"active":"../a === 1"},"default":5}}}"#)
  (contract_json% r#"{"initial":{"a":"1"},"steps":[],"watch":["a","p"]}"#)).toOption.bind
    (fun t => t[2]?.map (·.take 4)) == some ["boot","0","1","5"]

-- Nullable rows keep vacant slots. Intersecting with object at the row
-- address makes a later empty insertion supply an object.
#guard probe (contract_json% r#"{"properties":{"r":{"type":"array",
  "prefixItems":[{"oneOf":[{"type":"object"},{"type":"null"}]}],
  "items":{"type":"object","anyOf":[{"type":"object"},{"type":"null"}]}}}}"#)
  (contract_json% r#"{"initial":{"r":[]},"steps":[{"push":["r"]},{"insert":["r",1]}],
    "watch":[["r",0],["r",1]]}"#) ==
    some [["off","off"],["undefined","off"],["undefined","object"]]

-- An empty effective type is different from an absent constraint.
#guard probe (contract_json% r#"{"properties":{"p":{"oneOf":[
  {"type":"number","allOf":[{"type":"string"}]},{"type":"null"}]}}}"#)
  (contract_json% r#"{"initial":{"p":3},"steps":[{"set":["p",null]}],"watch":["p"]}"#) ==
    some [["undefined"],["null"]]

end Checks.Blueprint.Contract.OwnAlternatives
