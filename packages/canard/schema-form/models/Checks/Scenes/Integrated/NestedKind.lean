import Checks.Scenes.Integrated.KindSwitch
import Wave.StepWave.Form.Laws.NestedLaw

open Wave.StepWave

namespace Checks.Scenes.NestedKind

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form Wave.StepWave.Tree
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (numeric)
open KindSwitch (Site r0 r1 r2 r3 r4 r5 r6 r7)

-- None is the outer wrapper. The original graph now reads at p.
abbrev Decl := Option Site
def p : Addr := [.key "p"]
def addr : String → Addr
  | "" => []
  | "p" => p
  | k => p ++ [.key k]

def graph : Form.Schema Nat Decl where
  roots := [none]
  properties
    | none => [("p",some .root)]
    | some d => (KindSwitch.props d).map (fun e => (e.1,some e.2))
  items _ _ := []
  expand r _ d := match d with
    | none => [none]
    | some s => (KindSwitch.graph.expand (read? r p).join [] s).map some
  allows := fun d k => KindSwitch.a.allows (d.getD .root) k

def a : Program Nat Decl Unit Unit (numeric Nat) where
  graph := graph
  fuel := 5
  key := fun q => match q with
    | [] => ""
    | [.key "p"] => "p"
    | [.key "p",.key k] => k
    | _ => "outside"
  addr := addr
  base := KindSwitch.a.base
  fallback := fun _ q => KindSwitch.a.fallback none q.tail
  formula := fun d => d.bind KindSwitch.a.formula
  handler := fun d => d.bind KindSwitch.a.handler
  expr := KindSwitch.a.expr
  body := KindSwitch.a.body
  permits := fun _ _ _ => false
  protect := fun _ _ _ => true

abbrev State := Form.Full Nat (Layout Decl) Unit Unit (numeric Nat)

def input : Raw Nat :=
  let inner := (Value.fields KindSwitch.input).write "note" (some (.number 4))
  let outer := Object.empty.write "p" (some (.object inner))
  some (.object (outer.write "token" (some (.number 8))))

def x0 := graph.table input a.fuel
def init := enterFrom a.model namesAt depthOf x0 input (Supply.prepare x0 (a.fallback x0) a input)
def command (merge : Bool) (v : Object String (Input Nat)) : ObjectRoute.Command Nat :=
  (merge,Object.empty.write "p" (some (.object v)))
def switchTo := command true ((KindSwitch.cmd 1).write "note" (some (.number 6)))
def right := NestedEdit.submit switchTo a (a.wave init)
def back (merge : Bool) := NestedEdit.submit (command merge (KindSwitch.cmd 0)) a (a.wave right)
def keys (t : State) := (a.frame t.1.1.shape).keys

theorem initialized : Supply.beginWith (a.fallback x0) a input input = some init := by
  have ok : x0.isSome = true := by decide +kernel
  change (if x0.isSome then some init else none) = _
  rw [ite_eq_left ok]

abbrev Row := KindSwitch.Row × Option Nat × Option Nat

def observe (t : State) (past : List String) : Row :=
  let m := a.attached t.2
  let num := (numeric Nat).take
  let values := fun r k => num (read? r (addr k)).join
  let view := m.view t.1.1.shape t.1.1.root
  ((t.1.1.shape.map List.length,
    ["kind","x","y","total"].map (values view),
    ["x","y"].map (values t.1.1.root),num ((t.2 p).read "y"),
    (formulas m t.1.1).map (fun w => num w.2),a.stable t past),
    num (read? view [.key "token"]).join,values view "note")

def liftRow (r : KindSwitch.Row) (token note : Option Nat) : Row :=
  ((r.1.map Nat.succ,r.2),token,note)

theorem start :
    observe init [] = liftRow r0 (some 8) (some 4) ∧
    observe (a.wave init) (keys init) = liftRow r1 (some 8) (some 4) ∧
    observe right (keys init) = liftRow r2 (some 8) (some 6) ∧
    observe (a.wave right) (keys right) = liftRow r3 (some 8) (some 6) := by
  refine ⟨?_,?_,?_,?_⟩ <;> apply Prod.ext <;> decide +kernel

theorem returned :
    observe (back true) (keys right) = liftRow r4 (some 8) (some 6) ∧
    observe (a.wave (back true)) (keys (back true)) = liftRow r5 (some 8) (some 6) ∧
    observe (back false) (keys right) = liftRow r6 none none ∧
    observe (a.wave (back false)) (keys (back false)) = liftRow r7 none none := by
  refine ⟨?_,?_,?_,?_⟩ <;> apply Prod.ext <;> decide +kernel

theorem first :
    let reached := fun t p => a.wave t ≠ t ∧ a.checked (a.wave t) = some (a.wave t) ∧
      Checked.search a t p 1 = some (some (a.wave t,keys t))
    reached init [] ∧ reached right (keys init) ∧
      reached (back true) (keys right) ∧ reached (back false) (keys right) := by
  have fresh : Checked.ready a init [] := by
    refine ⟨fun _ _ => ⟨rfl,rfl⟩,Wave.StepWave.Form.startAligned (a.attached init.2) _ _ _,?_,by decide +kernel⟩
    exact Wave.StepWave.Activity.Extras.Nested.prune_twice _ _
  refine ⟨KindSwitch.one a _ _ fresh ?_ ?_ ?_,
    KindSwitch.one a _ _ (NestedEdit.ready switchTo a _ _ (a.previous init) ?_) ?_ ?_ ?_,
    KindSwitch.one a _ _ (NestedEdit.ready (command true (KindSwitch.cmd 0)) a _ _
      (a.previous right) ?_) ?_ ?_ ?_,
    KindSwitch.one a _ _ (NestedEdit.ready (command false (KindSwitch.cmd 0)) a _ _
      (a.previous right) ?_) ?_ ?_ ?_⟩
  all_goals decide +kernel

#print axioms initialized
#print axioms start
#print axioms returned
#print axioms first

#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let num := fun (n : Option Nat) => (n.map toString).getD "-"
  let values := fun xs => String.intercalate ", " (List.map num xs)
  let cells := fun (z : Row) =>
    let ((size,parent,stored,extra,ws,done),token,note) := z
    let write := match ws with
      | [none] => "undefined"
      | _ => if ws.isEmpty then "-" else values ws
    [num size,values parent,values stored,values [token,note,extra],write,toString done]
  let labels := ["fields","p.kind,x,y,total","raw x,y","extra token,note,y","derived","fixed"]
  let head := ["input","wave"] ++ labels.map ("A " ++ ·) ++ labels.map ("B " ++ ·)
  let mut lines := [line head,line (head.map fun _ => "---")]
  let initialRow := fun r => liftRow r (some 8) (some 4)
  let keep := fun r => liftRow r (some 8) (some 6)
  for (label,i,left,rightRow) in [
    ("initial",0,initialRow r0,initialRow r0),("initial",1,initialRow r1,initialRow r1),
    ("kind=1",0,keep r2,keep r2),("kind=1",1,keep r3,keep r3),
    ("kind=0",0,keep r4,liftRow r6 none none),("kind=0",1,keep r5,liftRow r7 none none)] do
    lines := lines ++ [line ([label,toString i] ++ cells left ++ cells rightRow)]
  return String.intercalate "\n" lines

end Checks.Scenes.NestedKind
