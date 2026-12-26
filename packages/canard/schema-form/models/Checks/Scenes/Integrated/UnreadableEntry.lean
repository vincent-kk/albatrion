import Wave.StepWave.Form.Input.Supply
import Checks.Schema.Field
import Wave.StepWave.Form.Settlement.Checked

open Wave.StepWave

namespace Checks.Scenes.UnreadableEntry

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form Wave.StepWave.Tree
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (numeric)

def graph : Form.Schema Nat Bool where
  roots := [true]
  properties d := if d then [("x",false)] else []
  items _ _ := []
  expand _ _ d := [d]
  allows := fun host k => decide (k = .number) || host && decide (k = .object)

def a : Program Nat Bool Unit Unit (numeric Nat) where
  graph := graph
  fuel := 2
  key := fun p => if p.isEmpty then "" else "x"
  addr := fun k => if k == "" then [] else [.key k]
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ p => if p.isEmpty then none else some (.number 5)
  formula := fun _ => none
  handler := fun _ => none
  expr := fun _ _ => ⟨[],fun _ => none⟩
  body := fun _ _ _ _ => []
  permits := fun _ _ _ => false
  protect := fun _ _ _ => true

def raw : Raw Nat := some (.string "abc")
def x := graph.table none a.fuel
def program (give : Bool) := { a with fallback := fun y p => if give then a.fallback y p else none }

-- On a present string with no parent default the previous scalar arm
-- returned the original unconditionally. Keep this comparison local.
def supplied (repaired give : Bool) :=
  let m := program give
  if repaired then Supply.assemble x (m.rule x) (m.fallback x) (depthOf x) [] none raw
  else raw

def init (repaired give : Bool) :=
  let m := program give
  let r := supplied repaired give
  enterFrom m.model namesAt depthOf x raw
    (if repaired then Supply.prepare x (m.fallback x) m raw
     else (Partition.strip (namesAt x) [] r,Partition.extra (namesAt x) r))

theorem reachable (give : Bool) :
    x.isSome = true ∧ (namesAt x []).has "x" = true ∧
    Wave.Schema.Field.read (a.rule x []) raw = none ∧
    (a.rule x []).allows .object = true ∧
    Supply.beginWith ((program give).fallback x) (program give) none raw = some (init true give) := by
  have yes : x.isSome = true := by decide +kernel
  refine ⟨yes,by decide +kernel,rfl,by decide +kernel,?_⟩
  change (if x.isSome then some (init true give) else none) = _
  rw [ite_eq_left yes]

theorem changed :
    supplied false true = raw ∧ supplied true false = raw ∧
    (Value.fields (supplied true true)).read "x" = some (.number 5) ∧
    Supply.assemble x (a.rule x) (a.fallback x) (depthOf x) [] none (some (.number 7)) =
      some (.number 7) := by
  exact ⟨rfl,rfl,rfl,rfl⟩

-- A stored array can be unreadable at this union as well.
theorem array_case :
    let r := some (Value.array (Number := Nat) (Wave.Algebra.Array.ofItems [some (.number 7)]))
    let read := fun give => Supply.assemble x (a.rule x) ((program give).fallback x) (depthOf x) [] none r
    (positions (read false)).length = 1 ∧
    (positions (read true)).length = 0 ∧ (Value.fields (read true)).read "x" = some (.number 5) :=
  ⟨rfl,rfl,rfl⟩

theorem fixed (repaired give : Bool) :
    (program give).checked (init repaired give) = some (init repaired give) := by
  apply (Checked.fixed (program give) (init repaired give) [] ?_).mp
  · cases repaired <;> cases give <;> decide +kernel
  · refine ⟨fun _ _ => ⟨rfl,rfl⟩,Wave.StepWave.Form.startAligned ((program give).attached (init repaired give).2) _ _ _,?_,rfl⟩
    exact Wave.StepWave.Activity.Extras.Nested.prune_twice _ _

def showRoot : Raw Nat → String
  | some (.string s) => s
  | some (.object o) => match (numeric Nat).take (o.read "x") with
    | some n => "{x:" ++ toString n ++ "}"
    | none => "{}"
  | none => "undefined"
  | _ => "other"

def row (repair give : Bool) :=
  let t := init repair give
  let m := program give
  (showRoot t.1.1.root,showRoot ((m.attached t.2).view t.1.1.shape t.1.1.root),m.stable t [])

theorem table :
    row false false = ("abc","undefined",true) ∧ row true false = row false false ∧
    row false true = row false false ∧ row true true = ("{x:5}","{x:5}",true) := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

#print axioms reachable
#print axioms changed
#print axioms array_case
#print axioms fixed
#print axioms table
#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let cells := fun repair give =>
    let (stored,view,done) := row repair give
    [stored,view,toString done]
  let head := ["x default","wave","A raw","A read","A fixed","B raw","B read","B fixed"]
  let mut lines := [line head,line (head.map fun _ => "---")]
  for give in [false,true] do
    lines := lines ++ [line ([if give then "5" else "-","0"] ++ cells false give ++ cells true give)]
  return String.intercalate "\n" lines

end Checks.Scenes.UnreadableEntry
