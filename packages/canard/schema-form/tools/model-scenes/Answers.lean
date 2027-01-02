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

/-- Mark a canonical decimal as a possible index. A spelling such as `01` is always a key. -/
def stepOf (name : String) : Step :=
  (Route.coordinate (N := Nat) (fun (_ : Unit) kind => kind == .array) [()] none name).getD (.key name)

/-- The address template of a reading. A relative reference above the root has no value. -/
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

/-- Only handler targets can introduce numeric object keys. They are included in the
public key vocabulary. Looking up other names would replay uncached reads of earlier waves. -/
def numericKey (known : List String) : Step → Option Step
  | .index i => if known.contains (toString i) then some (.key (toString i)) else none
  | .key _ => none

/-- Resolve each numeric segment at its own receiver in the public snapshot. -/
def follow (known : List String) (v : Raw Nat) : Addr → Addr × Raw Nat
  | [] => ([],v)
  | step :: rest =>
    let actual := match v with
      | some (.object _) => (numericKey known step).getD step
      | _ => step
    let (tail,value) := follow known (read? v [actual]).join rest
    (actual :: tail,value)

def readOperand (known : List String) (path : String) (root : Raw Nat) (site : Addr) : Raw Nat :=
  (resolve path site).bind fun address => (follow known root address).2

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

def condition (known : List String) (line : Data) (site : Addr) : Parser Gate := do
  let read := readOperand known
  if (← attempt (skipString "(@)." *> pure true) <|> (skipString "@." *> pure true) <|> pure false) then
    let name ← identifier
    return ← comparison fun root _ => some (read? root [.key contextKey,.key name]).join
  if (← attempt (skipString "typeof " *> pure true) <|> pure false) then
    let path ← operand
    let wanted ← equality
    let name ← quoted
    unless ["undefined","object","string","number","boolean"].contains name do fail "unknown typeof result"
    return fun root atSite => (typeName (read path root atSite) == name) == wanted
  if (← peek!) == '(' then
    skip
    let path ← operand
    let kind := declaredType line site path
    let base := read path
    skipString ")"
    if (← peek!) == '[' then
      skip
      let key ← operand
      skipString "]"
      unless kind == some "object" && declaredType line site key == some "string" do
        fail "expected object and string key"
      if unsafeKey line key then fail "unsupported dynamic key"
      return ← comparison fun root atSite => lookupKey (base root atSite) (read key root atSite)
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
  comparison fun root atSite => some (read path root atSite)

/-- Parse every clause before any evaluation, including the short-circuited ones. -/
def gate (known : List String) (line : Data) (site : Addr) (s : String) : Option Gate := (Parser.run (do
  let first ← condition known line site
  let rest ← many (skipString " && " *> condition known line site)
  eof
  return fun root site => first root site && rest.all (fun test => test root site)) s).toOption
end

/-! ## Handlers and formulas read whole values. The contract of the model binds them to numbers, and through that channel an
object, a list, a text and null all look like nothing. `Boundary.observes` holds for every channel, so the tool runs the
compiled program on one whose input is a number that stands for a whole value. The functions of the program and the
observations of a state keep their types, so both carry over as they are. -/

/-- Containers inside each other that a value may have, more than the structure limit lets a form declare. -/
def depthLimit := 100

/-- More than every mark, count, name and character of a written value. -/
def radix := 4294967296

def digits (n : Nat) : List Nat :=
  let rec go : Nat → Nat → List Nat
    | 0,_ => []
    | fuel+1,rest => if rest == 0 then [] else rest % radix :: go fuel (rest / radix)
  go (n.log2 / 32 + 1) n

def undigits (ds : List Nat) : Nat := ds.foldr (fun d n => n * radix + d) 0

/-- Write a value as digits. A name is its place in `known`, which has every name that a value of the form can hold. The
context stands in the data under `contextKey`, which `known` leaves out, so no handler and no formula reads it. -/
def spell (known : List String) : Nat → Raw Nat → List Nat
  | _,none => [0]
  | _,some .null => [1]
  | _,some (.boolean b) => [if b then 3 else 2]
  | _,some (.number n) => 4 :: (digits n).length :: digits n
  | _,some (.string s) => 5 :: s.toList.length :: s.toList.map Char.toNat
  | 0,_ => [0]
  | n+1,some (.array a) =>
    let rows := (positions (some (.array a))).items
    6 :: rows.length :: rows.flatMap (spell known n)
  | n+1,some (.object o) =>
    let held := known.zipIdx.filterMap fun (name,i) => (o.read name).map fun v => i :: spell known n (some v)
    7 :: held.length :: held.flatten

/-- Read the value at the front of the digits, and the digits behind it. -/
def unspell (known : List String) : Nat → List Nat → Raw Nat × List Nat
  | 0,rest => (none,rest)
  | n+1,mark :: rest =>
    match mark,rest with
    | 1,_ => (some .null,rest)
    | 2,_ => (some (.boolean false),rest)
    | 3,_ => (some (.boolean true),rest)
    | 4,count :: rest => (some (.number (undigits (rest.take count))),rest.drop count)
    | 5,count :: rest => (some (.string (String.ofList ((rest.take count).map Char.ofNat))),rest.drop count)
    | 6,count :: rest =>
      let (rows,rest) := (List.range count).foldl (fun (rows,rest) _ =>
        let (v,rest) := unspell known n rest
        (v :: rows,rest)) ([],rest)
      (some (.array (Wave.Algebra.Array.ofItems rows.reverse)),rest)
    | 7,count :: rest =>
      let (fields,rest) := (List.range count).foldl (fun (fields,rest) _ =>
        let (v,behind) := unspell known n (rest.drop 1)
        (((rest.head?.bind (known[·]?)).elim fields fun name => fields.write name v),behind)) (Object.empty,rest)
      (some (.object fields),rest)
    | _,_ => (none,rest)
  | _,[] => (none,[])

/-- The number that stands for a value. The last digit keeps the zeros before it. -/
def encode (known : List String) (v : Value Nat) : Nat := undigits (spell known depthLimit (some v) ++ [1])

def decode (known : List String) (n : Nat) : Raw Nat := (unspell known (depthLimit + 1) (digits n)).1

/-- The channel of whole values. -/
abbrev wholeValues (known : List String) : Engine.Channel Nat :=
  ⟨Nat,Option.map (encode known),fun n => (decode known n).getD .null⟩

abbrev WholeProgram (known : List String) := Program Nat Site Addr Addr (wholeValues known)
abbrev WholeState (known : List String) := Engine.Frame Nat Site Addr Addr (wholeValues known)

/-- Bind a formula's single subscription before comparing observations or computing requests.
This avoids enumerating key/index combinations and keeps a change of container with the same
operand value from firing the formula. -/
def sourceAt (known : List String) (a : Model) (t : State) (key : String) : String :=
  let path := Address.addr key
  if path.any (fun step => (numericKey known step).isSome) then
    Address.key (follow known (Engine.root a t) path).1
  else key

/-- The compiled program on whole values, with its reads bound at this wave's start. -/
def onWhole (known : List String) (a : Model) (t : State) : WholeProgram known where
  graph := a.graph
  output := a.output
  fuel := a.fuel
  key := a.key
  addr := a.addr
  order := a.order
  base := a.base
  fallback := a.fallback
  formula := a.formula
  handler := a.handler
  expr k i :=
    let f := a.expr k i
    {f with sources := f.sources.map (sourceAt known a t)}
  body := a.body
  permits := a.permits
  destination := a.destination
  protect := a.protect

/-- A state whose observations are numbers that stand for whole values. `Commands.submit` only moves observations, so an
input is prepared on the state of the contract. -/
def toWhole (known : List String) (t : State) : WholeState known :=
  ((⟨t.1.1.root,t.1.1.shape,t.1.1.held,t.1.1.lastF,t.1.1.lastH⟩,t.1.2),t.2)

def ofWhole {known : List String} (t : WholeState known) : State :=
  ((⟨t.1.1.root,t.1.1.shape,t.1.1.held,t.1.1.lastF,t.1.1.lastH⟩,t.1.2),t.2)

theorem ofWhole_toWhole (known : List String) (t : State) : ofWhole (toWhole known t) = t := rfl

/-- The wave of the program, with each intermediate value stored once as `Memo.wave` does for numbers. -/
def wave {known : List String} (a : WholeProgram known) (t : WholeState known) : WholeState known :=
  let store := Option.map (Memo.deep (Supply.keyNames t.1.1.shape) (Schema.depthOf t.1.1.shape))
  let m := a.attached t.2
  let ws := a.requests t
  let parts := a.tracked t ws
  let keys := (m.frame t.1.1.shape).keys
  let join := (keys.map (Tree.Protection.Joint.claim m t.1)).foldr
    (fun v w => store (Value.Protection.fill v w)) none
  let tree := store (Value.Protection.fill
    (Value.Protection.Routes.adapt (Tree.Protection.Combined.lock m t.1 keys) join parts.1.1) parts.1.1)
  let proposal := a.proposal t ws tree parts.1.2
  a.advance t parts.2 proposal.1 proposal.2

/-- Storing changes no wave. -/
theorem wave_eq {known : List String} (a : WholeProgram known) (t : WholeState known) : wave a t = a.wave t := by
  unfold wave
  simp only [Memo.deep_eq,Option.map_id]
  rfl

/-- The text JavaScript makes of a value. Null and a gap are empty inside a list. -/
def asText : Nat → Value Nat → String
  | _,.string s => s
  | _,.number n => toString n
  | _,.boolean b => toString b
  | _,.null => "null"
  | _,.object _ => "[object Object]"
  | 0,.array _ => ""
  | n+1,.array a => ",".intercalate ((positions (some (.array a))).items.map fun v => match v with
    | none | some .null => ""
    | some v => asText n v)

/-- `value + k`: a text, an object and a list are joined as texts. -/
def plus (k : Nat) : Value Nat → Option (Value Nat)
  | .number n => some (.number (n + k))
  | .boolean b => some (.number (b.toNat + k))
  | .null => some (.number k)
  | v => some (.string (asText depthLimit v ++ toString k))

/-- `value * k`. A value whose text is no number gives NaN, which is no result. -/
def times (k : Nat) : Value Nat → Option (Value Nat)
  | .number n => some (.number (n * k))
  | .boolean b => some (.number (b.toNat * k))
  | .null => some (.number 0)
  | v =>
    let text := (asText depthLimit v).trimAscii.toString
    if text.isEmpty then some (.number 0)
    else if text.all Char.isDigit then text.toNat?.map fun n => .number (n * k)
    else none

/-- Does JavaScript read a number in this text although it is no row of digits, as in "1.5"? `times` has no answer there. -/
def oddNumeral (s : String) : Bool :=
  let text := s.trimAscii.toString
  let unsigned := (text.dropWhile fun c => c == '+' || c == '-').toString
  !text.all Char.isDigit && (unsigned.startsWith "Infinity" ||
    ((unsigned.dropWhile (· == '.')).toString.front.isDigit))

/-- A formula reads one path. An empty text is no formula. -/
def formula (known : List String) (s : String) : Option Expression := do
  if s.isEmpty then return fun _ => ⟨[],fun _ => none⟩
  let (path,f) ← match s.splitOn " " with
    | [p] => some (p,(some : Value Nat → Option (Value Nat)))
    | [p,"+",n] => n.toNat?.map fun k => (p,plus k)
    | [p,"*",n] => n.toNat?.map fun k => (p,times k)
    | _ => none
  return fun p => ⟨((resolve path p).map Address.key).toList,
    fun xs => ((xs.head?.join.bind (decode known)).bind f).map (encode known)⟩

/-- A target as the handler returned it: its place in the return, which keeps two spellings of one address apart, and its
names. -/
def packTarget (i : Nat) (names : List String) : String := Address.key (.index i :: names.map .key)

/-- The names of a packed target. -/
def unpackTarget (k : String) : List String := (Address.addr k).drop 1 |>.map Route.spelling

/-- A handler is a list of `{when, write}` rows; the first row whose `when` is the value, or that has none, applies. The
`when` "" stands for a value that is no number. A written `{"add": n}` is the observed number plus `n`, `{"give": v}` is the
object or array `v`, `{"seen": 1}` is the observed value itself, and any other object clears the target. -/
def handler (known : List String) (rows : List Data) : Handler := fun p input _ =>
  let v := input.bind (decode known)
  let hit := rows.find? fun row => match row.get "when" with
    | none => true
    | some (.str "") => !(v matches some (.number _))
    | some d => same v (some d.value)
  match hit.bind (·.get "write") with
  | some (.obj ws) => ws.zipIdx.filterMap fun ((target,d),i) => (targetNames target p).map fun names =>
      (packTarget i names,match d with
        | .obj [("add",.num k)] => match v with
          | some (.number n) => some (.number (n + k))
          | _ => none
        | .obj [("give",d)] => some d.value
        | .obj [("seen",_)] => v
        | .obj _ => none
        | d => some d.value)
  | _ => []

/-- The characters that the JavaScript `Number` cast drops around a number. -/
def isCastSpace (c : Char) : Bool :=
  let n := c.toNat
  (9 ≤ n && n ≤ 13) || (0x2000 ≤ n && n ≤ 0x200A) ||
    [0x20,0xA0,0x1680,0x2028,0x2029,0x202F,0x205F,0x3000,0xFEFF].contains n

/-- Read a text as the `Number` cast does where that gives a row of digits. A text of spaces alone has no number. -/
def castNumber (s : String) : Option Nat :=
  let digits := ((s.toList.dropWhile isCastSpace).reverse.dropWhile isCastSpace).reverse
  if digits.isEmpty || !digits.all Char.isDigit then none
  else some (digits.foldl (fun n c => n * 10 + (c.toNat - '0'.toNat)) 0)

/-- The product's scalar conversions (value-acceptance in `src/core/engine/DETAIL.md`), which the model leaves to its
host: numbers and booleans read as text, number text and booleans as numbers, and the two truth words, 1 and 0 as
booleans. A text reads as a number by `castNumber`. -/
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
      (castNumber s).map .number
    | _ => none

def bindings (known : List String) (d : Data) : Host :=
  let handlers := match d.get "inject" with | some (.obj xs) => xs | _ => []
  {Services.host with
    base := fun _ => product
    active := gate known d
    derived := fun _ s => formula known s
    inject := fun p => match handlers.lookup (pointer p) with
      | some (.arr rows) => some (handler known rows)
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
def bindTargets (known : List String) (a : Model) (t : State) : Model :=
  let m := (onWhole known a t).attached t.2
  let s := (toWhole known t).1.1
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

/-- Has the form settled? Every handler and formula has seen what it reads now. -/
def isSettled (known : List String) (a : Model) : Cursor → Bool
  | none => true
  | some (t,past) => (onWhole known a t).stable (toWhole known t) past

/-- One wave with its targets bound at its start, as `Scenario.advance` runs one for numbers. The search asks `isSettled`
before each. -/
def advance (known : List String) (a : Model) : Cursor → Cursor
  | none => none
  | some (t,_) =>
    let next := ofWhole (wave (onWhole known (bindTargets known a t) t) (toWhole known t))
    if next.1.1.shape.isSome then some (Memo.saveFor a (Memo.materialize a next),(a.frame t.1.1.shape).keys) else none

/-- Record only wave starts, and only on request. The fixed state never starts a wave. -/
def search (known : List String) (a : Model) (t : State) (past : List String) (limit : Nat) (calls : Bool) :=
  let start : Cursor := some (Memo.saveFor a (Memo.materialize a t),past)
  let step := advance known a
  let stop := isSettled known a
  if calls then Bounded.search (Scenario.record step) (fun pair => stop pair.1) (start,[]) limit
  else (Bounded.search step stop start limit).map fun c => (c,[])

theorem search_same (known : List String) (a : Model) (t : State) (past : List String) (limit : Nat) :
    (search known a t past limit true).map Prod.fst = (search known a t past limit false).map Prod.fst := by
  simp [search,Scenario.projected,Function.comp_def]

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

/-- A request with no entries still counts. Read the handler and the root from the same pre-write snapshot. -/
def waveCalls (known : List String) (a : Model) (cursor : Cursor) : List String := Id.run do
  let some (t,_) := cursor | return []
  let m := (onWhole known a t).attached t.2
  let s := (toWhole known t).1.1
  let f := Tree.evaluator m s.shape
  let ctx := Tree.context m s
  let fired := (m.sources s.shape).filter fun k => (Integrated.request f ctx k).isSome
  if fired.isEmpty then return []
  let showAt := fun k => whole known 12 ((Integrated.observed f ctx k).bind (decode known))
  let root := showAt (Address.key [])
  return fired.map fun k =>
    "[" ++ quote (pointer (m.addr s.shape k)) ++ "," ++ showAt k ++ "," ++ root ++ "]"

/-- A successful step in wire order. A requested empty history is distinct from an omitted trace. -/
def stepJson (keys : List String) (a : Model) (step : Int) (t : State) (history : List Cursor) (calls : Bool) :=
  let extra := if calls then
    ",\"calls\":[" ++ ",".intercalate (history.reverse.flatMap (waveCalls keys a)) ++ "]"
    else ""
  "{\"step\":" ++ toString step ++ ",\"reads\":" ++ reading keys a t ++ extra ++ "}"

/-- Settle an input or name the limit that ended it. A form that needs more fields or depth than the structure limit has no
answer here, while an engine can settle it. `model-worker.mjs` tells a long chain from a cycle after the wave limit. -/
def settle (known : List String) (a : Model) (limit : Nat) (s : Option State) (past : List String) (stage : String)
    (calls : Bool) : Except String (State × List Cursor) := do
  let failed := stage ++ " exceeds the structure limit"
  let some initial := s | throw failed
  if initial.1.1.shape.isNone then throw failed
  match search known a initial past limit calls with
  | none => throw (stage ++ " does not settle")
  | some (none,_) => throw failed
  | some (some (t,_),history) => return (t,history)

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

/-- Does a formula multiply, and does the form hold a text that `times` cannot read? -/
def multipliesOddNumeral (line : Data) : Bool :=
  let entries := line.index []
  entries.any (fun (address,d) => match address.getLast?,d with
    | some (.key "derived"),.str s => (s.splitOn " * ").length > 1
    | _,_ => false) &&
  entries.any fun (address,d) => match d with
    | .str s => address.getLast? != some (.key "derived") && address.getLast? != some (.key "active") && oddNumeral s
    | _ => false

/-- Replay a form. An input the adapter refuses, such as a write to a hidden field, is left out of the answer. -/
def answer (fuel limit : Nat) (calls : Bool) (line : Data) : Except String String := do
  let some doc := line.get "schema" | throw "missing schema"
  if usesIf doc then throw "no validator judges an if"
  if multipliesOddNumeral line then throw "a formula multiplies a text that is no row of digits"
  let some init := line.get "initial" | throw "missing initial"
  let some (.arr steps) := line.get "steps" | throw "missing steps"
  let keys := (names 40 line ++ handlerNames line).eraseDups
  if keys.contains contextKey then throw "reserved context key"
  let mut context := line.get "context"
  let initial ← withContext context init
  let storage := if context.isSome || steps.any (·.get "context" |>.isSome) then contextKey :: keys else keys
  let host := bindings keys line
  let compiled ← compileInput {host with extraKeys := host.extraKeys ++ storage} fuel doc
  let a := compiled.program
  let (start,history) ← settle keys a limit (Commands.start a initial) [] "the first load" calls
  let mut paths := [] :: Schema.pathsOf start.1.1.shape
  let mut current := store storage paths start
  checkContext keys a current context "load"
  let mut out := [stepJson keys a (-1) current history calls]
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
      let (t,waves) ← settle keys a limit next past ("input " ++ toString i) calls
      if mode == "context" then context := some d
      paths := (paths ++ Schema.pathsOf t.1.1.shape).eraseDups
      current := store storage paths t
      checkContext keys a current context ("input " ++ toString i)
      out := stepJson keys a i current waves calls :: out
  return "[" ++ ",".intercalate out.reverse ++ "]"

end Answers

/-- Pass the two limits and optionally `calls`. Each input line produces one answer. -/
def main (args : List String) : IO Unit := do
  let usage := IO.userError "usage: answers <structure limit> <wave limit> [calls]"
  let first :: second :: flags := args | throw usage
  let some fuel := first.toNat? | throw usage
  let some limit := second.toNat? | throw usage
  unless flags.isEmpty || flags == ["calls"] do throw usage
  let input ← IO.getStdin
  let output ← IO.getStdout
  repeat
    let line ← input.getLine
    if line.isEmpty then break
    let result := Answers.parse line >>= Answers.answer fuel limit (!flags.isEmpty)
    output.putStrLn (match result with
      | .ok s => "{\"answer\":" ++ s ++ "}"
      | .error e => "{\"error\":" ++ Answers.quote e ++ "}")
    output.flush
