-- Compiled driver for the Lean model: reads one form per line and prints what
-- the model answers after every input. `answers.mjs` builds and runs it.
-- It only connects JSON to the model. Every rule comes from `models/`.
import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

open Checks.Blueprint.Contract Checks.Blueprint.Contract.Scenario
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)

namespace Answers
local instance : DecidableEq Step := Schema.eqStep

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
          ws
          let _ ← pchar ':'
          ws
          return (name,← value n))
      | '[' => Data.arr <$> members ']' (value n)
      | _ => match ← Json.Parser.anyCore 1 with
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

/-! ## Host bindings: `<path>`, `<path> + n`, `<path> * n`, `<path> === literal`, `<path> !== literal` -/

/-- Split `../a/0` into the steps up from the use site and the address below them; none for a path from the root. -/
def locate (s : String) : Option Nat × Addr :=
  let step := fun (x : String) => match x.toNat? with | some i => Step.index i | none => Step.key x
  let parts := (s.splitOn "/").filter (· ≠ "")
  let down := (parts.filter fun x => x ≠ "." && x ≠ "..").map step
  (if s.startsWith "/" then none else some (parts.filter (· == "..")).length,down)

def resolve (s : String) (p : Addr) : Option Addr :=
  match locate s with
  | (none,q) => some q
  | (some n,q) => Reference.relative n q p

def literal (s : String) : Option (Raw Nat) :=
  if s == "undefined" then some none
  else if s == "null" then some (some .null)
  else match s.toNat? with
    | some n => some (some (.number n))
    | none => if s.startsWith "'" && s.endsWith "'" then some (some (.string ((s.drop 1).dropEnd 1).toString)) else none

def same : Raw Nat → Raw Nat → Bool
  | none,none | some .null,some .null => true
  | some (.number a),some (.number b) => a == b
  | some (.string a),some (.string b) => a == b
  | some (.boolean a),some (.boolean b) => a == b
  | _,_ => false

def gate (s : String) : Option Gate := do
  let (path,lit,wanted) ← match s.splitOn " === " with
    | [p,l] => some (p,l,true)
    | _ => match s.splitOn " !== " with
      | [p,l] => some (p,l,false)
      | _ => none
  let l ← literal lit
  return fun r p => match resolve path p with
    | some q => same (read? r q).join l == wanted
    | none => false

def formula (s : String) : Option Expression := do
  let (path,f) ← match s.splitOn " " with
    | [p] => some (p,(id : Nat → Nat))
    | [p,"+",n] => n.toNat?.map fun k => (p,(· + k))
    | [p,"*",n] => n.toNat?.map fun k => (p,(· * k))
    | _ => none
  return fun p => ⟨((resolve path p).map Address.key).toList,fun xs => xs.head?.join.map f⟩

/-- A handler is a list of `{when, write}` rows; the first row whose `when` is the value, or that has none, applies.
A written `{"add": n}` is the observed number plus `n`, `{"give": v}` is the object or array `v`, and any other object
clears the target. -/
def handler (rows : List Data) : Handler := fun p v _ =>
  let hit := rows.find? fun row => match row.get "when" with
    | none => true
    | some (.num n) => v == some n
    | some _ => v.isNone
  match hit.bind (·.get "write") with
  | some (.obj ws) => ws.filterMap fun (target,d) => (resolve target p).map fun q =>
      (Address.key q,match d with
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
    active := fun _ s => gate s
    derived := fun _ s => formula s
    inject := fun p => match handlers.lookup (pointer p) with
      | some (.arr rows) => some (handler rows)
      | _ => none
    permits := fun _ _ _ => true}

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
  | some s => if s.1.1.shape.isNone then .structure else match trace a s past limit with
    | none => .waves
    | some (none,_) => .structure
    | some (some (t,_),_) => .settled t

/-- Replay a form. An input the adapter refuses, such as a write to a hidden field, is left out of the answer. -/
def answer (fuel limit : Nat) (line : Data) : Except String String := do
  let some doc := line.get "schema" | throw "missing schema"
  let some init := line.get "initial" | throw "missing initial"
  let some (.arr steps) := line.get "steps" | throw "missing steps"
  let keys := (names 40 line).eraseDups
  let host := bindings line
  let compiled ← compileInput {host with extraKeys := host.extraKeys ++ keys} fuel doc
  let a := compiled.program
  let .settled start := finish a limit (Commands.start a init) [] | throw "the first load does not settle"
  let mut paths := [] :: Schema.pathsOf start.1.1.shape
  let mut current := store keys paths start
  let mut out := ["{\"step\":-1,\"reads\":" ++ reading keys a current ++ "}"]
  for (cmd,i) in steps.zipIdx do
    let .obj [(mode,d)] := cmd | throw "expected one command"
    match Commands.submit compiled current doc init mode d with
    | .error _ => pure ()
    | .ok (next,past) =>
      let .settled t := finish a limit next past | throw ("input " ++ toString i ++ " does not settle")
      paths := (paths ++ Schema.pathsOf t.1.1.shape).eraseDups
      current := store keys paths t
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
