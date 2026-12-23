import Wave.StepWave.Form.Input.ObjectEdit
import Wave.StepWave.Form.Settlement.Checked
import Checks.Recurrence.Form.Selection
import Wave.StepWave.Form.Input.Supply
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.KindSwitch

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form Wave.StepWave.Tree
open Wave.StepWave.Tree.Protection
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (numeric)

inductive Site where
  | root | left | right | kind | x | y | total
  deriving DecidableEq

def bs : List (Nat × Fragments.Part Nat Site) := [(0,.site .left),(1,.site .right)]
def tag (k : Nat) := [some k]
def addr (k : String) : Addr := if k == "" then [] else [.key k]
def test (r : Raw Nat) := Kind.hit tag ((numeric Nat).take (read? r (addr "kind")).join)
def check (r : Raw Nat) : Site → Bool
  | .left => test r 0
  | .right => test r 1
  | _ => true

theorem unique (r : Raw Nat) :
    Kind.accepts tag "kind" bs = true ∧
    Fragments.compile (test r) (check r) (.oneOf bs) =
      Selection.pick (test r) (check r) tag ((numeric Nat).take (read? r (addr "kind")).join) bs := by
  have yes : Kind.accepts tag "kind" bs = true := by decide +kernel
  refine ⟨yes,(Selection.single _ _ _ _ _ _ yes (fun _ _ => rfl) ?_).1⟩
  intro b mem
  simp only [bs,List.mem_cons,List.not_mem_nil,or_false] at mem
  rcases mem with rfl | rfl <;> exact fun h => h

def parts : Site → Fragments.Part Nat Site
  | .root => .allOf [.site .root,.oneOf bs]
  | d => .site d

def props : Site → List (String × Site)
  | .root => [("kind",.kind),("total",.total)]
  | .left => [("x",.x)]
  | .right => [("y",.y)]
  | _ => []

def graph : Form.Schema Nat Site :=
  {(Fragments.graph [.root] props (fun _ _ => []) parts (fun r _ => test r) (fun r _ => check r)) with
    allows := fun d k => match d with
      | .root | .left | .right => decide (k = .object)
      | _ => decide (k = .number) }

def a : Program Nat Site Unit Unit (numeric Nat) where
  graph := graph
  fuel := 4
  key := fun p => match p with | [.key k] => k | _ => ""
  addr := addr
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ p => match p with
    | [.key "x"] => some (.number 5)
    | [.key "y"] => some (.number 3)
    | _ => none
  formula := fun d => if d = .total then some () else none
  handler := fun _ => none
  expr := fun _ _ => ⟨["x"],fun xs => xs.head?.join.map (· * 2)⟩
  body := fun _ _ _ _ => []
  permits := fun _ _ _ => false
  protect := fun _ _ _ => true

abbrev State := Form.Full Nat (Layout Site) Unit Unit (numeric Nat)
def input : Raw Nat :=
  let o := (Object.empty.write "kind" (some (.number 0))).write "x" (some (.number 7))
  some (.object (o.write "y" (some (.number 9))))

def x0 := graph.table input a.fuel
def init := enterFrom a.model namesAt depthOf x0 input (Supply.prepare x0 (a.fallback x0) a input)
def cmd (n : Nat) : Object String (Input Nat) := Object.empty.write "kind" (some (.number n))
def right := ObjectEdit.submit true (cmd 1) a (a.wave init)
def back (merge : Bool) := ObjectEdit.submit merge (cmd 0) a (a.wave right)
def keys (t : State) := (a.frame t.1.1.shape).keys

theorem initialized : Supply.beginWith (a.fallback x0) a input input = some init := by
  have ok : x0.isSome = true := by decide +kernel
  change (if x0.isSome then some init else none) = _
  rw [ite_eq_left ok]

abbrev Row := Option Nat × List (Option Nat) × List (Option Nat) × Option Nat ×
  List (Option Nat) × Bool
def report (t : State) (past : List String) : Row :=
  let m := a.attached t.2
  let num := (numeric Nat).take
  let values := fun r k => num (read? r (addr k)).join
  (t.1.1.shape.map List.length,
   ["kind","x","y","total"].map (values (m.view t.1.1.shape t.1.1.root)),
   ["x","y"].map (values t.1.1.root),num ((t.2 []).read "y"),
   (formulas m t.1.1).map (fun w => num w.2),a.stable t past)

def r0 : Row := (some 4,[some 0,some 7,some 9,none],[some 7,none],some 9,[some 14],false)
def r1 : Row := (some 4,[some 0,some 7,some 9,some 14],[some 7,none],some 9,[],true)
def r2 : Row := (some 4,[some 1,none,some 3,some 14],[some 7,some 3],none,[],false)
def r3 : Row := (some 4,[some 1,none,some 3,some 14],[some 7,some 3],none,[],true)
def r4 : Row := (some 4,[some 0,some 7,none,some 14],[some 7,some 3],none,[some 14],false)
def r5 : Row := (some 4,[some 0,some 7,none,some 14],[some 7,some 3],none,[],true)
def r6 : Row := (some 4,[some 0,some 5,none,none],[some 5,none],none,[some 10],false)
def r7 : Row := (some 4,[some 0,some 5,none,some 10],[some 5,none],none,[],true)

theorem start : report init [] = r0 ∧ report (a.wave init) (keys init) = r1 := by
  constructor <;> decide +kernel

theorem away : report right (keys init) = r2 ∧ report (a.wave right) (keys right) = r3 := by
  constructor <;> decide +kernel

theorem merge : report (back true) (keys right) = r4 ∧
    report (a.wave (back true)) (keys (back true)) = r5 := by
  constructor <;> decide +kernel

theorem overwrite : report (back false) (keys right) = r6 ∧
    report (a.wave (back false)) (keys (back false)) = r7 := by
  constructor <;> decide +kernel

theorem ready_init : Checked.ready a init [] := by
  refine ⟨fun _ _ => ⟨rfl,rfl⟩,Wave.StepWave.Form.startAligned (a.attached init.2) _ _ _,?_,by decide +kernel⟩
  exact Wave.StepWave.Activity.Extras.Nested.prune_twice _ _

theorem ready_submit (a : Program Nat Site Unit Unit (numeric Nat)) (t : State) (mode : Bool) (n : Nat)
    (ok : (ObjectEdit.submit mode (cmd n) a (a.wave t)).1.1.shape.isSome = true) :
    Checked.ready a (ObjectEdit.submit mode (cmd n) a (a.wave t)) ((a.frame t.1.1.shape).keys) := by
  have h := Form.atomic a.model namesAt depthOf
    ((a.wave t).1,ObjectEdit.extras mode (cmd n) (a.wave t)) []
    (ObjectEdit.edit mode (cmd n)) (ObjectEdit.supply mode (cmd n) a (a.wave t)) some
  exact ⟨a.previous t,h.2.2.1,h.2.2.2,ok⟩

theorem one {D : Type} [DecidableEq D] (a : Program Nat D Unit Unit (numeric Nat))
    (t : Form.Full Nat (Layout D) Unit Unit (numeric Nat)) (past : List String)
    (ok : Checked.ready a t past)
    (diff : a.stable t past = false)
    (valid : (a.wave t).1.1.shape.isSome = true)
    (stop : a.stable (a.wave t) ((a.frame t.1.1.shape).keys) = true) :
    a.wave t ≠ t ∧ a.checked (a.wave t) = some (a.wave t) ∧
    Checked.search a t past 1 = some (some (a.wave t,(a.frame t.1.1.shape).keys)) := by
  have h : a.checked t = some (a.wave t) := by
    change (if (a.wave t).1.1.shape.isSome then some (a.wave t) else none) = _
    rw [ite_eq_left valid]
  refine ⟨fun same => ?_,(Checked.fixed a _ _ (Checked.next a t _ h).2).mp stop,?_⟩
  · rw [same,← Checked.fixed a t past ok,diff] at h
    contradiction
  · unfold Checked.search
    rw [Bounded.search]
    simp only [Checked.step,Checked.stop,diff,Bool.false_eq_true,ite_false,h,Option.map_some]
    rw [Bounded.search,ite_eq_left (show Checked.stop a (some (a.wave t,(a.frame t.1.1.shape).keys)) = true from stop)]

theorem first :
    let reached := fun t p => a.wave t ≠ t ∧ a.checked (a.wave t) = some (a.wave t) ∧
      Checked.search a t p 1 = some (some (a.wave t,keys t))
    reached init [] ∧ reached right (keys init) ∧
      reached (back true) (keys right) ∧ reached (back false) (keys right) := by
  refine ⟨one a _ _ ready_init ?_ ?_ ?_,one a _ _ (ready_submit a init true 1 ?_) ?_ ?_ ?_,
    one a _ _ (ready_submit a right true 0 ?_) ?_ ?_ ?_,
    one a _ _ (ready_submit a right false 0 ?_) ?_ ?_ ?_⟩
  all_goals decide +kernel

#print axioms unique
#print axioms initialized
#print axioms start
#print axioms away
#print axioms merge
#print axioms overwrite
#print axioms ready_init
#print axioms ready_submit
#print axioms one
#print axioms first
-- Render only the rows certified by start, away, merge and overwrite.
#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let num := fun (n : Option Nat) => (n.map toString).getD "-"
  let values := fun xs => String.intercalate ", " (List.map num xs)
  let cells := fun (r : Row) =>
    let (count,parent,stored,extra,ws,done) := r
    let write := match ws with
      | [none] => "undefined"
      | _ => if ws.isEmpty then "-" else values ws
    [num count,values parent,values stored,num extra,write,toString done]
  let labels := ["fields","kind,x,y,total","raw x,y","extra y","derived","fixed"]
  let head := ["input","wave"] ++ labels.map ("A " ++ ·) ++ labels.map ("B " ++ ·)
  let mut lines := [line head,line (head.map fun _ => "---")]
  for (label,i,left,rightRow) in [
    ("initial",0,r0,r0),("initial",1,r1,r1),("kind=1",0,r2,r2),("kind=1",1,r3,r3),
    ("kind=0",0,r4,r6),("kind=0",1,r5,r7)] do
    lines := lines ++ [line ([label,toString i] ++ cells left ++ cells rightRow)]
  return String.intercalate "\n" lines

end Checks.Scenes.KindSwitch
