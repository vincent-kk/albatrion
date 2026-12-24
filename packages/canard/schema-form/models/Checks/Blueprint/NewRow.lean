import Checks.Blueprint.RowSelection

namespace Checks.Blueprint.NewRow

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Checks.Blueprint.RowSelection

abbrev Example := Program Nat Site Unit Unit (Engine.numeric Nat)
abbrev Frame := Engine.Frame Nat Site Unit Unit (Engine.numeric Nat)

-- The form in this comparison contains at most one row.
def key : Tree.Addr → String
  | [.key k] => k
  | [.key "rows",.index 0] => "row"
  | [.key "rows",.index 0,.key "flag"] => "flag"
  | [.key "rows",.index 0,.key "y"] => "y"
  | _ => ""

def addr : String → Tree.Addr
  | "row" => rowPath 0
  | "flag" => rowPath 0 ++ [.key "flag"]
  | "y" => rowPath 0 ++ [.key "y"]
  | "" => []
  | k => [.key k]

def program (missing : List Site) (flag : Nat) : Example where
  -- The comparison policy must reserve the same candidates it routes.
  graph := {graph with allows := allows, fixed := fun d => if d = .row then missing else [d]}
  fuel := 6
  key := key
  addr := addr
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ p => if key p == "y" then some (.number 3) else none
  formula := fun _ => none
  handler := fun d => if d = .source then some () else none
  expr := fun _ _ => ⟨[],fun _ => none⟩
  body := fun _ _ v _ => if v == some 1 then
    [("/rows",some (rows [flag])),("/rows/0/y",some (.number 9))]
    else if v == some 2 then [("/rows/0/flag",some (.number 1))] else []
  destination := fun x _ j => match j with
    | "/rows" => .path (frozen x missing) ["rows"]
    | "/rows/0/y" => .path (frozen x missing) ["rows","0","y"]
    | "/rows/0/flag" => .path (frozen x missing) ["rows","0","flag"]
    | _ => .field j
  permits := fun _ _ k => k == "rows" || k == "y" || k == "flag"
  protect := fun _ _ _ => true

def num (v : Tree.Raw Nat) := (Engine.numeric Nat).take v

-- Observe the parent independently. An absent field and a number
-- readable only from the parent must never share the same observation.
abbrev View := Option Nat × Option Nat × Option Nat × Bool × Option Nat

def view (a : Example) (t : Frame) : View :=
  let get := fun k => num (Engine.field a t (addr k))
  (get "source",get "flag",num (read? (Engine.root a t) (addr "y")).join,
    Engine.live a t (addr "y"),get "y")

local instance : DecidableEq View := inferInstance

abbrev Row := View × List String × Bool

def line (a : Example) (t : Frame) (past : List String) : Row :=
  let ws := Tree.injections (a.attached t.2) t.1.1
  (view a t,ws.map fun w => key w.1,a.stable t past)

def keys (a : Example) (t : Frame) := (a.frame t.1.1.shape).keys

-- Keep the intermediate structural wave when the flag first becomes
-- readable. A second input opens the row that initially had flag zero.
def trace (a : Example) (reopen : Bool) : Option (List Row) := do
  let start ← Transition.initial a id (input [])
  let t ← (Engine.boot a 2 id (input [])).join
  let u := NestedEdit.submit (InjectOrder.cmd 1) a t
  let v := a.wave u
  let first := [line a start [],line a t (keys a start),line a u (keys a t),line a v (keys a u)]
  if reopen then
    let ready ← (Engine.edit a 2 t (InjectOrder.cmd 1)).join
    let w := NestedEdit.submit (InjectOrder.cmd 2) a ready
    return first ++ [line a w (keys a ready),line a (a.wave w) (keys a w)]
  else
    return first ++ [line a (a.wave v) (keys a v)]

def result (a : Example) (initial : List Nat) (reopen : Bool) : Option View := do
  let t ← (Engine.boot a 2 id (input initial)).join
  let u ← (Engine.edit a 2 t (InjectOrder.cmd 1)).join
  if reopen then
    let v ← (Engine.edit a 2 u (InjectOrder.cmd 2)).join
    return view a v
  else return view a u

def common := [Site.row]
def both := [Site.row, Site.extra]

def opened (s y : Nat) : View := (some s,some 1,some y,true,some y)
def hidden (s f : Nat) : View := (some s,some f,none,false,none)

def expected (ws : List String) (y : Nat) (reopen : Bool) : List Row :=
  let first : List Row :=
    [((some 0,none,none,false,none),[],false),
     ((some 0,none,none,false,none),[],true),
     ((some 1,none,none,false,none),ws,false)]
  if reopen then first ++
    [(hidden 1 0,[],true),(hidden 2 0,["flag"],false),(opened 2 y,[],true)]
  else first ++ [(hidden 1 1,[],false),(opened 1 y,[],true)]

theorem traces :
    trace (program common 1) false = some (expected ["rows"] 3 false) ∧
    trace (program both 1) false = some (expected ["rows","y"] 9 false) ∧
    trace (program common 0) true = some (expected ["rows"] 3 true) ∧
    trace (program both 0) true = some (expected ["rows","y"] 9 true) := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

theorem settled :
    result (program common 1) [] false = some (opened 1 3) ∧
    result (program both 1) [] false = some (opened 1 9) ∧
    result (program common 0) [] false = some (hidden 1 0) ∧
    result (program both 0) [] false = some (hidden 1 0) ∧
    result (program common 0) [] true = some (opened 2 3) ∧
    result (program both 0) [] true = some (opened 2 9) := by
  refine ⟨?_,?_,?_,?_,?_,?_⟩ <;> decide +kernel

def stored (a : Example) : Option Nat := do
  let t ← (Engine.boot a 2 id (input [])).join
  let u ← (Engine.edit a 2 t (InjectOrder.cmd 1)).join
  num (read? u.1.1.root (addr "y")).join

-- The alternate graph reserves y even before a row exists. A fresh slot
-- has no prior original to restore over its routed payload.
theorem dormant : stored (program common 0) = none ∧ stored (program both 0) = some 9 := by
  decide +kernel

#print axioms traces
#print axioms settled
#print axioms dormant

-- With a prior row, the same overwrite uses the original choice.
theorem existing :
    result (program common 1) [0] false = some (opened 1 3) ∧
    result (program both 1) [0] false = some (opened 1 3) ∧
    result (program common 1) [1] false = some (opened 1 9) ∧
    result (program both 1) [1] false = some (opened 1 9) := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

#print axioms existing

def display (r : Row) : String :=
  let ((s,f,parent,live,y),ws,fixed) := r
  let n := fun (v : Option Nat) => (v.map toString).getD "u"
  let writes := if ws.isEmpty then "-" else String.intercalate "," ws
  let field := if live then n y else "off"
  s!"{n s} | {n f} | {n parent} | {field} | {writes} | {fixed}"

#eval IO.println <| Id.run do
  let table : Bool → List String := fun (reopen : Bool) =>
    let labels := ["boot 0","boot 1","merge 1.0","merge 1.1"] ++
      if reopen then ["merge 2.0","merge 2.1"] else ["merge 1.2"]
    let pairs := (expected ["rows"] 3 reopen).zip (expected ["rows","y"] 9 reopen)
    (labels.zip pairs).map fun (label,left,right) =>
      s!"| {if reopen then 0 else 1} | {label} | {display left} | {display right} |"
  return String.intercalate "\n" (table false ++ table true)

end Checks.Blueprint.NewRow
