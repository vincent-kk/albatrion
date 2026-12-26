import Checks.Blueprint.Contract.Memo
import Checks.Blueprint.Contract.Commands

namespace Checks.Blueprint.Contract.Scenario

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
local instance : DecidableEq Step := Schema.eqStep

-- Instrument the existing bounded search. Only the report keeps history.
variable {α : Type} (step : α → α) (stop : α → Bool)

def record (s : α × List α) := (step s.1,s.1 :: s.2)

theorem projected (s : α) (history : List α) (limit : Nat) :
    (Bounded.search (record step) (fun t => stop t.1) (s,history) limit).map Prod.fst =
      Bounded.search step stop s limit := by
  induction limit generalizing s history with
  | zero => cases h : stop s <;> simp [Bounded.search,h]
  | succ n ih =>
    cases h : stop s <;> simp [Bounded.search,record,h,ih]

#print axioms projected

abbrev Cursor := Checked.Cursor Nat Site Addr Addr (Engine.numeric Nat)
abbrev Table := List (List String)

def advance (a : Model) : Cursor → Cursor
  | none => none
  | some (s,ks) =>
    if a.stable s ks then some (s,ks)
    else
      let u := Memo.wave a s
      if u.1.1.shape.isSome then some (Memo.saveFor a (Memo.materialize a u),(a.frame s.1.1.shape).keys) else none

theorem advance_eq (a : Model) : advance a = Checked.step a := by
  funext c
  match c with
  | none => rfl
  | some (s,ks) =>
    simp only [advance,Checked.step,Program.checked,Memo.wave_eq,Memo.saveFor_eq,Memo.materialize_eq]
    split <;> first | rfl | split <;> rfl

#print axioms advance_eq

def trace (a : Model) (s : State) (past : List String) (limit : Nat) :=
  Bounded.search (record (advance a)) (fun t => Checked.stop a t.1)
    (some (Memo.saveFor a (Memo.materialize a s),past),[]) limit

-- Equality includes the recorded intermediate cursors at every budget.
theorem trace_eq (a : Model) (s : State) (past : List String) (limit : Nat) :
    trace a s past limit =
      Bounded.search (record (Checked.step a)) (fun t => Checked.stop a t.1)
        (some (s,past),[]) limit := by
  rw [trace,advance_eq,Memo.saveFor_eq,Memo.materialize_eq]

#print axioms trace_eq

-- Discarding the rows and the observation cover recovers both failure
-- modes and the entire settled state of the public engine.
theorem sameAttempt (a : Model) (s : State) (past : List String) (limit : Nat)
    (ok : s.1.1.shape.isSome = true) :
    ((trace a s past limit).map Prod.fst).map (Option.map Prod.fst) =
      Engine.attempt a (some s) past limit := by
  rw [trace_eq,projected]
  simp only [Transition.attempt,ok,ite_true,Compact.outcome,Checked.search]

#print axioms sameAttempt

def showValue : Raw Nat → String
  | none => "undefined"
  | some (.number n) => toString n
  | some (.string s) => reprStr s
  | some (.boolean b) => toString b
  | some .null => "null"
  | some (.array a) => "length=" ++ toString a.length
  | some (.object _) => "object"

def cell (format : Raw Nat → String) (a : Model) (s : State) (p : Addr) :=
  if Engine.live a s p then format (Engine.field a s p) else "off"

def changes (ws : List (Tree.Change Nat)) :=
  if ws.isEmpty then "-"
  else String.intercalate ", " (ws.map fun (p,v) => pointer p ++ "=" ++ showValue v)

def row (format : Raw Nat → String) (a : Model) (watch : List Addr) (label : String) (i : Nat) (s : State) (done : Bool) :=
  let m := a.attached s.2
  [label,toString i] ++ watch.map (cell format a s) ++
    [changes (Tree.formulas m s.1.1),changes (Tree.injections m s.1.1),toString done]

-- Only the checked final state can seed another input. The schema
-- traversal bound and the wave budget diagnose different failures.
def settle (format : Raw Nat → String) (a : Model) (limit : Nat) (watch : List Addr) (label : String)
    (start : Option State) (past : List String) : Result (State × Table) := do
  let failure := label ++ " structure limit " ++ toString a.fuel
  let some s := start | throw failure
  unless s.1.1.shape.isSome do throw failure
  let some (last,prev) := trace a s past limit
    | throw (label ++ " wave limit " ++ toString limit)
  let some (t,_) := last | throw failure
  let before := prev.reverse.filterMap (fun cur => cur.map Prod.fst)
  return (t,(before.zipIdx.map fun (u,i) => row format a watch label i u false) ++
    [row format a watch label before.length t true])

-- JSON Pointer cannot distinguish an object key "0" from index 0.
-- Use the original typed spelling when the display would collide.
def headings (ps : List Addr) :=
  let labels := ps.map pointer
  if labels.eraseDups.length == labels.length then labels
  else ps.map fun p => "[" ++ String.intercalate "," (p.map fun step => match step with
    | .key k => reprStr k
    | .index i => toString i) ++ "]"

def settled (r : Result Table) := r.toOption.map fun xs =>
  ((xs.drop 2).filter fun row => row.getLast? == some "true").map fun row =>
    (row.drop 2).take (row.length - 5)

-- Include undeclared payload keys from all commands in this finite run.
-- The output test and the saved root share this list.
def withKeys (host : Host) (script : Data) :=
  let keys := (script.index []).flatMap fun (_,d) => match d with
    | .obj pairs => pairs.map Prod.fst
    | _ => []
  {host with extraKeys := host.extraKeys ++ keys}

-- The next command always starts at the preceding checked fixed point.

def run (host : Host) (fuel limit : Nat) (doc script : Data)
    (format : Raw Nat → String := showValue) : Result Table := do
  let compiled ← compileInput (withKeys host script) fuel doc
  let a := compiled.program
  let .obj keys := script | throw "expected object script"
  for (k,_) in keys do
    unless ["initial","watch","steps"].contains k do throw ("unknown script field " ++ k)
  let some init := script.get "initial" | throw "missing initial"
  let some (.arr fields) := script.get "watch" | throw "expected watch list"
  let watch ← fields.mapM Commands.path
  let some (.arr steps) := script.get "steps" | throw "expected steps"
  let (start,first) ← settle format a limit watch "boot" (Commands.start a init) []
  let head := ["input","wave"] ++ headings watch ++ ["derived","inject","fixed"]
  let mut chunks := [first]
  let mut current := start
  for (cmd,i) in steps.zipIdx do
    let .obj [(mode,d)] := cmd | throw "expected one command"
    let label := mode ++ " " ++ toString (i+1)
    let (start,past) ← (Commands.submit compiled current doc init mode d).mapError (label ++ " " ++ ·)
    let (t,rows) ← settle format a limit watch label start past
    current := t
    chunks := rows :: chunks
  return head :: (head.map fun _ => "---") :: chunks.reverse.flatten

def render : Result Table → String
  | .error e => "error " ++ e
  | .ok rows => String.intercalate "\n" (rows.map fun xs =>
      "| " ++ String.intercalate " | " xs ++ " |")

end Checks.Blueprint.Contract.Scenario
