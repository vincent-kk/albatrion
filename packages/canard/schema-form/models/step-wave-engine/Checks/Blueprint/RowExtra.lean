import Checks.Blueprint.NewRow

namespace Checks.Blueprint.RowExtra

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Activity.Extras
open Wave.StepWave.Tree.Protection
open Checks.Blueprint.RowSelection Checks.Blueprint.NewRow

-- The only additional name in this experiment is the final object
-- key y. Decode its address without adding a field to the schema.
def admitted (flag : Nat) : Example :=
  let a := program common flag
  {a with destination := fun x k j =>
    if j == "/rows/0/y" then .field "y" else a.destination x k j}

-- The formal wave owns the split and the collision cleanup.
def start (a : Example) : Option Frame := do
  let t ← (Engine.boot a 2 id (input [])).join
  return NestedEdit.submit (InjectOrder.cmd 1) a t

def extraY (t : Frame) := num ((t.2 (rowPath 0)).read "y")

local instance : DecidableEq View := inferInstance

def stage (f : Nat) := do
  let a := admitted f
  let t ← start a
  let v := a.wave t
  return (view a v,extraY v,num (read? v.1.1.root (addr "y")).join,a.stable v (keys a t))

def parent (f : Nat) : View := (some 1,some f,some 9,false,none)

theorem extraOnly :
    stage 1 = some (parent 1,some 9,none,false) ∧
    stage 0 = some (parent 0,some 9,none,true) := by
  constructor <;> decide +kernel

def endView (f : Nat) := do
  let a := admitted f
  let u ← start a
  let t := a.wave u
  let v ← (Transition.attempt a (some t) (keys a u) 1).join
  let w ← if f == 0 then (Engine.edit a 2 v (InjectOrder.cmd 2)).join else some v
  return (view a w,extraY w)

theorem cleared :
    endView 1 = some (opened 1 3,none) ∧
    endView 0 = some (opened 2 3,none) := by
  constructor <;> decide +kernel

#print axioms extraOnly
#print axioms cleared

def trace (flag : Nat) : Option (List Row) := do
  let a := admitted flag
  let init ← Transition.initial a id (input [])
  let t ← (Engine.boot a 2 id (input [])).join
  let u := NestedEdit.submit (InjectOrder.cmd 1) a t
  let v := a.wave u
  let initial := [line a init [],line a t (keys a init),line a u (keys a t),line a v (keys a u)]
  if flag == 1 then return initial ++ [line a (a.wave v) (keys a v)]
  let w := NestedEdit.submit (InjectOrder.cmd 2) a v
  return initial ++ [line a w (keys a v),line a (a.wave w) (keys a w)]

def expected (flag : Nat) : List Row :=
  let initial : List Row :=
    [((some 0,none,none,false,none),[],false),
     ((some 0,none,none,false,none),[],true),
     ((some 1,none,none,false,none),["rows","y"],false)]
  if flag == 1 then initial ++ [(parent 1,[],false),(opened 1 3,[],true)]
  else initial ++ [(parent 0,[],true),((some 2,some 0,some 9,false,none),["flag"],false),
    (opened 2 3,[],true)]

theorem traces : trace 1 = some (expected 1) ∧ trace 0 = some (expected 0) := by
  constructor <;> decide +kernel

#print axioms traces

#eval IO.println <| Id.run do
  let labels := ["boot 0","boot 1","merge 1.0","merge 1.1","merge 1.2 / 2.0","merge 2.1"]
  let left := (expected 1).map display ++ ["- | - | - | - | - | -"]
  return String.intercalate "\n" ((labels.zip (left.zip (expected 0))).map fun (l,a,b) =>
    s!"| {l} | {a} | {display b} |")

end Checks.Blueprint.RowExtra
