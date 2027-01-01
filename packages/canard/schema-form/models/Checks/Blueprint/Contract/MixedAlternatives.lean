import Checks.Blueprint.Contract.Alternatives

namespace Checks.Blueprint.Contract.MixedAlternatives

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form Scenario

def inputs := contract_json% (include_str "MixedAlternatives.json")

def host : Host :=
  let base := Alternatives.bindings (.obj [])
  let tagged := fun n r p =>
    (Engine.numeric Nat).take (read? r (p ++ [.key "kind"])).join == some n
  {base with active := fun d s => match s with
    | "./kind === 1" => some (tagged 1)
    | "./kind === 2" => some (tagged 2)
    | _ => base.active d s}

-- Show the public p separately from its local value and its live children.
def display (v : Tree.Raw Nat) : String :=
  match v with
  | some (.object o) =>
    match o.read "a" with
    | some _ => match o.read "p" with
      | some (.object fields) =>
        let entries := ["kind","x","y"].filterMap fun k =>
          (fields.read k).map fun x => k ++ "=" ++ showValue (some x)
        "{" ++ String.intercalate "," entries ++ "}"
      | v => showValue v
    | none => "object"
  | _ => showValue v

def runOne (s : Data) : Result Table := do
  let some doc := s.get "schema" | throw "missing schema"
  let some value := s.get "initial" | throw "missing initial"
  let some steps := s.get "steps" | throw "missing steps"
  let watch := contract_json% r#"["a","p",["p","kind"],["p","x"],["p","y"],[]]"#
  run host 40 8 doc (.obj [("initial",value),("steps",steps),("watch",watch)]) display

def expected (id : String) : Table :=
  let obj := fun k x y output => ["1","object",k,x,y,output]
  let empty := obj "undefined" "off" "off" "undefined"
  let chosen := obj "1" "undefined" "off" "{kind=1}"
  let scalar := fun a p => [a,p,"off","off","off",p]
  let text := "\"t\""
  match id with
  | "V1" | "V4" => [obj "1" "3" "off" "{kind=1,x=3}",scalar "1" "null"]
  | "V2" => [empty,chosen,obj "1" "5" "off" "{kind=1,x=5}"]
  | "V3" => [obj "9" "off" "off" "{kind=9}",obj "2" "off" "undefined" "{kind=2}"]
  | "V5" => [empty,chosen]
  | "V6" => [scalar "1" text,scalar "2" text,scalar "1" text]
  | "V7" => [scalar "1" "undefined",scalar "2" "null",scalar "1" "undefined"]
  | "V8" => [scalar "1" text,scalar "2" "undefined",scalar "1" text]
  | _ => []

#eval show IO Unit from do
  let .arr specs := inputs | throw (IO.userError "expected cases")
  let mut ids := []
  for s in specs do
    let some (.str name) := s.get "name" | throw (IO.userError "missing name")
    let id := (name.splitOn " ").headD ""
    let t := runOne s
    IO.println ("## " ++ name ++ "\n" ++ render t)
    let first := t.toOption.bind fun rows => rows[2]?.map fun row => (row.drop 2).take 6
    unless settled t == some (expected id) && first == (expected id).head? do
      throw (IO.userError name)
    ids := id :: ids
  unless ids.length == 8 && ids.eraseDups.length == 8 do throw (IO.userError "expected eight cases")

-- Keep each arm's own guard. Only the tagged arm must also match kind.
#guard settled (run host 40 8 (contract_json% r#"{
  "type":"object","controls":{"discriminator":"kind"},"properties":{"a":{}},
  "anyOf":[{"properties":{"common":{"default":4}}},
    {"controls":{"active":"./a === 1"},"properties":{"kind":{"const":1},"x":{"default":7}}},
    {"controls":{"active":"./kind === 2"},"properties":{"y":{"default":2}}}]}"#)
  (contract_json% r#"{"initial":{"a":2,"kind":1},"steps":[{"set":["a",1]},
    {"set":["kind",2]},{"set":["kind",9]}],"watch":["kind","common","x","y"]}"#)) ==
  some [["1","4","off","off"],["1","4","7","off"],
    ["2","4","off","2"],["9","4","off","off"]]

-- An untagged arm still shares the address with its owner. It cannot
-- supply the owner's default merely because a sibling has a tag.
#guard settled (run host 40 8 (contract_json% r#"{"properties":{
  "p":{"controls":{"discriminator":"kind"},"oneOf":[
    {"properties":{"kind":{"const":1}}},{"default":4}]}}}"#)
  (contract_json% r#"{"initial":{},"steps":[],"watch":["p"]}"#)) == some [["undefined"]]

-- An untagged null branch and a registered null label have different roles.
#guard settled (run host 40 8 (contract_json% r#"{
  "type":["object","null"],"controls":{"discriminator":"kind"},
  "oneOf":[{"type":"null"},{"type":"object","properties":{"kind":{"const":null},"x":{"default":7}}}]
  }"#) (contract_json% r#"{"initial":{"kind":null},"steps":[{"delete":["kind"]},
    {"set":["kind",null]}],"watch":["kind","x"]}"#)) ==
  some [["null","7"],["undefined","off"],["null","7"]]

-- A referenced selector governs only its group. A sibling union still
-- narrows the field when no selector matches.
#guard settled (run host 40 8 (contract_json% r##"{
  "$defs":{"S":{"controls":{"active":"../a === 1"},"type":"number"}},
  "properties":{"a":{},"p":{"type":["string","number","null"],
    "anyOf":[{"$ref":"#/$defs/S"},{"type":"null"}],"oneOf":[{"type":"string"},{"type":"null"}]}}
  }"##) (contract_json% r#"{"initial":{"p":"t","a":1},"steps":[{"set":["a",2]},
    {"set":["p",4]},{"set":["a",1]}],"watch":["p"]}"#)) ==
  some [["undefined"],["\"t\""],["undefined"],["undefined"]]

end Checks.Blueprint.Contract.MixedAlternatives
