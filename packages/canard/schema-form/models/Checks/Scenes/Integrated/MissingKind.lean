import Checks.Scenes.Integrated.KindSwitch
import Checks.Recurrence.Form.ActiveBranches

open Wave.StepWave

namespace Checks.Scenes.MissingKind

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form
open Wave.StepWave.Integrated (numeric)
open Wave.StepWave.Form.Schema (namesAt depthOf)
open KindSwitch

def byActivation := {(Fragments.graph [.root] props (fun _ _ => [])
  (fun d => ActiveBranches.lower (parts d)) (fun r _ => test r) (fun _ _ _ => true)) with
  allows := graph.allows }

theorem same_program : { a with graph := byActivation } = a := by
  have eq : byActivation = graph := by
    unfold byActivation
    rw [ActiveBranches.graph_eq _ _ _ parts _ (fun r _ => check r)]
    rfl
  rw [eq]
  rfl

def edit (erase : Bool) : Object String (Input Nat) :=
  if erase then Object.empty.write "kind" (some .undefined) else cmd 2

def gap (erase : Bool) := ObjectEdit.submit true (edit erase) a (a.wave init)
def again (erase : Bool) := ObjectEdit.submit true (cmd 0) a (a.wave (gap erase))

def row (erase done : Bool) : Row :=
  (some 3,[if erase then none else some 2,none,some 9,some 14],[some 7,none],some 9,
   [],done)

def valid (t : State) :=
  let root := (a.attached t.2).view t.1.1.shape t.1.1.root
  (Fragments.compile (test root) (check root) (.oneOf bs)).valid

def returned : Row := (some 4,[some 0,some 7,some 9,some 14],[some 7,none],some 9,[some 14],false)

theorem table (erase : Bool) :
    report (gap erase) (keys init) = row erase false ∧
    report (a.wave (gap erase)) (keys (gap erase)) = row erase true ∧
    report (again erase) (keys (gap erase)) = returned ∧
    report (a.wave (again erase)) (keys (again erase)) = r1 := by
  cases erase <;> refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

theorem validation (erase : Bool) :
    valid init = true ∧ valid (a.wave init) = true ∧
    valid (gap erase) = false ∧ valid (a.wave (gap erase)) = false ∧
    valid (again erase) = true ∧ valid (a.wave (again erase)) = true := by
  cases erase <;> decide +kernel

theorem visible (erase : Bool) :
    keys (gap erase) = ["","kind","total"] ∧
    (numeric Nat).take (read? (gap erase).1.1.root (addr "kind")).join =
      (if erase then none else some 2) := by
  cases erase <;> decide +kernel

theorem after_edit (a : Program Nat Site Unit Unit (numeric Nat)) (t : State)
    (v : Object String (Input Nat))
    (ok : (ObjectEdit.submit true v a (a.wave t)).1.1.shape.isSome = true) :
    Checked.ready a (ObjectEdit.submit true v a (a.wave t)) ((a.frame t.1.1.shape).keys) := by
  have h := Form.atomic a.model namesAt depthOf
    ((a.wave t).1,ObjectEdit.extras true v (a.wave t)) []
    (ObjectEdit.edit true v) (ObjectEdit.supply true v a (a.wave t)) some
  exact ⟨a.previous t,h.2.2.1,h.2.2.2,ok⟩

theorem settled (erase : Bool) :
    let reached := fun t p => a.wave t ≠ t ∧ a.checked (a.wave t) = some (a.wave t) ∧
      Checked.search a t p 1 = some (some (a.wave t,keys t))
    reached (gap erase) (keys init) ∧ reached (again erase) (keys (gap erase)) := by
  refine ⟨one a _ _ (after_edit a init (edit erase) ?_) ?_ ?_ ?_,
    one a _ _ (ready_submit a (gap erase) true 0 ?_) ?_ ?_ ?_⟩
  all_goals cases erase <;> decide +kernel

#print axioms same_program
#print axioms table
#print axioms validation
#print axioms visible
#print axioms after_edit
#print axioms settled
-- The two columns differ only in the external command. The program
-- with guarded declarations is equal on both runs by same_program.
#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let num := fun (n : Option Nat) => (n.map toString).getD "-"
  let values := fun xs => String.intercalate ", " (List.map num xs)
  let head := ["input","wave","A kind,x,y,total","B kind,x,y,total","fields",
    "raw x","extra y","derived","oneOf","fixed"]
  let mut lines := [line head,line (head.map fun _ => "---")]
  for (label,i,left,rightRow,ok) in [
    ("initial",0,r0,r0,true),("initial",1,r1,r1,true),
    ("change",0,row false false,row true false,false),
    ("change",1,row false true,row true true,false),
    ("return",0,returned,returned,true),("return",1,r1,r1,true)] do
    let (size,parent,stored,extra,ws,done) := left
    let write := match ws with
      | [none] => "undefined"
      | _ => if ws.isEmpty then "-" else values ws
    lines := lines ++ [line [label,toString i,values parent,values rightRow.2.1,
      num size,num stored.head?.join,num extra,write,toString ok,toString done]]
  return String.intercalate "\n" lines

end Checks.Scenes.MissingKind
