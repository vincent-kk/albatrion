import Checks.Blueprint.Contract.RowReading

namespace Checks.Blueprint.Contract.BoundaryAudit

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)
open Scenario

-- Compare the first affected wave as well as settlement. Print every cell.
def check (label : String) (host : Host) (doc initial : Data)
    (watch : List Addr) (steps : List (String × Data)) (expected : List String) : IO Unit := do
  let result := run host 40 8 doc (RowReading.script initial watch steps)
  IO.println s!"{label}\n{render result}"
  let .ok rows := result | throw (IO.userError label)
  let some last := rows.getLast? | throw (IO.userError label)
  unless last == expected do throw (IO.userError label)

def mutex := contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"x":{"type":["number","string"]}},
  "allOf":[{"controls":{"active":"./on === 1"},"properties":{"x":{"type":"number"}}},
           {"controls":{"active":"./on === 0"},"properties":{"x":{"type":"string"}}}],
  "if":{"required":["x"],"properties":{"x":{"const":1}}},
  "then":{"properties":{"y":{"type":"number","default":5}}}}"#

def guarded := contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"p":{"type":"object","controls":{"active":"/on === 1"},
  "properties":{"mode":{"type":"number"}},
  "allOf":[{"controls":{"active":"./mode === 1"},
    "properties":{"v":{"type":"number","default":5}}}]}}}"#

def on := ("set",contract_json% r#"["on",1]"#)

def numberAt (r : Tree.Raw Nat) (p : Addr) :=
  (Engine.numeric Nat).take (read? r p).join

def guards : Host := { RowReading.host with
  validator := some fun _ _ => some fun r => numberAt r [.key "x"] == some 1
  active := fun s code => match code with
    | "./on === 1" => some fun r p => numberAt r (p ++ [.key "on"]) == some 1
    | "./on === 0" => some fun r p => numberAt r (p ++ [.key "on"]) == some 0
    | _ => RowReading.host.active s code }

#eval show IO Unit from do
  check "exclusive fragments" guards mutex (contract_json% r#"{"on":1,"x":1,"y":9}"#)
    [[.key "on"],[.key "x"],[.key "y"]] [] ["boot","0","1","1","9","-","-","true"]
  let mode := ("set",contract_json% r#"[["p","mode"],1]"#)
  let watch : List Addr := [[.key "on"],[.key "p",.key "mode"],[.key "p",.key "v"]]
  check "dormant owner" guards guarded (contract_json% r#"{"on":0,"p":{"mode":0,"v":99}}"#)
    watch [on,mode] ["set 2","0","1","1","5","-","-","true"]
  check "live owner" guards guarded (contract_json% r#"{"on":1,"p":{"mode":0,"v":99}}"#)
    watch [mode] ["set 1","0","1","1","5","-","-","true"]

-- The raw object stays in storage while the parent only admits numbers.
-- A child already present at the subsequent type change never re-enters.
def typeSwitch (computed : Bool) :=
  let flag := if computed then contract_json% r#"{"type":"number","controls":{"derived":"../fx"}}"#
    else contract_json% r#"{"type":"number"}"#
  let p := contract_json% r#"{"properties":{"name":{"type":"string","default":"n",
    "controls":{"active":"/flag === 1"}}}}"#
  let num := contract_json% r#"{"type":"number"}"#
  Data.obj [("type",.str "object"),("properties",.obj [("on",num),("flag",flag),("fx",num),("p",p)]),
    ("if",contract_json% r#"{"required":["on"],"properties":{"on":{"const":1}}}"#),
    ("then",contract_json% r#"{"properties":{"p":{"type":"object"}}}"#),
    ("else",contract_json% r#"{"properties":{"p":{"type":"number"}}}"#)]

def switching : Host := { RowReading.host with
  validator := some fun _ _ => some fun r => numberAt r [.key "on"] == some 1
  active := fun s code => if code == "/flag === 1" then
    some fun r _ => numberAt r [.key "flag"] == some 1
    else RowReading.host.active s code
  derived := fun s code => if code == "../fx" then some (Services.unary "fx" id)
    else RowReading.host.derived s code }

#eval show IO Unit from do
  for computed in [false,true] do
    let target := if computed then "fx" else "flag"
    let input := Data.obj [("on",.num 0),(target,.num 0),("p",.obj [])]
    let watch : List Addr := [[.key "on"],[.key "flag"],[.key "p"],[.key "p",.key "name"]]
    check ("blocked entry via " ++ target) switching (typeSwitch computed) input watch
      [("set",.arr [.str target,.num 1]),on]
      ["set 2","0","1","1","object","\"n\"","-","-","true"]
  check "blocked initial entry" switching (typeSwitch false)
    (contract_json% r#"{"on":0,"flag":1,"p":{}}"#)
    [[.key "p"],[.key "p",.key "name"]] [on]
    ["set 1","0","object","\"n\"","-","-","true"]

def cross := contract_json% r#"{"type":"object","properties":{"on":{"type":"number"},
  "rows":{"type":"array","prefixItems":[{"type":"object","properties":{
    "a":{"type":"number"},"b":{"type":"number","controls":{"active":"/on === 1"}}}}],
    "allOf":[{"controls":{"active":"/rows.length === 2"},"items":{"type":"object",
      "properties":{"a":{"type":"number"},"b":{"type":"number"},
                    "extra":{"type":"number","default":5}}}}]}}}"#

def frozen := contract_json% r#"{"type":"object","properties":{"on":{"type":"number"},
  "flag":{"type":"number","default":7,"controls":{"active":"/rows/0/extra === 88"}},
  "rows":{"type":"array","prefixItems":[{"type":"object","properties":{"a":{"type":"number"}}}],
    "allOf":[{"controls":{"active":"/on === 1"},
      "items":{"type":"object","properties":{"a":{"type":"number"}}}}]}}}"#

def moveHost : Host := { RowReading.host with
  active := fun s code => match code with
    | "/rows.length === 2" => some fun r _ => (positions (read? r [.key "rows"]).join).length == 2
    | "/rows/0/extra === 88" => some fun r _ =>
        numberAt r [.key "rows",.index 0,.key "extra"] == some 88
    | _ => RowReading.host.active s code }

#eval show IO Unit from do
  check "opaque preview to new field" moveHost cross
    (contract_json% r#"{"on":0,"rows":[{"a":1,"b":77,"extra":99}]}"#)
    [[.key "rows"],[.key "rows",.index 1,.key "a"],[.key "rows",.index 1,.key "b"],
      [.key "rows",.index 1,.key "extra"]]
    [("insert",contract_json% r#"["rows",0,{"a":2}]"#)]
    ["insert 1","0","length=2","1","77","5","-","-","true"]
  let input := contract_json% r#"{"on":1,"rows":[{"a":1},{"a":2,"extra":88}]}"#
  let hide := ("set",contract_json% r#"["on",0]"#)
  check "frozen owner to prefix" moveHost frozen input
    [[.key "on"],[.key "flag"],[.key "rows",.index 0,.key "a"]]
    [hide,("remove",contract_json% r#"["rows",0]"#)]
    ["remove 2","0","0","7","2","-","-","true"]
  check "frozen row survives sibling edit" moveHost frozen input
    [[.key "rows",.index 0,.key "a"],[.key "rows",.index 1,.key "a"]]
    [hide,("set",contract_json% r#"[["rows",0,"a"],99]"#),on]
    ["set 3","0","99","2","-","-","true"]

def unionRows := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":["object","null","number"],"properties":{"mode":{"type":"number"}},
  "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}}}}"#

def nested := contract_json% r#"{"type":"object","properties":{"rows":{"type":"array",
  "items":{"type":"object","properties":{"sub":{"type":"array","items":{
    "type":["object","null"],"properties":{"mode":{"type":"number"}},
    "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}}}}}}}"#

#eval show IO Unit from do
  let insert := contract_json% r#"["rows",0,{"mode":1,"v":3}]"#
  let watch := RowReading.query 0
  for prior in [Data.null,.num 7] do
    let initial := Data.obj [("rows",.arr [prior])]
    for (op,d) in [("set",RowReading.setA),("insert",insert),("merge",RowReading.initA),
        ("overwrite",RowReading.initA)] do
      check ("union " ++ op) RowReading.host unionRows initial watch [(op,d)]
        [op ++ " 1","0","1","3","-","-","true"]
  let old := contract_json% r#"{"rows":[{"sub":[null]}]}"#
  let input := contract_json% r#"{"rows":[{"sub":[{"mode":1,"v":3}]}]}"#
  check "nested union" RowReading.host nested old
    [[.key "rows",.index 0,.key "sub",.index 0,.key "mode"],
     [.key "rows",.index 0,.key "sub",.index 0,.key "v"]]
    [("merge",input)] ["merge 1","0","1","3","-","-","true"]

def selfHiding (item : Data) : Data :=
  let rows := Data.obj [("type",.str "array"),("options",.obj [("omitEmpty",.bool false)]),
    ("items",item)]
  .obj [("type",.str "object"),("properties",.obj [("on",.obj [("type",.str "number")])]),
    ("allOf",.arr [.obj [("controls",.obj [("active",.str "./on === 1 || ./rows?.length === 0")]),
      ("properties",.obj [("rows",rows)])]])]

def hidingHost : Host := { RowReading.host with
  active := fun s code => if code == "./on === 1 || ./rows?.length === 0" then
    some fun r _ => numberAt r [.key "on"] == some 1 ||
      match (read? r [.key "rows"]).join with
      | some (.array a) => a.length == 0
      | _ => false
    else RowReading.host.active s code }

#eval show IO Unit from do
  let input := contract_json% r#"{"on":0,"rows":[]}"#
  let watch : List Addr := [[.key "on"],[.key "rows"],[.key "rows",.index 0]]
  for (item,expected) in [
      (contract_json% r#"{"type":"object"}"#,"object"),
      (contract_json% r#"{"type":"array"}"#,"length=0"),
      (contract_json% r#"{"type":["object","null"]}"#,"undefined"),
      (contract_json% r#"{"type":"string"}"#,"undefined"),
      (contract_json% r#"{}"#,"undefined")] do
    for (op,args) in [("push",contract_json% r#"["rows"]"#),
        ("insert",contract_json% r#"["rows",0]"#)] do
      check ("hide at " ++ op ++ " then reveal " ++ expected) hidingHost (selfHiding item)
        input watch [(op,args),on]
        ["set 2","1","1","length=1",expected,"-","-","true"]
  check "explicit null survives hiding" hidingHost
    (selfHiding (contract_json% r#"{"type":"object"}"#)) input watch
    [("push",contract_json% r#"["rows",null]"#),on]
    ["set 2","1","1","length=1","undefined","-","-","true"]
  check "child default at re-entry" hidingHost
    (selfHiding (contract_json% r#"{"type":"object","properties":{"n":{"type":"number","default":5}}}"#))
    input (watch ++ [[.key "rows",.index 0,.key "n"]])
    [("push",contract_json% r#"["rows"]"#),on]
    ["set 2","1","1","length=1","object","5","-","-","true"]

-- The same inactive item starts from its fixed declaration whether
-- the array stays on screen or closes with this edit.
#eval show IO Unit from do
  let input := contract_json% r#"{"on":0,"rows":[]}"#
  let watch : List Addr := [[.key "on"],[.key "rows"],[.key "rows",.index 0]]
  for (ty,expected) in [(Data.str "object","object"),(.str "array","length=0"),
      (.arr [.str "object",.str "null"],"undefined"),(.str "number","undefined")] do
    let item := Data.obj [("type",ty),("controls",contract_json% r#"{"active":"/on === 1"}"#)]
    let visible := Data.obj [("type",.str "object"),("properties",.obj [
      ("on",contract_json% r#"{"type":"number"}"#),
      ("rows",.obj [("type",.str "array"),("items",item)])])]
    for (op,args) in [("push",contract_json% r#"["rows"]"#),
        ("insert",contract_json% r#"["rows",0]"#)] do
      for (schema,wave) in [(visible,"0"),(selfHiding item,"1")] do
        check ("inactive item " ++ op) hidingHost schema input watch [(op,args),on]
          ["set 2",wave,"1","length=1",expected,"-","-","true"]

-- Inactive at both ends does not identify the row. Replacements have
-- no source. A sibling edit and a movement have surviving originals.
def inactiveItems := contract_json% r#"{"type":"object","properties":{"on":{"type":"number"},
  "aux":{"type":"number"},"rows":{"type":"array","items":{
  "type":"number","controls":{"active":"/on === 1"}}}}}"#

#eval show IO Unit from do
  let input := contract_json% r#"{"on":1,"rows":[77]}"#
  let hide := ("set",contract_json% r#"["on",0]"#)
  let watch : List Addr := [[.key "on"],[.key "rows"],[.key "rows",.index 0],[.key "rows",.index 1]]
  for (op,args,n,x,y) in [
      ("set",contract_json% r#"["aux",1]"#,"1","77","off"),
      ("set",contract_json% r#"["rows",[99]]"#,"1","99","off"),
      ("merge",contract_json% r#"{"rows":[99]}"#,"1","99","off"),
      ("overwrite",contract_json% r#"{"on":0,"rows":[99]}"#,"1","99","off"),
      ("insert",contract_json% r#"["rows",0,99]"#,"2","99","77"),
      ("push",contract_json% r#"["rows",99]"#,"2","77","99")] do
    check ("hidden item " ++ op) RowReading.host inactiveItems input watch [hide,(op,args),on]
      ["set 3","0","1","length=" ++ n,x,y,"-","-","true"]

-- A hidden list has no current item. Use the insertion index within
-- the prior array declaration, including its prefix boundary.
def indexed := contract_json% r#"{"type":"object","properties":{"on":{"type":"number"}},
  "allOf":[{"controls":{"active":"./on === 1 || ./rows?.length === 1"},
    "properties":{"rows":{"type":"array","prefixItems":[{"type":"object"}],
      "items":{"type":"array"}}}}]}"#

def indexedHost : Host := { RowReading.host with
  active := fun s code => if code == "./on === 1 || ./rows?.length === 1" then
    some fun r _ => numberAt r [.key "on"] == some 1 ||
      (positions (read? r [.key "rows"]).join).length == 1
    else RowReading.host.active s code }

#eval show IO Unit from do
  let input := contract_json% r#"{"on":0,"rows":[{"a":1}]}"#
  let watch : List Addr := [[.key "rows"],[.key "rows",.index 0],[.key "rows",.index 1]]
  check "push after prefix" indexedHost indexed input watch
    [("push",contract_json% r#"["rows"]"#),on]
    ["set 2","1","length=2","object","length=0","-","-","true"]
  check "insert at prefix" indexedHost indexed input watch
    [("insert",contract_json% r#"["rows",0]"#),on]
    ["set 2","1","length=2","object","undefined","-","-","true"]

def inactiveHost : Host := { RowReading.host with
  active := fun s code => if code == "./m === 1" then
    some fun r p => numberAt r (p ++ [.key "m"]) == some 1
    else RowReading.host.active s code }

def dormantSchema (array : Bool) :=
  let props := contract_json% r#"{"m":{"type":"number"}}"#
  let parts := contract_json% r#"[{"controls":{"active":"./m === 1"},
    "properties":{"z":{"type":"number"}}}]"#
  let obj := [("type",Data.str "object"),("properties",props),("allOf",parts)]
  let body := if array then [("type",Data.str "array"),("items",.obj obj)] else obj
  let gate := contract_json% r#"{"active":"/on === 1"}"#
  Data.obj [("type",.str "object"),("properties",.obj [
    ("on",contract_json% r#"{"type":"number"}"#),("rows",.obj (("controls",gate)::body))])]

def payload : Tree.Raw Nat → String
  | some (.object o) => "{" ++ String.intercalate "," (["m","z","q"].filterMap fun k =>
      (o.read k).map fun v => k ++ "=" ++ showValue (some v)) ++ "}"
  | v => showValue v

#eval show IO Unit from do
  let hide := ("set",contract_json% r#"["on",0]"#)
  for array in [true,false] do
    let p : Addr := if array then [.key "rows",.index 0] else [.key "rows"]
    for (live,entry,steps,expected) in [
        (true,contract_json% r#"{"z":5}"#,[],"{z=5}"),
        (true,contract_json% r#"{"z":5}"#,[hide,on],"{z=5}"),
        (false,contract_json% r#"{"z":5}"#,[on],"{z=5}"),
        (false,contract_json% r#"{"m":2,"z":5}"#,[on],"{m=2,z=5}"),
        (false,contract_json% r#"{"q":5}"#,[on],"{q=5}")] do
      let init := Data.obj (("rows",if array then Data.arr [entry] else entry) ::
        (if live then [("on",Data.num 1)] else []))
      let script := RowReading.script init [[.key "on"],p,p ++ [.key "z"]] steps
      let result := run inactiveHost 40 8 (dormantSchema array) script payload
      IO.println (render result)
      let .ok table := result | throw (IO.userError "dormant fragment")
      unless ((table.getLast?.getD []).drop 3).take 2 == [expected,"off"] do
        throw (IO.userError "lost opaque key")

def injectParent (row : Bool) (v : Value Nat) : Host := { RowReading.host with
  inject := fun d => match d with
    | [.key "properties",.key "x"] => some fun _ x _ =>
        if x != some 1 then [] else if row then
          [(Address.key [.key "rows"],some (.array (Wave.Algebra.Array.ofItems [some v])))]
        else [(Address.key [.key "on"],some (.number 1)),(Address.key [.key "p"],some v)]
    | _ => none
  permits := fun _ k j => k == Address.key [.key "x"] &&
    ["rows","on","p"].any fun key => j == Address.key [.key key] }

def unionInjection (row : Bool) :=
  let prop := contract_json% r#"{"name":{"type":"string","default":"n"}}"#
  let child := [("type",contract_json% r#"["object","number","null"]"#),("properties",prop)]
  let target := if row then ("rows",Data.obj [("type",.str "array"),("items",.obj child)])
    else ("p",Data.obj (("controls",contract_json% r#"{"active":"/on === 1"}"#)::child))
  let num := contract_json% r#"{"type":"number"}"#
  Data.obj [("type",.str "object"),("properties",.obj [("x",num),("on",num),target])]

#eval show IO Unit from do
  for row in [true,false] do
    let init := if row then contract_json% r#"{"x":0,"rows":[]}"# else contract_json% r#"{"x":0,"on":0}"#
    let p : Addr := if row then [.key "rows",.index 0] else [.key "p"]
    for (value,s) in [(Value.null,"null"),(.number 7,"7")] do
      check ("union injection " ++ s) (injectParent row value) (unionInjection row)
        init [p,p ++ [.key "name"]] [("set",contract_json% r#"["x",1]"#)]
        ["set 1","2",s,"off","-","-","true"]


-- An absent parent is not permission to create an object under a number.
def numericOnly := contract_json% r#"{"type":"object","properties":{
  "x":{"type":"number"},"p":{"type":"number","properties":{
    "name":{"type":"number","controls":{"derived":"../fx"}},"fx":{"type":"number"}}}}}"#

#eval show IO Unit from do
  let watch : List Addr := [[.key "p"],[.key "p",.key "name"]]
  let initial := contract_json% r#"{"x":2}"#
  check "no field through a numeric parent" switching numericOnly initial watch []
    ["boot","0","undefined","off","-","-","true"]
  let edit := ("set",contract_json% r#"[["p","name"],99]"#)
  let outcome := render (run switching 40 8 numericOnly (RowReading.script initial watch [edit]))
  IO.println outcome
  unless outcome == "error set 1 #/p/name inactive or missing field" do
    throw (IO.userError "edit through numeric parent")


def slots : Tree.Raw Nat → String
  | some (.array a) => "[" ++ String.intercalate "," (a.items.map showValue) ++ "]"
  | r => showValue r

-- A disabled prefix declaration still reserves its position. Moving
-- that position to an undeclared index must not publish its original.
#eval show IO Unit from do
  for (item,value,tail,expected) in [
      (contract_json% r#"{"type":"number","controls":{"active":"/on === 1"}}"#,
        Data.num 77,[],"77"),
      (contract_json% r#"{"type":"object","controls":{"active":"/on === 1"},
        "properties":{"a":{"type":"number"}}}"#,Data.obj [("a",.num 1)],[Step.key "a"],"1")] do
    let doc := Data.obj [("type",.str "object"),("properties",.obj [
      ("on",.obj [("type",.str "number")]),
      ("rows",.obj [("type",.str "array"),("prefixItems",.arr [item])])])]
    let init := Data.obj [("on",.num 1),("rows",.arr [value])]
    let steps := [("set",contract_json% r#"["on",0]"#),
      ("insert",contract_json% r#"["rows",0,99]"#),
      ("remove",contract_json% r#"["rows",0]"#),on]
    let script := RowReading.script init [[.key "rows"],[.key "rows",.index 0] ++ tail] steps
    let result := run RowReading.host 40 8 doc script slots
    IO.println (render result)
    let .ok table := result | throw (IO.userError "prefix move")
    unless table.any (fun r => r.take 4 == ["insert 2","0","[undefined,undefined]","off"]) &&
        (table.getLast?.getD [])[3]? == some expected do
      throw (IO.userError "frozen prefix must stay private and return intact")


def conditional := contract_json% r#"{"type":["object","null"],
  "properties":{"mode":{"type":"number"}},
  "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}"#

def wrapSub (d : Data) := Data.obj [("type",.str "object"),("properties",.obj [
  ("sub",.obj [("type",.str "array"),("items",d)])])]

#eval show IO Unit from do
  for deep in [false,true] do
    let item := if deep then wrapSub conditional else conditional
    let doc := Data.obj [("type",.str "object"),("properties",.obj [
      ("rows",.obj [("type",.str "array"),("prefixItems",.arr [item])])])]
    let empty := if deep then contract_json% r#"{"sub":[]}"# else Data.null
    let path : Addr := [.key "rows",.index 0] ++ (if deep then [.key "sub",.index 0] else [])
    for mode in [Data.num 1,.str "1"] do
      let row := Data.obj [("mode",mode),("v",.num 3)]
      let moved := if deep then Data.obj [("sub",.arr [row])] else row
      let init := Data.obj [("rows",.arr [empty,moved])]
      check "opaque slot enters prefix" RowReading.host doc init
        [path ++ [.key "mode"],path ++ [.key "v"]]
        [("remove",contract_json% r#"["rows",0]"#)] ["remove 1","0","1","3","-","-","true"]


def omitted := contract_json% r#"{"type":["object","null"],
  "properties":{"mode":{"type":"string"}},
  "allOf":[{"controls":{"active":"./mode === undefined"},
    "properties":{"v":{"type":"number","default":5}}}]}"#

def firstHost : Host := { RowReading.host with
  active := fun s code => if code == "./mode === undefined" then
    some fun r p => (read? r (p ++ [.key "mode"])).join.isNone
    else RowReading.host.active s code }

#eval show IO Unit from do
  for deep in [false,true] do
    for (item,m) in [(omitted,""),(conditional,"1")] do
      let p := if deep then wrapSub item else item
      let parent := if deep then
        Data.obj [("type",.arr [.str "object",.str "null"]),("properties",(p.get "properties").getD .null)]
        else p
      let doc := Data.obj [("type",.str "object"),("properties",.obj [("p",parent)])]
      let row := Data.obj [("mode",.str m),("v",.num 3)]
      let data := Data.obj [("p",if deep then .obj [("sub",.arr [row])] else row)]
      let path : Addr := [.key "p"] ++ (if deep then [.key "sub",.index 0] else []) ++ [.key "v"]
      for op in ["merge","overwrite"] do
        check ("first object read " ++ op) firstHost doc (contract_json% r#"{"p":null}"#)
          [path] [(op,data)] [op ++ " 1","0","3","-","-","true"]

-- The declaration reserves the original even when the current type
-- prevents traversal. Only a live field can expose that original.
def switchDoc (before after : Data) :=
  let branch := fun d => Data.obj [("properties",.obj [("p",d)])]
  Data.obj [("type",.str "object"),
    ("properties",contract_json% r#"{"on":{"type":"number"},"p":{}}"#),
    ("if",contract_json% r#"{"required":["on"],"properties":{"on":{"const":1}}}"#),
    ("then",branch before),("else",branch after)]

#eval show IO Unit from do
  for (before,after,raw,tail,expected) in [
      (contract_json% r#"{"type":"number","properties":{"a":{"type":"number"}}}"#,
       contract_json% r#"{"type":"object"}"#,contract_json% r#"{"a":1,"b":2}"#,[],"undefined/2"),
      (contract_json% r#"{"type":"number","properties":{"a":{"type":"number"}}}"#,
       contract_json% r#"{"type":"object","properties":{"a":{"type":"number"}}}"#,
       contract_json% r#"{"a":1,"b":2}"#,[],"1/2"),
      (contract_json% r#"{"type":"object","items":{"type":"number"}}"#,
       contract_json% r#"{"type":"array"}"#,contract_json% r#"[10,20]"#,[],"[undefined,undefined]"),
      (contract_json% r#"{"type":"object","items":{"type":"number"}}"#,
       contract_json% r#"{"type":"array","items":{"type":"number"}}"#,
       contract_json% r#"[10,20]"#,[],"[10,20]"),
      (contract_json% r#"{"type":"number","properties":{"sub":{"type":"object",
          "properties":{"a":{"type":"number"}}}}}"#,
       contract_json% r#"{"type":"object","properties":{"sub":{"type":"object"}}}"#,
       contract_json% r#"{"sub":{"a":1,"b":2}}"#,[Step.key "sub"],"undefined/2")] do
    let initial := Data.obj [("on",.num 1),("p",raw)]
    let script := RowReading.script initial [[.key "p"] ++ tail] [("set",contract_json% r#"["on",0]"#)]
    let result := run switching 40 8 (switchDoc before after) script fun r =>
      match r with
      | some (.object o) => showValue (o.read "a") ++ "/" ++ showValue (o.read "b")
      | _ => slots r
    IO.println (render result)
    let .ok table := result | throw (IO.userError "dormant originals")
    let wave := if expected == "[10,20]" then "1" else "0"
    unless (table.getLast?.getD []).take 3 == ["set 1",wave,expected] do
      throw (IO.userError "declaration ownership changed with parent type")


def firstMoveHost : Host := { RowReading.host with
  active := fun site code => match code with
    | "./on === 1" => some fun r p => numberAt r (p ++ [.key "on"]) == some 1
    | "./v === undefined" => some fun r p => (read? r (p ++ [.key "v"])).join.isNone
    | _ => RowReading.host.active site code
  inject := fun site => if (match site.getLast? with | some (.key "w") => true | _ => false) then
    some fun _ v _ => if v == some 9 then [(Address.key [.key "sink"],some (.number 999))] else []
    else none
  permits := fun _ _ j => j == Address.key [.key "sink"] }

def priorFragment := contract_json% r#"{"type":"object","properties":{
  "rows":{"type":"array","items":{"type":"object","properties":{"on":{"type":"number"}},
    "allOf":[{"controls":{"active":"./on === 1"},"properties":{
      "sub":{"type":["object","null"],"properties":{"mode":{"type":"number"}},
        "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}}]}
    }}]}}}}"#

#eval show IO Unit from do
  let prior := contract_json% r#"{"on":1,"sub":null}"#
  let keys : Addr := [.key "rows",.index 0,.key "sub"]
  for mode in [Data.num 1,.str "1"] do
    let row := Data.obj [("on",.num 1),("sub",.obj [("mode",mode),("v",.num 3)])]
    let value := Data.obj [("rows",.arr [row])]
    let key := Data.str "rows"
    for (op,arg) in [("merge",value),("overwrite",value),("insert",.arr [key,.num 0,row]),
        ("set",.arr [key,.arr [row]]),("remove",.arr [key,.num 0])] do
      -- Give the source row the same selected fragment. At boot the
      -- string "1" inside a conditional sub-schema has no prior type.
      let move := op == "remove"
      let init := Data.obj [("rows",.arr (if move then [prior,prior] else [prior]))]
      let second : Addr := [.key "rows",.index 1,.key "sub",.key "v"]
      let watch := [keys ++ [.key "mode"],keys ++ [.key "v"],second]
      let setup := if move then [("set",Data.arr [key,.arr [prior,row]])] else []
      let result := run firstMoveHost 40 8 priorFragment
        (RowReading.script init watch (setup ++ [(op,arg)]))
      IO.println (render result)
      let .ok table := result | throw (IO.userError "selected ancestor")
      if move && !(table.any fun r => r.head? == some "set 1" && r[4]? == some "3" &&
          r.getLast? == some "true") then throw (IO.userError "source lacks v")
      let label := if move then "remove 2" else op ++ " 1"
      let edited := table.filter fun row => row.head? == some label
      unless (edited.head?.getD []).take 4 == [label,"0","1","3"] &&
          edited.all (fun r => r[3]? == some "3") do
        throw (IO.userError ("lost field under selected fragment " ++ op))

-- A conditional v and w consult the same snapshot. The first read
-- cannot select v speculatively for w, even if v will receive 3.
def frozenPrefix (forward direct : Bool) :=
  let item := contract_json% r#"{"type":["object","null"],
    "properties":{"mode":{"type":"number"}},
    "allOf":[{"controls":{"active":"./mode === 1"},"properties":{"v":{"type":"number"}}},
             {"controls":{"active":"./v === undefined"},
              "properties":{"w":{"type":"number","default":9}}}]}"#
  let item := if direct then contract_json% r#"{"type":["object","null"],
    "properties":{"mode":{"type":"number"},"v":{"type":"number"}},
    "allOf":[{"controls":{"active":"./v === undefined"},
              "properties":{"w":{"type":"number","default":9}}}]}"# else item
  let gated := match item with
    | .obj xs => Data.obj (("controls",contract_json% r#"{"active":"/on === 1"}"#)::xs)
    | _ => item
  let num := contract_json% r#"{"type":"number"}"#
  Data.obj [("type",.str "object"),("properties",.obj [
    ("on",num),("sink",num),("rows",.obj [("type",.str "array"),
      ("prefixItems",.arr (if forward then [gated,item] else [gated]))])])]

#eval show IO Unit from do
  let hide := ("set",contract_json% r#"["on",0]"#)
  let init := contract_json% r#"{"on":1,"sink":0,"rows":[{"mode":1,"v":3}]}"#
  for forward in [true,false] do
    let steps := if forward then [hide,("insert",contract_json% r#"["rows",0,{}]"#)]
      else [hide,("insert",contract_json% r#"["rows",0,null]"#),on,
        ("remove",contract_json% r#"["rows",0]"#)]
    let p : Addr := [.key "rows",.index (if forward then 1 else 0)]
    let watch := [[.key "sink"],p ++ [.key "mode"],p ++ [.key "v"],p ++ [.key "w"]]
    for direct in [true,false] do
      let result := run firstMoveHost 40 8 (frozenPrefix forward direct)
        (RowReading.script init watch steps)
      IO.println (render result)
      let .ok table := result | throw (IO.userError "frozen prefix move")
      let label := if forward then "insert 2" else "remove 4"
      let moved := table.filter fun row => row.head? == some label
      let first := moved.head?.getD []
      unless first.take 6 == [label,"0","0","1","3",if direct then "off" else "9"] &&
          first[7]? == some (if direct then "-" else "#/sink=999") &&
          (moved.getLast?.getD [])[2]? == some (if direct then "0" else "999") do
        throw (IO.userError "first reading of a moved frozen row")

def nestedFreeze := contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"sink":{"type":"number"},
  "rows":{"type":"array","prefixItems":[
    {"type":"object","properties":{"sub":{"type":"object","controls":{"active":"/on === 1"},
      "properties":{"mode":{"type":"number"},"v":{"type":"number"}}}}},
    {"type":"object","properties":{"sub":{"type":"object",
      "properties":{"mode":{"type":"number"},"v":{"type":"number"}},
      "allOf":[{"controls":{"active":"./v === undefined"},
        "properties":{"w":{"type":"number","default":9}}}]}}}
  ]}}}"#
#eval show IO Unit from do
  let init := contract_json% r#"{"on":1,"sink":0,"rows":[{"sub":{"mode":1,"v":3}}]}"#
  let path : Addr := [.key "rows",.index 1,.key "sub"]
  let watch := [[.key "sink"],path ++ [.key "v"],path ++ [.key "w"]]
  let hide := ("set",contract_json% r#"["on",0]"#)
  let move := ("insert",contract_json% r#"["rows",0,{}]"#)
  for cmds in [[move],[hide,move]] do
    let result := run firstMoveHost 40 8 nestedFreeze (RowReading.script init watch cmds)
    IO.println (render result)
    let .ok table := result | throw (IO.userError "nested frozen move")
    let moved := table.filter fun r => (r.head?.getD "").startsWith "insert"
    unless !moved.isEmpty && moved.all (fun r =>
        (r.drop 2).take 3 == ["0","3","off"] && r[6]? == some "-") do
      throw (IO.userError "dormant child moved with a live row")


def reservedSlot := contract_json% r#"{"type":"object","properties":{
  "on":{"type":"number"},"sink":{"type":"number"},
  "flag":{"type":"number","default":9,"controls":{"active":"/rows/0 === 88"}},
  "rows":{"type":"array","prefixItems":[{"type":"number","controls":{"active":"/on === 1"}}]}}}"#

def slotHost : Host := { RowReading.host with
  active := fun s code => if code == "/rows/0 === 88" then
    some fun r _ => numberAt r [.key "rows",.index 0] == some 88
    else RowReading.host.active s code
  inject := fun d => match d with
    | [.key "properties",.key "flag"] => some fun _ v _ =>
      if v == some 9 then [(Address.key [.key "sink"],some (.number 999))] else []
    | _ => none
  permits := fun _ _ j => j == Address.key [.key "sink"] }

#eval show IO Unit from do
  let watch : List Addr := [[.key "sink"],[.key "flag"],[.key "rows"],[.key "rows",.index 0]]
  for (op,rs,args) in [
      ("remove",[Data.num 77,.num 88],contract_json% r#"["rows",0]"#),
      ("push",[],contract_json% r#"["rows",88]"#),
      ("insert",[],contract_json% r#"["rows",0,88]"#)] do
    let init := Data.obj [("on",.num 0),("sink",.num 0),("rows",.arr rs)]
    let result := run slotHost 40 8 reservedSlot (RowReading.script init watch [(op,args),on]) slots
    IO.println (render result)
    let .ok table := result | throw (IO.userError "reserved slot")
    unless table.contains [op ++ " 1","0","0","off","[undefined]","off","-","-","true"] &&
        (table.getLast?.getD []).take 6 == ["set 2","2","999","9","[88]","88"] do
      throw (IO.userError ("preview leaked reserved slot " ++ op))

def grantDoc := contract_json% r#"{
  "type": "object",
  "properties": {
    "trigger": { "type": "number" },
    "on": { "type": "number", "controls": { "derived": "../trigger" } },
    "flag": { "type": "number" },
    "p": {
      "type": "object",
      "controls": { "active": "/on === 1" },
      "properties": {
        "sub": {
          "type": ["object", "null"],
          "properties": {
            "x": {
              "type": "number",
              "default": 5,
              "controls": { "active": "/flag === 1" }
            }
          }
        }
      }
    }
  }
}"#

def grantHost : Host := { RowReading.host with
  active := fun s code => match code with
    | "/flag === 1" => some fun r _ =>
        (Engine.numeric Nat).take (read? r [.key "flag"]).join == some 1
    | _ => RowReading.host.active s code
  derived := fun s code => match code with
    | "../trigger" => some (Services.unary "trigger" id)
    | _ => RowReading.host.derived s code
  inject := fun d => match d with
    | [.key "properties", .key "p", .key "properties", .key "sub", .key "properties", .key "x"] =>
        some fun _ v _ => if v == some 5 then [(Address.key [.key "flag"], some (.number 0))] else []
    | [.key "properties", .key "flag"] =>
        some fun _ v _ => if v == some 0 then [(Address.key [.key "p", .key "sub"], some .null)] else []
    | _ => none
  permits := fun _ _ j =>
    j == Address.key [.key "flag"] || j == Address.key [.key "p", .key "sub"] }

-- An implicit object is only the route to x. An explicit object has
-- its own claim even when x disappears before the end of settlement.
#eval show IO Unit from do
  let watch : List Addr := [[.key "on"],[.key "flag"],[.key "p"],
    [.key "p",.key "sub"],[.key "p",.key "sub",.key "x"]]
  for (payload,expected) in [
      ([], "null"), ([("p",Data.obj [])], "null"),
      ([("p",contract_json% r#"{"sub":{}}"#)], "object")] do
    for (name,steps) in [
        ("boot",[]),
        ("direct",[("set",contract_json% r#"["on",1]"#)]),
        ("wave",[("set",contract_json% r#"["trigger",1]"#)])] do
      let initial := Data.num (if name == "boot" then 1 else 0)
      let input := Data.obj ([("trigger",initial),("on",initial),("flag",.num 1)] ++ payload)
      let result := run grantHost 40 8 grantDoc (RowReading.script input watch steps)
      IO.println (render result)
      let last := if name == "boot" then ["1","1","object","object","5"]
        else ["1","0","object",expected,"off"]
      if name == "boot" then
        let .ok a := compile grantHost 40 grantDoc | throw (IO.userError "compile")
        let some t := Commands.start a input | throw (IO.userError "start")
        let sub := Address.key [.key "p",.key "sub"]
        unless t.1.1.held sub == (expected == "object") &&
            t.1.1.held (Address.key [.key "p",.key "sub",.key "x"]) do
          throw (IO.userError "independent entry marks")
      unless (settled result).bind List.getLast? == some last do
        throw (IO.userError ("grant " ++ name ++ " expected " ++ expected))

-- A survivor crosses two unassigned positions with a hidden child.
-- Presence of a public slot never implies that its private row was deleted.
def shuttle := contract_json% r#"{
  "type":"object","properties":{
    "on":{"type":"number"},
    "rows":{"type":"array","prefixItems":[{
      "type":"object","properties":{
        "a":{"type":"number"},
        "b":{"type":"number","controls":{"active":"/on === 1"}}
      }
    }]}
  }}"#

def shuttleValue : Tree.Raw Nat → String
  | some (.array a) =>
    let showRow := fun r => match r with
      | some (.object o) => "{" ++ String.intercalate "," (["a","b","e"].filterMap fun k =>
          (o.read k).map fun v => k ++ "=" ++ showValue (some v)) ++ "}"
      | v => showValue v
    "[" ++ String.intercalate "," (a.items.map showRow) ++ "]"
  | r => showValue r

#eval show IO Unit from do
  let watch : List Addr := [[.key "on"],[.key "rows"],[.key "rows",.index 0,.key "b"]]
  let hide := ("set",contract_json% r#"["on",0]"#)
  let add := ("insert",contract_json% r#"["rows",0,{"a":2}]"#)
  let drop := ("remove",contract_json% r#"["rows",0]"#)
  for ext in [false,true] do
    let init := if ext then contract_json% r#"{"on":1,"rows":[{"a":1,"b":77,"e":4}]}"#
                else contract_json% r#"{"on":1,"rows":[{"a":1,"b":77}]}"#
    let extra := if ext then ",e=4" else ""
    let row := "{a=1" ++ extra ++ "}"
    let visible := ["1","[{a=1,b=77" ++ extra ++ "}]","77"]
    let hidden := ["0","[" ++ row ++ "]","off"]
    let away := ["0","[{a=2}," ++ row ++ "]","off"]
    let far := ["0","[{a=2},{a=2}," ++ row ++ "]","off"]
    for (steps,expected) in [
        ([hide,add,drop,on],[visible,hidden,away,hidden,visible]),
        ([hide,add,add,drop,drop,on],[visible,hidden,away,far,away,hidden,visible]),
        ([hide,add,("set",contract_json% r#"["rows",[{"a":2},{"a":3}]]"#),drop,on],
          [visible,hidden,away,["0","[{a=2},{a=3}]","off"],["0","[{a=3}]","off"],
            ["1","[{a=3}]","undefined"]])] do
      let result := run RowReading.host 40 8 shuttle (RowReading.script init watch steps) shuttleValue
      IO.println (render result)
      unless settled result == some expected do throw (IO.userError "opaque round trip")

def wrapPath (deep : List Bool) (item value : Data) : Data × Data × Addr :=
  deep.foldr (fun arr (s,d,p) =>
    if arr then (wrapSub s,Data.obj [("sub",.arr [d])],Step.key "sub" :: .index 0 :: p)
    else (Data.obj [("type",.arr [.str "object",.str "null"]),("properties",.obj [("p",s)])],
      .obj [("p",d)],.key "p" :: p)) (item,value,[Step.key "v"])

-- Run the wider cross product explicitly, outside the default build.
def compareFirst : IO Unit := do
  let mut count := 0
  let mut failed := 0
  for shape in [[],[false],[true],[true,false],[false,true],[true,true]] do
    for (spec,mode) in [(conditional,Data.str "1"),(omitted,.str ""),(conditional,.num 1)] do
      let (item,row,path) := wrapPath shape spec (.obj [("mode",mode),("v",.num 3)])
      let doc := Data.obj [("type",.str "object"),("properties",.obj [
        ("rows",.obj [("type",.str "array"),("items",item)])])]
      let data := Data.obj [("rows",.arr [row])]
      let old := contract_json% r#"{"rows":[null]}"#
      let rs := Data.str "rows"
      for (op,init,steps) in [("boot",data,[]),
          ("push",contract_json% r#"{"rows":[]}"#,[("push",.arr [rs,row])]),
          ("insert",old,[("insert",.arr [rs,.num 0,row])]),
          ("set",old,[("set",.arr [rs,.arr [row]])]),
          ("merge",old,[("merge",data)]),("overwrite",old,[("overwrite",data)])] do
        let watch := [Step.key "rows" :: .index 0 :: path]
        let result := run firstHost 40 8 doc (RowReading.script init watch steps)
        IO.println s!"{repr shape} {op} {showValue (some mode.value)}\n{render result}"
        count := count + 1
        let rows := match result with | .ok rows => rows | _ => []
        let label := if op == "boot" then op else op ++ " 1"
        let selected := rows.filter (fun r => r.head? == some label)
        if (selected.head?.getD []).take 3 != [label,"0","3"] ||
            (selected.getLast?.getD [])[2]? != some "3" then
          failed := failed + 1
          IO.println s!"DIFF {repr shape} {op} {showValue (some mode.value)}\n{render result}"
  IO.println s!"SUMMARY first-read differences {failed} / {count}"
  unless failed == 0 do throw (IO.userError "first-read mismatch")

end Checks.Blueprint.Contract.BoundaryAudit

def main : IO Unit := Checks.Blueprint.Contract.BoundaryAudit.compareFirst
