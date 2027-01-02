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
  ("\"\"","undefined"),("length=3","length=3"),("\"\"","\"\""),
  ("\"\"","\"\""),("null","null")]

def trim := contract_json% r#"{"type":"array","options":{"omitTrailingEmpty":true},
  "items":{"type":["string","null"]}}"#
#guard pairs trim (contract_json% r#"["","x","",null]"#) [[],[.index 0],[.index 2],[.index 3]]
  == some [("length=4","length=2"),("\"\"","\"\""),("\"\"","undefined"),("null","undefined")]

-- Trimming belongs to the array, including when the terminal stores
-- its own elements. The middle empty string remains in the public value.
def terminalTrim := contract_json% r#"{"type":"array",
  "options":{"omitTrailingEmpty":true,"terminal":true},
  "items":{"type":["string","null"],"options":{"omitEmpty":true}}}"#
#guard pairs terminalTrim (contract_json% r#"["","x","",null]"#) [[],[.index 0],[.index 2]]
  == some [("length=4","length=2"),("off","\"\""),("off","undefined")]

-- A numeric property name is still a key. The same reference at index 0
-- keeps its own empty value, even when the array itself opts into omission.
def shared := contract_json% r##"{"type":"object","$defs":{"s":{"type":"string"}},
  "properties":{"0":{"$ref":"#/$defs/s"},"rows":{"type":"array","options":{"omitEmpty":true},
    "items":{"$ref":"#/$defs/s"}}}}"##
#guard pairs shared (contract_json% r#"{"0":"","rows":[""]}"#)
  [[.key "0"],[.key "rows",.index 0]] == some [("\"\"","undefined"),("\"\"","\"\"")]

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
-- The newly supplied string ends the trimmed suffix on the first read.
#guard (trimGuard.toOption.map (·.drop 3)) ==
  some [["push 1","0","length=3","\"\"","off","-","-","true"]]

def terminalGuard := run lengths 12 6
  (contract_json% r#"{"type":"object","properties":{
    "rows":{"type":"array","items":{"type":"string"},
      "options":{"omitTrailingEmpty":true,"terminal":true}},
    "short":{"type":"number","default":7,"controls":{"active":"../rows.length === 1"}}}}"#)
  (contract_json% r#"{"initial":{"rows":["a",""]},"watch":["rows",["rows",1],"short"],
    "steps":[{"push":["rows","b"]}]}"#)
#eval IO.println (render terminalGuard)
#guard settled terminalGuard == some [["length=2","off","7"],["length=3","off","off"]]

def overrideDoc := contract_json% r#"{
  "type":"object","properties":{"p":{"type":"string","options":{"omitEmpty":true}}},
  "allOf":[{"properties":{"p":{"options":{"omitEmpty":false}}}}]}"#
#guard pairs overrideDoc (contract_json% r#"{"p":""}"#) [[.key "p"]] == some [("\"\"","\"\"")]

-- The leading property in D must not make its options outrank the use site.
-- The local false flags must also take effect on the first reading.
#guard pairs (contract_json% r##"{
  "$defs":{"D":{"type":"object","properties":{
    "n":{"type":"number"},"s":{"type":"string","options":{"omitEmpty":true}},
    "a":{"type":"array","options":{"omitTrailingEmpty":true},"items":{"type":"number"}},
    "o":{"type":"object","options":{"terminal":true},"properties":{"v":{"type":"number"}}}}}},
  "$ref":"#/$defs/D","properties":{
    "s":{"options":{"omitEmpty":false}},"a":{"options":{"omitTrailingEmpty":false}},
    "o":{"options":{"terminal":false}}}}"##)
  (contract_json% r#"{"s":"","a":[1,null],"o":{"v":4}}"#)
  [[.key "s"],[.key "a"],[.key "o",.key "v"]] ==
    some [("\"\"","\"\""),("length=2","length=2"),("4","4")]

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

def containers (doc : Data) := do
  let input := contract_json% r#"[{},[],null]"#
  let a ← (compile (withKeys host input) 12 doc).toOption
  let (t,_) ← (settle showValue a 6 [] "boot" (Commands.start a input) []).toOption
  return (slots (Engine.root a t),slots (Engine.field a t []),
    [0,1,2].map fun i => cellPair a t [.index i])

def defaultItems := containers (contract_json% r#"{"type":"array","prefixItems":[
  {"type":"object"},{"type":"array"},{"type":"null"}]}"#)
def omittedItems := containers (contract_json% r#"{"type":"array","prefixItems":[
  {"type":"object","options":{"omitEmpty":true}},{"type":"array","options":{"omitEmpty":true}},
  {"type":"null"}]}"#)
#eval (defaultItems,omittedItems)
#guard defaultItems == some (some [true,true,true],some [true,true,true],
  [("object","object"),("length=0","length=0"),("null","null")])
#guard omittedItems == some (some [false,false,true],some [false,false,true],
  [("object","undefined"),("length=0","undefined"),("null","null")])

def emptyStrings (doc : Data) := do
  let input := contract_json% r#"{"rows":["a",""]}"#
  let compiled ← (compileInput (withKeys host input) 12 doc).toOption
  let a := compiled.program
  let (t,_) ← (settle showValue a 6 [] "boot" (Commands.start a input) []).toOption
  let (start,past) ← (Commands.submit compiled t doc input "set"
    (contract_json% r#"[["rows",0],""]"#)).toOption
  let (u,_) ← (settle showValue a 6 [] "set 1" start past).toOption
  let paths := [[Step.key "rows",.index 0],[.key "rows",.index 1]]
  return (inspect a t [.key "rows",.index 0],cellPair a u [.key "rows"],paths.map (inspect a u))

def empty4 := emptyStrings (contract_json% r#"{"type":"object","properties":{
  "rows":{"type":"array","items":{"type":"string"}}}}"#)
def omittedStrings := emptyStrings (contract_json% r#"{"type":"object","properties":{
  "rows":{"type":"array","items":{"type":"string","options":{"omitEmpty":true}}}}}"#)
#eval (empty4,omittedStrings)
#guard empty4 == some (("\"a\"","\"a\"",some ["\"a\""],some "\"a\"","\"a\""),
  ("length=2","length=2"),List.replicate 2
    ("\"\"","\"\"",some ["\"\""],some "\"\"","\"\""))
#guard omittedStrings == some (("\"a\"","\"a\"",some ["\"a\""],some "\"a\"","\"a\""),
  ("length=2","length=2"),List.replicate 2
    ("\"\"","undefined",some ["undefined"],some "undefined","undefined"))

private def command (compiled : Compiled) (doc input : Data) (s : State) (mode : String) (cmd : Data) := do
  let (start,past) ← (Commands.submit compiled s doc input mode cmd).toOption
  let (u,_) ← (settle showValue compiled.program 6 [] mode start past).toOption
  return u

-- Compare deletion of a value with removal of a position.
def extent := do
  let doc := contract_json% r#"{"type":"array","items":{"type":"string"}}"#
  let input := contract_json% r#"["a",""]"#
  let compiled ← (compileInput (withKeys host input) 12 doc).toOption
  let a := compiled.program
  let (t,_) ← (settle showValue a 6 [] "boot" (Commands.start a input) []).toOption
  let step := command compiled doc input
  let u ← step t "set" (contract_json% r#"[[0],""]"#)
  let v ← step u "delete" (contract_json% r#"[[0]]"#)
  let w ← step v "remove" (contract_json% r#"[[],0]"#)
  return [t,u,v,w].map fun s => (cellPair a s [.index 0],slots (Engine.root a s))

#eval extent
#guard extent == some [(("\"a\"","\"a\""),some [true,true]),
  (("\"\"","\"\""),some [true,true]),(("undefined","undefined"),some [false,true]),
  (("\"\"","\"\""),some [true])]

-- Observe the actual array passed to validation, including the difference
-- between an empty object, a vacant slot and a trimmed position.
def afterAdd (doc : Data) (mode : String) (cmd : Data) := do
  let input := contract_json% r#"[]"#
  let compiled ← (compileInput (withKeys host cmd) 12 doc).toOption
  let a := compiled.program
  let (t,_) ← (settle showValue a 6 [] "boot" (Commands.start a input) []).toOption
  let u ← command compiled doc input t mode cmd
  let row := [Step.index 0]
  let output := (read? (Engine.root a u) row).join
  return ((cellPair a u [],cellPair a u row,cell showValue a u (row ++ [Step.key "name"]),
    (Value.fields output).has "name"),slots (Engine.root a u))

def afterPush (doc cmd : Data) := (afterAdd doc "push" cmd).map Prod.fst

def requiredRow := contract_json% r#"{"type":"array","items":{
  "type":"object","required":["name"],"properties":{"name":{"type":"string"}}}}"#
def pushed := afterPush requiredRow (contract_json% r#"[[],{}]"#)
#eval pushed
#guard pushed == some (("length=1","length=1"),("object","object"),"undefined",false)
#guard afterPush requiredRow (contract_json% r#"[[],{"name":""}]"#) ==
  some (("length=1","length=1"),("object","object"),"\"\"",false)
#guard afterPush requiredRow (contract_json% r#"[[],{"name":"a"}]"#) ==
  some (("length=1","length=1"),("object","object"),"\"a\"",true)
#guard afterPush requiredRow (contract_json% r#"[[]]"#) == pushed

-- The default add button supplies no payload. Watch both the field
-- and the object passed to validation at the same checked fixed point.
def formRows := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":"object","properties":{"name":{"type":"string"}},"required":["name"]}}}}"#
def addRow (mode : String) (args : Data) := do
  let init := contract_json% r#"{"rows":[]}"#
  let compiled ← (compileInput host 12 formRows).toOption
  let a := compiled.program
  let row := [Step.key "rows",.index 0]
  let watch := [[Step.key "rows"],row,row ++ [Step.key "name"]]
  let (t,boot) ← (settle showValue a 6 watch "boot" (Commands.start a init) []).toOption
  let (start,past) ← (Commands.submit compiled t formRows init mode args).toOption
  let (u,trace) ← (settle showValue a 6 watch (mode ++ " 1") start past).toOption
  let output := (read? (Engine.root a u) row).join
  return (boot ++ trace,cellPair a u row,(Value.fields output).has "name")

def byPush := addRow "push" (contract_json% r#"["rows"]"#)
def byInsert := addRow "insert" (contract_json% r#"["rows",0]"#)
#eval (byPush,byInsert)
#guard byPush == some ([["boot","0","length=0","off","off","-","-","true"],
  ["push 1","0","length=1","object","undefined","-","-","true"]],("object","object"),false)
#guard byInsert == some ([["boot","0","length=0","off","off","-","-","true"],
  ["insert 1","0","length=1","object","undefined","-","-","true"]],("object","object"),false)

def trimRows := contract_json% r#"{"type":"array","options":{"omitTrailingEmpty":true},
  "items":{"type":"object","properties":{"name":{"type":"string"}}}}"#
#guard pairs trimRows (contract_json% r#"[{},{"name":"a"},{}]"#)
  [[],[.index 0],[.index 1],[.index 2]] ==
  some [("length=3","length=2"),("object","object"),("object","object"),("object","undefined")]

-- Defaulted rows use the same projection as explicitly supplied rows.
-- A trimmed last row remains an editable field at its original index.
def vacantPush := contract_json% r#"[[]]"#
#guard afterPush (contract_json% r#"{"type":"array","items":{"type":"array"}}"#) vacantPush ==
  some (("length=1","length=1"),("length=0","length=0"),"off",false)
#guard afterPush (contract_json% r#"{"type":"array","items":{"type":"string"}}"#) vacantPush ==
  some (("length=1","length=1"),("undefined","undefined"),"off",false)
-- A vacant position is distinct from both a missing field and an explicit null.
def vacantSchemas := [
  contract_json% r#"{"type":"array","items":{"type":["object","null"]}}"#,
  contract_json% r#"{"type":"array","items":{"type":["null","array"]}}"#,
  contract_json% r#"{"type":"array","items":{"type":["array","object"]}}"#,
  contract_json% r#"{"type":"array","items":{"type":["object","string"]}}"#,
  contract_json% r#"{"type":"array","items":{}}"#,
  contract_json% r#"{"type":"array","items":{"allOf":[{"type":"object"},{"type":"array"}]}}"#]
def vacantAdds := vacantSchemas.map fun doc =>
  (afterAdd doc "push" vacantPush,afterAdd doc "insert" (contract_json% r#"[[],0]"#))
#eval vacantAdds.head?
#guard vacantAdds.all fun (p,i) => p == i &&
  p == some ((("length=1","length=1"),("undefined","undefined"),"off",false),some [false])
#guard afterPush (contract_json% r#"{"type":"array","items":{"type":["object","null"]}}"#)
  (contract_json% r#"[[],null]"#) ==
  some (("length=1","length=1"),("null","null"),"off",false)
#guard afterPush (contract_json% r#"{"type":"array","items":{"type":["object","null"],
  "default":null}}"#) vacantPush ==
  some (("length=1","length=1"),("null","null"),"off",false)
#guard afterPush (contract_json% r#"{"type":"array","items":{"type":["object","null"],
  "properties":{"name":{"type":"string"}}}}"#) vacantPush ==
  some (("length=1","length=1"),("undefined","undefined"),"undefined",false)
#guard afterPush (contract_json% r#"{"type":"array"}"#) vacantPush ==
  some (("length=1","length=1"),("off","undefined"),"off",false)
-- Resolve the intersection at the occurrence, including restrictions from fragments.
#guard afterPush (contract_json% r##"{"type":"array","$defs":{"row":{"type":["object","null"]}},
  "items":{"$ref":"#/$defs/row","allOf":[{"type":["object","string"]}]}}"##) vacantPush ==
  some (("length=1","length=1"),("object","object"),"off",false)
#guard afterPush (contract_json% r#"{"type":"array","items":{"allOf":[
  {"type":["object","array"]},{"type":["null","array"]}]}}"#) vacantPush ==
  some (("length=1","length=1"),("length=0","length=0"),"off",false)
#guard afterPush (contract_json% r#"{"type":"array","items":{"type":["object","null"],
  "properties":{"name":{"type":"string","default":"n"}}}}"#) vacantPush ==
  some (("length=1","length=1"),("object","object"),"\"n\"",true)
#guard afterPush (contract_json% r#"{"type":"array","prefixItems":[{"type":"array"}],
  "items":{"type":"object"}}"#) vacantPush ==
  some (("length=1","length=1"),("length=0","length=0"),"off",false)
#guard afterPush (contract_json% r#"{"type":"array","items":{"type":["object","array"],
  "default":[]}}"#) vacantPush ==
  some (("length=1","length=1"),("length=0","length=0"),"off",false)
#guard afterPush (contract_json% r#"{"type":"array","items":{"type":"object",
  "properties":{"name":{"type":"string","default":"n"}}}}"#) vacantPush ==
  some (("length=1","length=1"),("object","object"),"\"n\"",true)
#guard afterPush trimRows vacantPush ==
  some (("length=1","length=0"),("object","undefined"),"undefined",false)

-- A deleted value leaves a position. Inserting before it moves that
-- vacancy unchanged. A whole-array replacement also preserves vacancies.
def vacancy := do
  let init := contract_json% r#"[{}]"#
  let compiled ← (compileInput host 12 requiredRow).toOption
  let a := compiled.program
  let (t,_) ← (settle showValue a 6 [] "boot" (Commands.start a init) []).toOption
  let step := command compiled requiredRow init
  let u ← step t "delete" (contract_json% r#"[[0]]"#)
  let v ← step u "insert" (contract_json% r#"[[],0]"#)
  let w ← step v "remove" (contract_json% r#"[[],0]"#)
  let value := Value.array (Wave.Algebra.Array.ofItems [none])
  let (start,past) := ArrayInput.submit compiled w [] (positions w.1.1.root)
    (.overwrite (Input.ofValue value)) []
  let (z,_) ← (settle showValue a 6 [] "set" (some start) past).toOption
  return [t,u,v,w,z].map fun s => slots (Engine.root a s)

#eval vacancy
#guard vacancy == some [some [true],some [false],some [true,false],some [false],some [false]]
def defaultRow := contract_json% r#"{"type":"array","items":{
  "type":"object","default":{},"required":["name"],"properties":{"name":{"type":"string"}}}}"#
def placeholder := contract_json% r#"{"type":"array","options":{"omitTrailingEmpty":true},
  "items":{"type":"object","default":{},"properties":{"name":{"type":"string"}}}}"#
#eval (afterPush defaultRow vacantPush,afterPush placeholder vacantPush)
#guard afterPush defaultRow vacantPush == pushed
#guard afterPush placeholder vacantPush ==
  some (("length=1","length=0"),("object","undefined"),"undefined",false)
#guard afterPush (contract_json% r#"{"type":"array","items":{
  "type":"array","controls":{"default":[]}}}"#) vacantPush ==
  some (("length=1","length=1"),("length=0","length=0"),"off",false)
#guard afterPush (contract_json% r#"{"type":"array","options":{"omitTrailingEmpty":true},
  "items":{"type":"array","default":[]}}"#) vacantPush ==
  some (("length=1","length=0"),("length=0","undefined"),"off",false)

def editLast := do
  let input := contract_json% r#"[]"#
  let compiled ← (compileInput host 12 placeholder).toOption
  let a := compiled.program
  let (t,_) ← (settle showValue a 6 [] "boot" (Commands.start a input) []).toOption
  let step := command compiled placeholder input
  let u ← step t "push" vacantPush
  let v ← step u "set" (contract_json% r#"[[0,"name"],"a"]"#)
  let w ← step v "set" (contract_json% r#"[[0,"name"],""]"#)
  return [t,u,v,w].map fun s =>
    (cellPair a s [],cellPair a s [.index 0],cellPair a s [.index 0,.key "name"])

#eval editLast
#guard editLast == some [
  (("length=0","length=0"),("off","undefined"),("off","undefined")),
  (("length=1","length=0"),("object","undefined"),("undefined","undefined")),
  (("length=1","length=1"),("object","object"),("\"a\"","\"a\"")),
  (("length=1","length=0"),("object","undefined"),("\"\"","undefined"))]

#guard (compile host 12 (contract_json% r#"{"type":"array","default":[{}]}"#)).toOption.isNone
#guard (compile host 12 (contract_json% r#"{"type":"object","default":{"x":1}}"#)).toOption.isNone

end Checks.Blueprint.Contract.OutputChecks
