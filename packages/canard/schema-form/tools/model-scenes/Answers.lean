-- Compiled driver for the Lean model: reads one form per line and prints what
-- the model answers after every input. `model-worker.mjs` builds and runs it for generation and shrinking.
-- This adapter binds JSON, conversions, expressions, member access, handlers and context. Settlement belongs to models/.
import Checks.Blueprint.AddressSplit
import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

open Checks.Blueprint.Contract Checks.Blueprint.Contract.Scenario
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)

namespace Answers
local instance : DecidableEq Step := Schema.eqStep

/-- JSON keys must not alias array positions or inherited JavaScript properties. -/
def inherited (key : String) : Bool :=
  ["constructor","__proto__","toString","toLocaleString","valueOf","hasOwnProperty",
   "isPrototypeOf","propertyIsEnumerable","__defineGetter__","__defineSetter__",
   "__lookupGetter__","__lookupSetter__"].contains key

/-! ## Reading a document. Property order matters to a form, so objects keep it. -/
section
open Lean Std.Internal.Parsec Std.Internal.Parsec.String

def members {α : Type} (close : Char) (item : Parser α) : Parser (List α) := do
  skip
  ws
  if (← peek!) == close then
    skip
    return []
  let first ← item
  let rest ← many (do let _ ← pchar ','; ws; item)
  let _ ← pchar close
  return first :: rest.toList

def value : Nat → Parser Data
  | 0 => fail "document too deep"
  | n+1 => do
    let v ← match ← peek! with
      | '{' => Data.obj <$> members '}' (do
          let _ ← pchar '"'
          let name ← Json.Parser.str
          if name.toNat?.isSome || inherited name || name == "~" then fail "unsupported property name"
          ws
          let _ ← pchar ':'
          ws
          return (name,← value n))
      | '[' => Data.arr <$> members ']' (value n)
      | _ => match ← Json.Parser.anyCore 1 with
        | .str "~" => fail "reserved vacancy marker"
        | .str s => pure (.str s)
        | .bool b => pure (.bool b)
        | .null => pure .null
        | .num x =>
          let .ok k := (Json.num x).getNat? | fail "expected a natural number"
          pure (.num k)
        | _ => fail "expected a scalar"
    ws
    return v

def parse (s : String) : Except String Data := Parser.run (ws *> value (s.length + 1) <* eof) s
end

/-! ## Host bindings for paths, arithmetic and conditions. -/

/-- Split `../a/0` into the steps up from the use site and the names below them; no steps for a path from the root. -/
def split (s : String) : Option Nat × List String :=
  let parts := (s.splitOn "/").filter (· ≠ "")
  let down := parts.filter fun x => x ≠ "." && x ≠ ".."
  (if s.startsWith "/" then none else some (parts.filter (· == "..")).length,down)

/-- The step a name of a reading spells. `Route.coordinate` has the rule for writes too: a list takes canonical positions
only, so `01` is a key, and a list has no value at a key. -/
def stepOf (name : String) : Step :=
  (Route.coordinate (N := Nat) (fun (_ : Unit) kind => kind == .array) [()] none name).getD (.key name)

/-- The address a reading names. A relative reference above the root has no value. -/
def resolve (s : String) (p : Addr) : Option Addr :=
  let step := stepOf
  match split s with
  | (none,q) => some (q.map step)
  | (some n,q) => Reference.relative n (q.map step) p

/-- The names from the root that a handler's target spells. Only the write tells a key from a position. -/
def targetNames (s : String) (p : Addr) : Option (List String) :=
  match split s with
  | (none,names) => some names
  | (some n,names) => Checks.Blueprint.AddressSplit.absolute p n names

def same : Raw Nat → Raw Nat → Bool
  | none,none | some .null,some .null => true
  | some (.number a),some (.number b) => a == b
  | some (.string a),some (.string b) => a == b
  | some (.boolean a),some (.boolean b) => a == b
  | _,_ => false

/-- The undeclared root binding is visible only to the context operand. -/
def contextKey := "$modelContext"

/-- JavaScript counts UTF-16 code units. -/
def textLength (s : String) : Nat :=
  s.foldl (fun n c => n + if c.toNat > 65535 then 2 else 1) 0

/-- A fragment shares its owner's use site. A row can have any index, so climb through its template. -/
def ownerPath : Addr → Addr
  | .key "properties" :: .key name :: tail => .key name :: ownerPath tail
  | .key "items" :: tail => .index 0 :: ownerPath tail
  | .key "prefixItems" :: .index i :: tail => .index i :: ownerPath tail
  | _ :: tail => ownerPath tail
  | [] => []

/-- A gate returns Bool, so unsupported receivers must fail at binding, before a wave can read them as false. -/
def declaredType (line : Data) (site : Addr) (path : String) : Option String := do
  let schema ← line.get "schema"
  let address ← resolve path (ownerPath site)
  let field ← address.foldlM (fun parent step => do
    match step with
    | .key name => (← parent.get "properties").get name
    | .index i =>
      if let some (.arr entries) := parent.get "prefixItems" then
        if let some entry := entries[i]? then return entry
      parent.get "items") schema
  let some (.str kind) := field.get "type" | none
  return kind

/-- Reject prototype and index spellings supplied to a string key, including through scalar conversion. -/
def unsafeKey (line : Data) (path : String) : Bool :=
  let key := (path.splitOn "/").getLast?.getD ""
  let invalid := fun value => match value with
    | Data.str name => inherited name || name.toNat?.isSome
    | .num _ => true
    | _ => false
  (line.index []).any fun (address,data) =>
    match data with
    | .arr [target,value] =>
      let last := match target with | .arr parts => parts.getLast? | other => some other
      last.any (fun name => match name with | .str s => s == key && invalid value | _ => false)
    | _ =>
      match address.reverse with
      | .key "default" :: .key "controls" :: .key field :: _ | .key "default" :: .key field :: _ =>
        field == key && invalid data
      | .key field :: _ => field == key && invalid data
      | _ => false

/-- Only a missing property is undefined. A missing receiver throws even for inequality. -/
def lookupKey (base key : Raw Nat) : Option (Raw Nat) := do
  let some (.object fields) := base | none
  match key with
  | some (.string name) => return fields.read name
  | none => return fields.read "undefined"
  | _ => none

/-- Names that a string, number, boolean or array answers in JavaScript although no data holds them. -/
def builtin (key : String) : Bool :=
  ["anchor","at","big","blink","bold","charAt","charCodeAt","codePointAt","concat","copyWithin","endsWith",
   "entries","every","fill","filter","find","findIndex","findLast","findLastIndex","fixed","flat","flatMap",
   "fontcolor","fontsize","forEach","includes","indexOf","isWellFormed","italics","join","keys","lastIndexOf",
   "length","link","localeCompare","map","match","matchAll","normalize","padEnd","padStart","pop","push",
   "reduce","reduceRight","repeat","replace","replaceAll","reverse","search","shift","slice","small","some",
   "sort","splice","split","startsWith","strike","sub","substr","substring","sup","toExponential","toFixed",
   "toLocaleLowerCase","toLocaleUpperCase","toLowerCase","toPrecision","toReversed","toSorted","toSpliced",
   "toUpperCase","toWellFormed","trim","trimEnd","trimLeft","trimRight","trimStart","unshift","values","with"].contains key

/-- Reading a property of a missing value or null throws. Only an object holds a property that `builtin` does not name. -/
def readProperty (name : String) : Raw Nat → Option (Raw Nat)
  | none | some .null => none
  | some (.object fields) => some (fields.read name)
  | some _ => some none

/-- The result of `typeof`: null, objects and arrays are all "object". -/
def typeName : Raw Nat → String
  | none => "undefined"
  | some (.string _) => "string"
  | some (.number _) => "number"
  | some (.boolean _) => "boolean"
  | some _ => "object"

def readOperand (path : String) (root : Raw Nat) (site : Addr) : Raw Nat :=
  (resolve path site).bind (fun address => (read? root address).join)

section
open Std.Internal.Parsec Std.Internal.Parsec.String

def quoted : Parser String :=
  pchar '\'' *> manyChars (satisfy fun c => c != '\'' && c != '\\' && c != '\n' && c != '\r') <* pchar '\''

def natural : Parser Nat := do
  let digits ← many1Chars (satisfy Char.isDigit)
  let some n := digits.toNat? | fail "expected a natural number"
  if toString n != digits then fail "leading zero"
  return n

def literal : Parser (Raw Nat) :=
  (skipString "undefined" *> pure none) <|> (skipString "null" *> pure (some .null)) <|>
  (skipString "true" *> pure (some (.boolean true))) <|> (skipString "false" *> pure (some (.boolean false))) <|>
  ((fun s => some (Value.string (Number := Nat) s)) <$> quoted) <|> ((fun n => some (Value.number n)) <$> natural)

/-- Parse only pointer operands. In particular an unrecognized call cannot become a missing key. -/
def operand : Parser String := do
  let origin ← pstring "/" <|> attempt (pstring "./") <|> (do
    let up ← many1 (attempt (pstring "../"))
    pure (String.join up.toList))
  let segment := many1Chars (satisfy fun c => c.isAlphanum || c == '_' || c == '-')
  let first ← segment
  let rest ← many (pchar '/' *> segment)
  let parts := first :: rest.toList
  if parts.any inherited then fail "unsupported path segment"
  return origin ++ "/".intercalate parts

def identifier : Parser String := do
  let first ← satisfy fun c => c.isAlpha || c == '_' || c == '$'
  let rest ← manyChars (satisfy fun c => c.isAlphanum || c == '_' || c == '$')
  let name := String.singleton first ++ rest
  if inherited name then fail "inherited property name"
  return name

def equality : Parser Bool :=
  (attempt (skipString " === ") *> pure true) <|> (skipString " !== " *> pure false)

def comparison (read : Raw Nat → Addr → Option (Raw Nat)) : Parser Gate := do
  let wanted ← equality
  let expected ← literal
  return fun root site => (read root site).any fun actual => same actual expected == wanted

def condition (line : Data) (site : Addr) : Parser Gate := do
  if (← attempt (skipString "(@)." *> pure true) <|> (skipString "@." *> pure true) <|> pure false) then
    let name ← identifier
    return ← comparison fun root _ => some (read? root [.key contextKey,.key name]).join
  if (← attempt (skipString "typeof " *> pure true) <|> pure false) then
    let path ← operand
    let wanted ← equality
    let name ← quoted
    unless ["undefined","object","string","number","boolean"].contains name do fail "unknown typeof result"
    return fun root atSite => (typeName (readOperand path root atSite) == name) == wanted
  if (← peek!) == '(' then
    skip
    let path ← operand
    let kind := declaredType line site path
    let base := readOperand path
    skipString ")"
    if (← peek!) == '[' then
      skip
      let key ← operand
      skipString "]"
      unless kind == some "object" && declaredType line site key == some "string" do
        fail "expected object and string key"
      if unsafeKey line key then fail "unsupported dynamic key"
      return ← comparison fun root atSite => lookupKey (base root atSite) (readOperand key root atSite)
    if (← attempt (skipString ".includes(" *> pure true) <|> pure false) then
      unless kind == some "string" do fail "expected string"
      let needle ← quoted
      skipString ")"
      return fun root site => match base root site with
        | some (.string text) => text.contains needle
        | _ => false
    skipString "."
    let name ← identifier
    if name != "length" then
      if builtin name then fail "built-in property name"
      return ← comparison fun root atSite => readProperty name (base root atSite)
    unless kind == some "array" || kind == some "string" do fail "expected array or string"
    let op ← (attempt (skipString " > ") *> pure none) <|> (some <$> equality)
    let n ← natural
    let test := fun length => match op with
      | some wanted => (length == n) == wanted
      | none => decide (length > n)
    return fun root atSite => match base root atSite with
      | some (.array rows) => test rows.length
      | some (.string value) => test (textLength value)
      | _ => false
  let path ← operand
  comparison fun root atSite => some (readOperand path root atSite)

/-- Parse every clause before any evaluation, including the short-circuited ones. -/
def gate (line : Data) (site : Addr) (s : String) : Option Gate := (Parser.run (do
  let first ← condition line site
  let rest ← many (skipString " && " *> condition line site)
  eof
  return fun root site => first root site && rest.all (fun test => test root site)) s).toOption
end

def formula (s : String) : Option Expression := do
  let (path,f) ← match s.splitOn " " with
    | [p] => some (p,(id : Nat → Nat))
    | [p,"+",n] => n.toNat?.map fun k => (p,(· + k))
    | [p,"*",n] => n.toNat?.map fun k => (p,(· * k))
    | _ => none
  return fun p => ⟨((resolve path p).map Address.key).toList,fun xs => xs.head?.join.map f⟩

/-- A target as the handler returned it: its place in the return, which keeps two spellings of one address apart, and its
names. -/
def packTarget (i : Nat) (names : List String) : String := Address.key (.index i :: names.map .key)

/-- The names of a packed target. -/
def unpackTarget (k : String) : List String := (Address.addr k).drop 1 |>.map Route.spelling

/-- A handler is a list of `{when, write}` rows; the first row whose `when` is the value, or that has none, applies.
A written `{"add": n}` is the observed number plus `n`, `{"give": v}` is the object or array `v`, and any other object
clears the target. -/
def handler (rows : List Data) : Handler := fun p v _ =>
  let hit := rows.find? fun row => match row.get "when" with
    | none => true
    | some (.num n) => v == some n
    | some _ => v.isNone
  match hit.bind (·.get "write") with
  | some (.obj ws) => ws.zipIdx.filterMap fun ((target,d),i) => (targetNames target p).map fun names =>
      (packTarget i names,match d with
        | .obj [("add",.num k)] => v.map fun n => Value.number (n + k)
        | .obj [("give",d)] => some d.value
        | .obj _ => none
        | d => some d.value)
  | _ => []

/-- The product's scalar conversions (value-acceptance in `src/core/engine/DETAIL.md`), which the model leaves to its
host: numbers and booleans read as text, number text and booleans as numbers, and the two truth words, 1 and 0 as
booleans. Number text has no leading zero. -/
def product : Wave.Schema.Interpretation Nat where
  allows := (Services.host.base []).allows
  asString
    | .number n => some (toString n)
    | .boolean b => some (toString b)
    | _ => none
  fallback
    | .boolean b => some (.number (if b then 1 else 0))
    | .number n => if n ≤ 1 then some (.boolean (n == 1)) else none
    | .string "true" => some (.boolean true)
    | .string "false" => some (.boolean false)
    | .string s =>
      let cs := s.toList
      if cs.isEmpty || !cs.all Char.isDigit || (cs.head? == some '0' && cs.length > 1) then none
      else s.toNat?.map .number
    | _ => none

def bindings (d : Data) : Host :=
  let handlers := match d.get "inject" with | some (.obj xs) => xs | _ => []
  {Services.host with
    base := fun _ => product
    active := gate d
    derived := fun _ s => formula s
    inject := fun p => match handlers.lookup (pointer p) with
      | some (.arr rows) => some (handler rows)
      | _ => none
    permits := fun _ _ _ => true}

/-! ## Targets of handlers. `Route.bindPath` resolves each name with the value just before that write. The wave itself
reads only the values of its fields there, so the tool folds the writes over the whole data and hands the wave the
addresses. -/

/-- The kinds every declaration at an address accepts. An address of the wave has the declarations the wave selected, and
one the wave does not hold has what its parent's declarations state there without a condition. An address nothing declares
is data its owner keeps, so it accepts every kind. -/
def acceptedKinds (g : Form.Schema Nat Site) (x : Layout Site) (p : Addr) : List Value.Kind :=
  let descend := fun (reached : Addr × List Site) step =>
    let next := reached.1 ++ [step]
    (next,(Schema.atSite x next).getD (g.fixedTargets reached.2 step))
  let ds := (p.foldl descend ([],(Schema.atSite x []).getD [])).2
  if ds.isEmpty then Value.Kind.all else Value.Kind.all.filter fun k => ds.all fun d => g.allows d k

/-- One declaration that stands for all of an address. -/
def place (g : Form.Schema Nat Site) (x : Layout Site) (p : Addr) : Site :=
  ⟨p,[],.regular,some ⟨acceptedKinds g x p,[]⟩⟩

/-- The declarations of one wave along the names of a target. -/
def alongNames (g : Form.Schema Nat Site) (x : Layout Site) (names : List String) : Form.Schema Nat Site where
  roots := [place g x []]
  properties d := (names[d.ptr.length]?).toList.map fun name => (name,place g x (d.ptr ++ [.key name]))
  items d i := [place g x (d.ptr ++ [.index i])]
  expand _ _ d := [d]

/-- Bind every target of one wave. A target whose names lead nowhere leads to no declaration, so the wave drops it. -/
def bindTargets (a : Model) (t : State) : Model :=
  let m := a.attached t.2
  let s := t.1.1
  let entries := (m.sources s.shape).flatMap (Tree.issued m s)
  if entries.isEmpty then a else
  let g := a.graph
  let names := Supply.reserved s.shape a
  let put := fun (data : Raw Nat × Activity.Extras.Nested.Data Nat) w => Partition.put names data w
  let start := ((Tree.formulas m s).foldl put (s.root,t.2),([] : List ((String × String) × Addr)))
  let routes := (entries.foldl (fun (data,known) (source,j,v) =>
    let target := unpackTarget j
    let whole := Activity.Extras.Nested.view names data.2 [] data.1 (target.length + 1)
    let along := alongNames g s.shape target
    match Route.bindPath along a.allows along.roots whole target with
    | some p => (put data (p,v),((source,j),p) :: known)
    | none => (data,known)) start).2
  {a with destination := fun _ source j => match routes.lookup (source,j) with
    | some p => .field (Address.key p)
    | none => .path {g with roots := []} []}

/-- The bounded search of the model with the targets of every wave bound at its start. -/
def traceBound (a : Model) (t : State) (past : List String) (limit : Nat) :=
  let advance := fun (c : Cursor) => match c with
    | some (s,_) => Scenario.advance (bindTargets a s) c
    | none => none
  Bounded.search (record advance) (fun c => Checked.stop a c.1) (some (Memo.saveFor a (Memo.materialize a t),past),[]) limit

/-! ## Speed. The model keeps the keys no field declares as a function, and every wave wraps the previous one, so
reading a form's output repeats the reads of all earlier inputs. Store them after each input. -/

structure Table (α : Type) where
  get : Addr → α

/-- The same function with its values at `paths` computed once; other addresses still use the function. -/
@[noinline] def tabulate {α : Type} (paths : List Addr) (f : Addr → α) : Table α :=
  let table := paths.map fun p => (p,f p)
  ⟨fun p => match table.lookup p with
    | some v => v
    | none => f p⟩

theorem tabulate_eq {α : Type} (paths : List Addr) (f : Addr → α) : (tabulate paths f).get = f := by
  funext p
  induction paths with
  | nil => rfl
  | cons q paths ih =>
    by_cases same : p = q
    · subst q; simp [tabulate]
    · simpa [tabulate,List.lookup,show (p == q) = false by simp [same]] using ih

def store (keys : List String) (paths : List Addr) (t : State) : State :=
  (t.1,{t.2 with keys := (tabulate paths fun p => Memo.force keys (t.2.keys p)).get})

/-- Storing changes no reading. -/
theorem store_eq (keys : List String) (paths : List Addr) (t : State) : store keys paths t = t := by
  simp only [store,tabulate_eq,Memo.force_eq]

/-! ## Printing. A vacancy or an absent value is the string "~". -/

def quote (s : String) : String := (Lean.Json.str s).compress

def names : Nat → Data → List String
  | 0,_ => []
  | n+1,.obj xs => xs.flatMap fun (k,d) => k :: names n d
  | n+1,.arr xs => xs.flatMap (names n)
  | _+1,_ => []

/-- Include object keys encoded inside handler targets. The ordinary traversal also visits
objects and arrays inside each given value. A number names a key when the write finds an object. -/
def handlerNames (line : Data) : List String := Id.run do
  let some (.obj handlers) := line.get "inject" | return []
  let mut keys := []
  for (_,rows) in handlers do
    let .arr cases := rows | continue
    for row in cases do
      let some (.obj writes) := row.get "write" | continue
      for (target,_) in writes do
        for name in (split target).2 do keys := name :: keys
  return keys.reverse

def leaf : Raw Nat → String
  | none => quote "~"
  | some (.number n) => toString n
  | some (.string s) => quote s
  | some (.boolean b) => toString b
  | some .null => "null"
  | some (.array a) => "[" ++ toString a.length ++ "]"
  | some (.object _) => "{}"

def whole (keys : List String) : Nat → Raw Nat → String
  | n+1,some (.array a) => "[" ++ ",".intercalate ((positions (some (.array a))).items.map (whole keys n)) ++ "]"
  | n+1,some (.object o) => "{" ++ ",".intercalate (keys.filterMap fun k =>
      (o.read k).map fun v => quote k ++ ":" ++ whole keys n (some v)) ++ "}"
  | _,v => leaf v

/-- The value of every live field as its input component reads it, and the form's output. -/
def reading (keys : List String) (a : Model) (t : State) : String :=
  let own := (Schema.pathsOf t.1.1.shape).filter (· ≠ []) |>.map fun p =>
    quote ((pointer p).drop 1).toString ++ ":" ++ leaf (Engine.field a t p)
  "{\"own\":{" ++ ",".intercalate own ++ "},\"output\":" ++ whole keys 12 (Engine.root a t) ++ "}"

inductive Ending where
  | settled (t : State)
  | waves
  | structure

def finish (a : Model) (limit : Nat) (s : Option State) (past : List String) : Ending :=
  match s with
  | none => .structure
  | some s => if s.1.1.shape.isNone then .structure else match traceBound a s past limit with
    | none => .waves
    | some (none,_) => .structure
    | some (some (t,_),_) => .settled t

/-- Settle an input or name the limit that ended it. A form that needs more fields or depth than the structure limit has no
answer here, while an engine can settle it. `model-worker.mjs` tells a long chain from a cycle after the wave limit. -/
def settle (a : Model) (limit : Nat) (s : Option State) (past : List String) (stage : String) : Except String State :=
  match finish a limit s past with
  | .settled t => .ok t
  | .waves => throw (stage ++ " does not settle")
  | .structure => throw (stage ++ " exceeds the structure limit")

/-- Root replacements carry the current context. Other inputs retain the undeclared key. -/
def withContext (context : Option Data) (input : Data) : Except String Data := do
  let some value := context | return input
  let .obj _ := value | throw "expected an object context"
  let .obj fields := input | throw "context needs an object root"
  return .obj ((contextKey,value) :: fields)

/-- A context lost to a root type change or retained by a data merge cannot supply a reference answer. -/
def checkContext (keys : List String) (a : Model) (state : State) (context : Option Data)
    (stage : String) : Except String Unit := do
  if let some expected := context then
    let actual := (read? (Engine.root a state) [.key contextKey]).join
    unless whole keys 40 actual == whole keys 40 (some expected.value) do
      throw (stage ++ " context differs after model data edit")

/-- Is there an `if` keyword? A declared field may have that name. -/
def usesIf (doc : Data) : Bool :=
  (doc.index []).any fun (address,_) => match address.reverse with
    | .key "if" :: .key "properties" :: _ => false
    | .key "if" :: _ => true
    | _ => false

/-- Replay a form. An input the adapter refuses, such as a write to a hidden field, is left out of the answer. -/
def answer (fuel limit : Nat) (line : Data) : Except String String := do
  let some doc := line.get "schema" | throw "missing schema"
  if usesIf doc then throw "no validator judges an if"
  let some init := line.get "initial" | throw "missing initial"
  let some (.arr steps) := line.get "steps" | throw "missing steps"
  let keys := (names 40 line ++ handlerNames line).eraseDups
  if keys.contains contextKey then throw "reserved context key"
  let mut context := line.get "context"
  let initial ← withContext context init
  let storage := if context.isSome || steps.any (·.get "context" |>.isSome) then contextKey :: keys else keys
  let host := bindings line
  let compiled ← compileInput {host with extraKeys := host.extraKeys ++ storage} fuel doc
  let a := compiled.program
  let start ← settle a limit (Commands.start a initial) [] "the first load"
  let mut paths := [] :: Schema.pathsOf start.1.1.shape
  let mut current := store storage paths start
  checkContext keys a current context "load"
  let mut out := ["{\"step\":-1,\"reads\":" ++ reading keys a current ++ "}"]
  for (cmd,i) in steps.zipIdx do
    let .obj [(mode,d)] := cmd | throw "expected one command"
    let (command,payload) ← match mode with
      | "reset" => throw "unsupported reset"
      | "context" => do pure ("merge", ← withContext (some d) (.obj []))
      | "overwrite" => do pure (mode, ← withContext context d)
      | _ => pure (mode,d)
    match Commands.submit compiled current doc initial command payload with
    | .error reason => if mode == "context" then throw reason
    | .ok (next,past) =>
      let t ← settle a limit next past ("input " ++ toString i)
      if mode == "context" then context := some d
      paths := (paths ++ Schema.pathsOf t.1.1.shape).eraseDups
      current := store storage paths t
      checkContext keys a current context ("input " ++ toString i)
      out := ("{\"step\":" ++ toString i ++ ",\"reads\":" ++ reading keys a current ++ "}") :: out
  return "[" ++ ",".intercalate out.reverse ++ "]"

end Answers

/-- Arguments: the structure limit and the wave limit. Reads forms from standard input, prints one line per form. -/
def main (args : List String) : IO Unit := do
  let limits := args.filterMap String.toNat?
  let [fuel,limit] := limits | throw (IO.userError "usage: answers <structure limit> <wave limit>")
  let input ← IO.getStdin
  let output ← IO.getStdout
  repeat
    let line ← input.getLine
    if line.isEmpty then break
    let result := Answers.parse line >>= Answers.answer fuel limit
    output.putStrLn (match result with
      | .ok s => "{\"answer\":" ++ s ++ "}"
      | .error e => "{\"error\":" ++ Answers.quote e ++ "}")
    output.flush
