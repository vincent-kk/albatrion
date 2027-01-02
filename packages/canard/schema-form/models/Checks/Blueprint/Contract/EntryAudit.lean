import Checks.Blueprint.Contract.RowReading

namespace Checks.Blueprint.Contract.EntryAudit
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr)
open Scenario
local instance : DecidableEq Step := Schema.eqStep

-- Print finite inputs alongside the field trace so a failure can be replayed.
def json : Data → String
  | .obj xs => "{" ++ String.intercalate "," (xs.map fun x => reprStr x.1 ++ ":" ++ json x.2) ++ "}"
  | .arr xs => "[" ++ String.intercalate "," (xs.map json) ++ "]"
  | x => showValue (some x.value)
termination_by d => sizeOf d
decreasing_by
  all_goals
    rename_i h
    have lt := List.sizeOf_lt_of_mem h
    simp only [Data.arr.sizeOf_spec,Data.obj.sizeOf_spec]
    first | omega | cases ‹String × Data›; simp_all only [Prod.mk.sizeOf_spec]; omega

abbrev Steps := List (String × Data)
structure Case where
  label : String
  doc : Data
  input : Data
  steps : Steps
  owner : Addr
  path : Addr
  bindings : Host := RowReading.host

-- Probe the first element as well as array length. All tested non-object
-- originals are scalars, empty arrays or singleton arrays of numbers.
def describe (v : Tree.Raw Nat) :=
  match v with
  | some (.array a) =>
    if a.length == 0 then "[]" else showValue v ++ " [0]=" ++ showValue (read? v [.index 0]).join
  | _ => showValue v

def observe (c : Case) (a : Model) (t : State) :=
  let raw := t.1.1.root
  let pub := Engine.root a t
  let atPath := fun r p => describe (read? r p).join
  -- Partition.strip keeps only the extent of an array without declared items.
  -- Check its elements after combining extras in the field and public views.
  [showValue (read? raw c.owner).join,atPath raw c.path,cell describe a t c.owner,cell showValue a t c.path,
    atPath pub c.owner,atPath pub c.path]

def script (c : Case) := RowReading.script c.input [[.key "on"],c.owner,c.path] c.steps

-- Scenario.trace is the checked bounded run. Record the original and
-- public projections as well as the usual input component readings.
def inspect (c : Case) : Result (Table × List String) := do
  let b ← compileInput (withKeys c.bindings (script c)) 40 c.doc
  let a := b.program
  let header := ["step","wave","on","raw owner","raw child","field owner","field child",
    "public owner","public child","derived","inject","fixed"]
  let mut out := [header,header.map (fun _ => "---")]
  let mut current := Commands.start a c.input
  let mut past := []
  let mut result := []
  for (cmd,args) in ("boot",Data.null) :: c.steps do
    if cmd != "boot" then
      let some t := current | throw "missing prior"
      let (u,h) ← Commands.submit b t c.doc c.input cmd args
      current := u
      past := h
    let some initial := current | throw (cmd ++ " structure limit 40")
    unless initial.1.1.shape.isSome do throw (cmd ++ " structure limit 40")
    let some (last,hist) := trace a initial past 8 | throw (cmd ++ " wave limit 8")
    let some (z,_) := last | throw (cmd ++ " structure limit 40")
    let states := (hist.reverse.filterMap (fun cur => cur.map Prod.fst)) ++ [z]
    for (s,i) in states.zipIdx do
      let m := a.attached s.2
      out := out ++ [[cmd,toString i,cell showValue a s [.key "on"]] ++ observe c a s ++
        [changes (Tree.formulas m s.1.1),changes (Tree.injections m s.1.1),toString (i+1 == states.length)]]
    current := some z
    result := observe c a z
  return (out, result)

def controls := ("controls",contract_json% r#"{"active":"/on === 1"}"#)
def given (b : Bool) (x : String × Data) := if b then [x] else []
def num := contract_json% r#"{"type":"number"}"#
def setOn : String × Data := ("set",contract_json% r#"["on",1]"#)
def setX : String × Data := ("set",contract_json% r#"["x",1]"#)
def name (active give : Bool) : Data :=
  .obj ([("type",.str "string")] ++ given give ("default",.str "n") ++ given active controls)

-- Compare identical end conditions without a competing formula or owner default.
def sample (place via : String) (raw : Option Data) (ty : Data := .str "object")
    (give := true) (own : Option Data := none) (deep := false) (numericDefault : Option Data := none) : Case :=
  let row := place.startsWith "row"
  let child := place.endsWith "child"
  let item := place == "row-item"
  let leaf := match numericDefault with
    | none => name child give
    | some d => .obj ([("type",.str "number"),("default",d)] ++ given child controls)
  let props := if deep then Data.obj [("part",.obj [("type",.str "object"),("properties",.obj [("name",leaf)])])]
    else .obj [("name",leaf)]
  let obj := Data.obj ([("type",ty),("properties",props)] ++ own.toList.map ("default",·) ++
    given ((!row && !child) || item) controls)
  let target := if row then Data.obj ([("type",.str "array"),("items",obj)] ++
    given (!child && !item) controls) else obj
  let key := if row then "rows" else "p"
  let calculated := via == "derived"
  let on := if calculated then contract_json% r#"{"type":"number","controls":{"derived":"../x"}}"# else num
  let doc := Data.obj [("type",.str "object"),("properties",.obj
    ([("on",on),(key,target)] ++ given calculated ("x",num)))]
  let value := if row then (raw.map (fun v => Data.arr [v])) else raw
  let data := value.toList.map (key,·)
  let first := if via == "boot" then 1 else 0
  let init := Data.obj ([(if calculated then "x" else "on",.num first)] ++ data)
  let steps := match via with
    | "boot" => []
    | "derived" => [setX]
    | "merge" => [("merge",contract_json% r#"{"on":1}"#)]
    | "overwrite" => [("overwrite",.obj ([("on",.num 1)] ++ data))]
    | _ => [setOn]
  let p := [Step.key key] ++ if row then [.index 0] else []
  let tail := if deep then [Step.key "part",.key "name"] else [.key "name"]
  ⟨place ++ "/" ++ via,doc,init,steps,p,p ++ tail,RowReading.host⟩

def fill : Data := contract_json% r#"{"name":"q"}"#
def hidden (raw payload : Data) (overwrite := false) :=
  let c := sample "row-parent" "direct" (some raw)
  let cmd := if overwrite then "overwrite" else "merge"
  let input := Data.obj (given overwrite ("on",.num 0) ++ [("rows",payload)])
  {c with label := "hidden/" ++ cmd, steps := (cmd,input) :: c.steps}

def original := [
  sample "row-parent" "direct" (some .null),
  hidden .null (.arr [.num 3]),hidden .null (.arr [fill]),hidden .null (.arr [fill]) true,
  hidden (.obj []) (.arr [fill]),
  sample "p-parent" "boot" (some .null),sample "p-parent" "direct" (some .null),
  sample "p-parent" "direct" none,sample "p-parent" "direct" (some .null) (own := some (.obj [])),
  sample "p-parent" "direct" (some (.num 3)),sample "p-child" "direct" (some .null),
  sample "p-child" "direct" none,sample "row-child" "direct" (some .null),
  {(sample "row-child" "direct" (some (.obj []))) with
    steps := [("delete",contract_json% r#"[["rows",0]]"#),setOn]}]

def movers (raw : Data) (ty : Data) : List Case :=
  let row := Data.obj [("type",ty),("properties",.obj [("name",name false true)])]
  let bare := Data.obj [("type",ty)]
  let doc := fun a b => Data.obj [("type",.str "object"),("properties",.obj [
    ("rows",.obj [("type",.str "array"),("prefixItems",.arr [a]),("items",b)])])]
  let mk := fun (label : String) a b xs steps (j : Nat) =>
    let p := [Step.key "rows",.index j]
    Case.mk label (doc a b) (.obj [("rows",.arr xs)]) steps p (p ++ [.key "name"]) RowReading.host
  let empty := Data.obj []
  let key := Data.str "rows"
  [mk "insert-survivor" bare row [raw] [("insert",.arr [key,.num 0,empty])] 1,
   mk "remove-survivor" row bare [empty,raw] [("remove",.arr [key,.num 0])] 0,
   mk "insert-new" row bare [empty] [("insert",.arr [key,.num 0,raw])] 0,
   mk "push" row row [] [("push",.arr [key,raw])] 0,
   mk "set-array" row row [empty] [("set",.arr [key,.arr [raw]])] 0,
   mk "merge-array" row row [empty] [("merge",.obj [("rows",.arr [raw])])] 0,
   mk "overwrite-array" row row [empty] [("overwrite",.obj [("rows",.arr [raw])])] 0]

def switches (raw : Data) : List Case :=
  let parent := contract_json% r#"{"type":["object","number"],"properties":{"name":{"type":"string","default":"n"}}}"#
  let key := Data.str "p"
  let target := Data.arr [.str "rows",.num 0]
  let make := fun (row : Bool) (cmd : String) =>
    let k := if row then "rows" else "p"
    let prop := if row then Data.obj [("type",.str "array"),("items",parent)] else parent
    let p := [Step.key k] ++ if row then [.index 0] else []
    let value := fun (x : Data) => Data.obj [(k,if row then .arr [x] else x)]
    let doc := Data.obj [("type",.str "object"),("properties",.obj [(k,prop)])]
    let arg := if cmd == "set" then Data.arr [if row then target else key,raw] else value raw
    Case.mk (k ++ "-" ++ cmd) doc (value (.num 7)) [(cmd,arg)] p (p ++ [.key "name"]) RowReading.host
  [make false "set",make false "merge",make false "overwrite",make true "set"]


-- Source and destination have distinct row declarations. Only the
-- transition from an inactive item to an active item grants its default.
def movedOwner (reverse hidden : Bool) (raw : Data) : Case :=
  let fromRow := Data.obj ([("type",.str "object")] ++ given hidden controls)
  let toRow := contract_json% r#"{"type":"object","default":{}}"#
  let (first,later) := if reverse then (toRow,fromRow) else (fromRow,toRow)
  let doc := Data.obj [("type",.str "object"),("properties",.obj [
    ("on",num),("rows",.obj [("type",.str "array"),("prefixItems",.arr [first]),("items",later)])])]
  let p := [Step.key "rows",.index (if reverse then 0 else 1)]
  let init := Data.obj [("on",.num 0),("rows",.arr (if reverse then [.obj [],raw] else [raw]))]
  let cmd := if reverse then ("remove",Data.arr [.str "rows",.num 0])
    else ("insert",Data.arr [.str "rows",.num 0,.obj []])
  ⟨cmd.1 ++ "/owner",doc,init,[cmd],p,p ++ [.key "name"],RowReading.host⟩

def reopen (c : Case) (calculated : Bool) :=
  let k := if calculated then "x" else "on"
  {c with steps := c.steps ++ [("set",Data.arr [.str k,.num 0])] ++ c.steps ++
    [("reset",Data.bool true)] ++ c.steps}

-- The input x also drives /on through a host function. Only this family
-- binds inject. It shares the same trigger value as the derived cases.
def injectHost : Host := {RowReading.host with
  inject := fun d => match d with
    | [.key "properties",.key "x"] =>
      some (fun _ v _ => v.toList.map fun n => (Address.key [.key "on"],some (.number n)))
    | _ => none
  permits := fun _ k j => k == Address.key [.key "x"] && j == Address.key [.key "on"]}

def injected (place : String) (r : Data) (ty : Data) :=
  let c := sample place "direct" (some r) ty
  let ps := match c.doc.get "properties" with
    | some (.obj fields) => fields
    | _ => []
  let payload := match c.input with
    | .obj fields => fields
    | _ => []
  {c with label := place ++ "/inject", doc := .obj [("type",.str "object"),
    ("properties",.obj (("x",num) :: ps))],input := .obj (("x",.num 0) :: payload),steps := [setX],bindings := injectHost}

-- Columns are original, field and public values of the owner and child.
abbrev Probe := List String
def withName (s : String) : Probe :=
  ["object", reprStr s, "object", reprStr s, "object", reprStr s]

def populated := withName "n"

def preserved (raw : Data) (row : Bool) (interpreted : Option String := none) : Probe :=
  let v := describe (some raw.value)
  let reading := interpreted.getD v
  let pub := if !row && reading == "[]" then "undefined" else reading
  [showValue (some raw.value), "undefined", reading, "off", pub, "undefined"]

def vacant (raw : Data) : Probe :=
  [showValue (some raw.value), "undefined", "undefined", "undefined", "undefined", "undefined"]

def evaluate (c : Case) : IO Probe := do
  IO.println (c.label ++ "\n" ++ json c.doc ++ "\n" ++ json (script c))
  match inspect c with
  | .error e => throw (IO.userError (c.label ++ " " ++ e))
  | .ok (rows,result) =>
    IO.println (render (.ok rows))
    return result

def compare (group : String) (tests : List (Case × Probe)) : IO Unit := do
  let mut failures := []
  for (c,expected) in tests do
    let result ← evaluate c
    if result != expected then
      failures := c.label :: failures
      IO.println s!"DIFF {c.label} expected {reprStr expected} got {reprStr result}"
  for label in failures.eraseDups do
    IO.println s!"  {label} {failures.count label}"
  IO.println s!"SUMMARY {group} differences {failures.length} / {tests.length}"
  unless failures.isEmpty do throw (IO.userError ("entry regression in " ++ group))

def kinds : List (Data × String) :=
  [(.null,"null"),(.num 3,"number"),(.str "abc","string"),(.bool false,"boolean"),
   (.arr [],"array"),(.arr [.num 9],"array")]
def union (tag : String) := Data.arr [.str "object",.str tag]
def places := ["p-parent","p-child","row-parent","row-item","row-child"]
def modes := ["boot","direct","merge","overwrite","derived"]

def grid (make : String → String → Data → String → Case × Probe) :=
  places.flatMap fun place => modes.flatMap fun via =>
    kinds.map fun (raw,k) => make place via raw k

-- Only /on controls entry. The hidden payload has no other readers here.
def interference : IO Unit := do
  let mut tests := []
  for raw in [Data.null,.num 3,.str "s",.bool true,.arr [.num 2],.obj [],fill] do
    for ty in [Data.str "object",union "null"] do
      let c := sample "row-parent" "direct" (some raw) ty
      let baseline ← evaluate c
      for payload in [Data.arr [],.arr [.null],.arr [.num 3],.arr [.obj []],
          .arr [fill],.arr [fill,fill],.arr [.arr []]] do
        for overwrite in [false,true] do
          tests := ({(hidden raw payload overwrite) with doc := c.doc},baseline) :: tests
  compare "hidden" tests.reverse

-- Readability and storage are separate observations. A bad default must
-- neither erase an existing original nor manufacture a parent.
def defaultCases : List (Case × Probe) :=
  places.flatMap fun p => modes.flatMap fun via =>
    let make := fun (r : Data) (d : Data) => sample p via (some r) (numericDefault := some d)
    let bad := Data.str "abc"
    let original := Data.obj [("name",.str "invalid")]
    let publicOwner := if p.startsWith "row" then "object" else "undefined"
    [(make .null bad, vacant .null),
     (make original bad, ["object",reprStr "invalid","object","undefined",publicOwner,"undefined"]),
     (make .null (.str "123"), ["object",reprStr "123","object","123","object","123"]),
     (make (.obj [("name",.num 7)]) bad, ["object","7","object","7","object","7"]),
     (sample p via (some .null) (give := false) (own := some bad),vacant .null)]

def audit : IO Unit := do
  compare "default-readability" (defaultCases ++
    modes.map fun via =>
      (sample "p-child" via none (numericDefault := some (.str "abc")),
       List.replicate 6 "undefined"))
  compare "reported" (original.map (·,populated))
  compare "unreadable" (grid fun p v r _ => (sample p v (some r),populated))
  compare "deep" (grid fun p v r _ => (sample p v (some r) (deep := true),populated))
  compare "no-default" (grid fun p v r _ => (sample p v (some r) (give := false),vacant r))
  compare "existing" (places.flatMap fun p => modes.map fun v =>
    (sample p v (some fill),withName "q"))
  compare "continuing" (["p-child","row-child"].flatMap fun p =>
    kinds.map fun (r,_) =>
      let c := sample p "boot" (some fill)
      let target := if p == "p-child" then Data.str "p" else .arr [.str "rows",.num 0]
      ({c with label := p, steps := [("set",.arr [target,r])]},vacant r))
  compare "union" (grid fun p v r k => (sample p v (some r) (union k),preserved r (p.startsWith "row")))
  compare "own-default" ([(Data.null,"null"),(.num 7,"number"),(.arr [],"array")].flatMap fun (d,k) =>
    ["p-parent","row-parent","row-item"].flatMap fun p =>
      ["boot","direct","derived"].map fun v =>
        (sample p v (some (.str "abc")) (union k) (own := some d),preserved d (p != "p-parent")))
  compare "coercion" (places.flatMap fun p => modes.map fun v =>
    (sample p v (some (.str "123")) (union "number"),preserved (.str "123") true (some "123")))
  compare "moves" (kinds.flatMap fun (r,k) =>
    (movers r (.str "object")).map (·,populated) ++
    (movers r (union k)).map (·,preserved r true))
  compare "switch" ([(Data.null,populated),(.str "abc",populated),
    (.str "123",preserved (.str "123") false (some "123")),(.num 9,preserved (.num 9) false)].flatMap
      fun (r,goal) => (switches r).map (·,goal))
  compare "owner-move" ([true,false].flatMap fun rev =>
    [true,false].flatMap fun hidden => kinds.map fun (r,_) =>
      let owner := if hidden then "object" else "undefined"
      let raw := if hidden then owner else showValue (some r.value)
      (movedOwner rev hidden r,[raw,"undefined",owner,"off",owner,"undefined"]))
  compare "array-switch" ([Data.arr [],.arr [.num 7],.arr [fill]].flatMap fun r =>
    (switches r).map (·,populated))
  compare "inject" (places.flatMap fun p => kinds.flatMap fun (r,k) =>
    [(injected p r (.str "object"),populated),
     (injected p r (union k),preserved r (p.startsWith "row"))])
  compare "reopen-reset" (places.flatMap fun p => ["direct","derived"].flatMap fun via =>
    [(reopen (sample p via (some .null)) (via == "derived"),populated),
     (reopen (sample p via (some .null) (union "null")) (via == "derived"),preserved .null true),
     (reopen (sample p via (some fill)) (via == "derived"),withName "q")])
  interference

end Checks.Blueprint.Contract.EntryAudit

-- Keep the full matrix out of the ordinary library build.
def main : IO Unit := Checks.Blueprint.Contract.EntryAudit.audit
