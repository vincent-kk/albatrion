import Wave.StepWave.Form.Program
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.GraphOrder

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form Wave.StepWave.Tree
open Wave.StepWave.Tree.Protection
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (numeric)

inductive Site where
  | root | rows | item | saved
  deriving DecidableEq

def schema : Form.Schema Nat Site where
  roots := [.root]
  properties d := if d = .root then [("rows",.rows),("saved",.saved)] else []
  items d _ := if d = .rows then [.item] else []
  expand _ _ d := [d]
  allows := fun d k => match d with
    | .root => decide (k = .object)
    | .rows => decide (k = .array)
    | _ => decide (k = .number)

def addr : String → Addr
  | "" => []
  | "0" => [.key "rows",.index 0]
  | "1" => [.key "rows",.index 1]
  | k => [.key k]

def program (forward : Bool) : Program Nat Site Empty Unit (numeric Nat) where
  graph := schema
  fuel := 5
  key := fun p => match p with
    | [.key k] => k
    | [.key "rows",.index 0] => "0"
    | [.key "rows",.index 1] => "1"
    | _ => ""
  addr := addr
  order := fun x => if forward then Schema.pathsOf x else (Schema.pathsOf x).reverse
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ _ => none
  formula := fun _ => none
  handler := fun d => if d = .item then some () else none
  expr := fun _ i => nomatch i
  body := fun _ _ v _ => [("saved",v.map Value.number)]
  permits := fun _ _ j => j == "saved"
  protect := fun _ _ _ => true

abbrev State := Form.Full Nat (Layout Site) Empty Unit (numeric Nat)
def input (held : Bool) : Raw Nat :=
  let a := Wave.Algebra.Array.ofItems [some (Value.number 7),some (.number 9)]
  some (.object ((Object.empty.write "rows" (some (.array a))).write "saved"
    (if held then some (.number 5) else none)))

variable (f h : Bool)
def init := enterAt (program f).model namesAt depthOf (schema.table (input h) 5)
  (input h,Activity.Extras.Nested.Data.empty)
def done := (program f).wave (init f h)
def keys := ((program f).frame (init f h).1.1.shape).keys
def saved (t : State) := (numeric Nat).take (read? t.1.1.root (addr "saved")).join
def requests (t : State) := (injections ((program f).attached t.2) t.1.1).map
  (fun w => (numeric Nat).take w.2)

theorem different :
    requests f (init f h) = (if f then [some 7,some 9] else [some 9,some 7]) ∧
    saved (done f h) = some (if h then 5 else if f then 9 else 7) := by
  cases h <;> cases f <;> decide +kernel

theorem one (a : Program Nat Site Empty Unit (numeric Nat)) (u : State)
    (valid : u.1.1.shape.isSome = true) (ok : aligned a.model u.1.1)
    (apart : Activity.Extras.Nested.prune (namesAt u.1.1.shape) u.2 = u.2)
    (fresh : ∀ k, u.1.1.lastF k = none ∧ u.1.1.lastH k = none)
    (facts : (a.wave u).1.1.shape.isSome = true ∧ a.stable u [] = false ∧
        a.stable (a.wave u) (a.frame u.1.1.shape).keys = true) :
    a.checked u = some (a.wave u) ∧ a.wave u ≠ u ∧
    a.checked (a.wave u) = some (a.wave u) := by
  have quiet := a.verified u [] (fun k _ => fresh k) ok apart valid
  have step : a.checked u = some (a.wave u) := by
    change (if (a.wave u).1.1.shape.isSome then some (a.wave u) else none) = _
    rw [facts.1];rfl
  refine ⟨step,?_,(a.verified (a.wave u) _ (a.previous u)
    (a.aligned_after u) (a.apart u) facts.1).mp facts.2.2⟩
  intro eq
  exact Bool.noConfusion ((quiet.mpr (step.trans (congrArg some eq))).symm.trans facts.2.1)

theorem entering (a : Program Nat Site Empty Unit (numeric Nat)) (x : Layout Site)
    (r : Raw Nat) (valid : x.isSome = true) :
    let u := enterAt a.model namesAt depthOf x (r,Activity.Extras.Nested.Data.empty)
    ( (a.wave u).1.1.shape.isSome = true ∧ a.stable u [] = false ∧
        a.stable (a.wave u) (a.frame x).keys = true ) →
    a.checked u = some (a.wave u) ∧ a.wave u ≠ u ∧ a.checked (a.wave u) = some (a.wave u) := by
  intro u facts
  exact one a u valid (Wave.StepWave.Form.startAligned (a.attached u.2) _ x r)
    (Activity.Extras.Nested.prune_twice _ _)
    (fun _ => ⟨rfl,rfl⟩) facts

theorem first :
    let a := program f
    let x := schema.table (input h) 5
    let u := enterAt a.model namesAt depthOf x (input h,Activity.Extras.Nested.Data.empty)
    a.checked u = some (a.wave u) ∧ a.wave u ≠ u ∧
    a.checked (a.wave u) = some (a.wave u) := by
  have ok : (schema.table (input h) 5).isSome = true := by cases h <;> decide +kernel
  refine entering (program f) (schema.table (input h) 5) (input h) ok ?_
  cases h <;> cases f <;> decide +kernel

#print axioms different
#print axioms one
#print axioms entering
#print axioms first

-- Print the finite projection after certifying all eight observations.
def report (first : Bool) : List (Option Nat) × Option Nat × Bool :=
  if first then (if f then [some 7,some 9] else [some 9,some 7],if h then some 5 else none,false)
  else ([],some (if h then 5 else if f then 9 else 7),true)

theorem exact_report (first : Bool) :
    let t := if first then init f h else done f h
    report f h first = (requests f t,saved t,(program f).stable t (if first then [] else keys f h)) := by
  cases f <;> cases h <;> cases first <;> decide +kernel

#print axioms exact_report

#eval IO.println <| Id.run do
  let line := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let head := ["initial saved","wave","A writes","A saved","A fixed","B writes","B saved","B fixed"]
  let num := fun n => match n with | some (i : Nat) => toString i | _ => "-"
  let cols := fun f h first =>
    let t := report f h first
    let ws := t.1.map num
    [if ws.isEmpty then "-" else String.intercalate ", " ws,num t.2.1,toString t.2.2]
  let row := fun h first => line ([if h then "5" else "-",if first then "0" else "1"] ++
    cols true h first ++ cols false h first)
  return String.intercalate "\n" [line head,line (head.map fun _ => "---"),
    row false true,row false false,row true true,row true false]

end Checks.Scenes.GraphOrder
