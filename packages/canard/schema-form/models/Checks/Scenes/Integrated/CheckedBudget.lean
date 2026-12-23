import Wave.StepWave.Form.Settlement.Checked
import Checks.Scenes.Integrated.GraphForm

open Wave.StepWave

namespace Checks.Scenes.CheckedBudget

open Checks.Scenes.GraphForm
open Wave.StepWave.Form Wave.StepWave.Tree

theorem initial_ready (fuel : Nat) (ok : (init fuel).1.1.shape.isSome = true) :
    Checked.ready (program fuel) (init fuel) [] := by
  refine ⟨fun _ _ => ⟨rfl,rfl⟩,Wave.StepWave.Form.startAligned ((program fuel).attached (init fuel).2) _ _ _,?_,ok⟩
  exact Wave.StepWave.Activity.Extras.Nested.prune_twice _ _

def result (fuel budget : Nat) : String :=
  match Checked.search (program fuel) (init fuel) [] budget with
  | none => "wave limit"
  | some none => "structure limit"
  | some (some _) => "settled"

theorem ready :
    Checked.ready (program 4) (init 4) [] ∧ Checked.ready (program 5) (init 5) [] :=
  ⟨initial_ready _ (by decide +kernel),initial_ready _ (by decide +kernel)⟩

theorem failure :
    Checked.search (program 4) (init 4) [] 0 = none ∧
    Checked.search (program 4) (init 4) [] 1 = some none ∧
    (program 4).checked (init 4) = none := by
  have off : (program 4).stable (init 4) [] = false := by decide +kernel
  have bad := table.2.1
  rw [Option.isSome_eq_false_iff,Option.isNone_iff_eq_none] at bad
  simp [Checked.search,Bounded.search,Checked.stop,Checked.step,off,bad]

def outputs (n : Nat) := (result 4 n,result 5 n)
def rows := [("wave limit","wave limit"),("structure limit","wave limit"),
  ("structure limit","settled")]

theorem results : (List.range 3).map outputs = rows := by
  simp only [show List.range 3 = [0,1,2] from rfl,List.map_cons,List.map_nil,rows,List.cons.injEq]
  refine ⟨?_,?_,?_,True.intro⟩ <;> decide +kernel

#print axioms initial_ready
#print axioms ready
#print axioms failure
#print axioms results
#eval IO.println <| Id.run do
  let mut lines := ["| wave budget | structure 4 | structure 5 |","| --- | --- | --- |"]
  for ((left,right),n) in rows.zipIdx do
    lines := lines ++ ["| " ++ toString n ++ " | " ++ left ++ " | " ++ right ++ " |"]
  return String.intercalate "\n" lines

end Checks.Scenes.CheckedBudget
