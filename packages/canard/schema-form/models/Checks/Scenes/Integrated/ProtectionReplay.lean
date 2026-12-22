import Checks.Scenes.Integrated.TreeParent
import Checks.Recurrence.Tree.Protection.Settlement

open Wave.StepWave

namespace Checks.Scenes.ProtectionReplay

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave.Tree

namespace Rows

open TreeRows

def m := (graph true true).model
def first := Protection.capture m (begin true)
def second := Protection.step m first

theorem reads :
    cell true true second.1 "ca" = some 1 ∧ cell true true second.1 "cb" = some 2 := by
  exact ⟨rfl,rfl⟩

theorem length :
    (positions second.1.root).length = 2 ∧ second.1.held "root" = true ∧
    second.1.held "a" = true ∧ second.1.held "b" = true := by
  exact ⟨rfl,rfl,rfl,rfl⟩

theorem first_fixed :
    second ≠ first ∧ Protection.step m second = second := by
  have initialOK : aligned m first.1 := initial _ _ _
  have ok : aligned m second.1 := Protection.valid_next m first
  constructor
  · intro eq
    exact (TreeRows.first_fixed true).1 ((Protection.fixed _ _ _ initialOK).mp eq)
  · apply (Protection.fixed m second.1 second.2 ok).mpr
    exact (verified true true second.1 rfl ok (Protection.previous m first)).mp rfl

end Rows

namespace Parent

open TreeParent

def first := Protection.capture (model true) (begin true)
def second := Protection.step (model true) first

theorem reads : get true second.1 "x" = some 2 ∧ second.1.held "p" = true := ⟨rfl,rfl⟩

theorem first_fixed :
    second ≠ first ∧ Protection.step (model true) second = second := by
  have ok : aligned (model true) first.1 := initial _ _ _
  have next : aligned (model true) second.1 := Protection.valid_next _ _
  constructor
  · intro eq
    exact (TreeParent.first_fixed true).1 ((Direct.same_test _ _ ok).mpr
      ((Protection.fixed _ _ _ ok).mp eq))
  · apply (Protection.fixed _ _ _ next).mpr
    apply (Direct.same_test _ _ next).mp
    exact (verified true second.1 next (Protection.previous _ first)).mp rfl

end Parent

#print axioms Rows.reads
#print axioms Rows.length
#print axioms Rows.first_fixed
#print axioms Parent.reads
#print axioms Parent.first_fixed

#eval IO.println <| Id.run do
  let line := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let head := ["wave", "restored row 0", "restored row 1", "writes", "fixed",
    "recursive row 0", "recursive row 1", "writes", "fixed"]
  let row := fun n a b => line ([n] ++ TreeRows.columns true true a ++ TreeRows.columns true true b)
  return String.intercalate "\n" [line head, line (head.map fun _ => "---"),
    row "0" (TreeRows.begin true) Rows.first.1, row "1" (TreeRows.ready true) Rows.second.1]

#eval IO.println <| Id.run do
  let line := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let head := ["wave", "direct source", "direct p", "direct x", "write p", "fixed",
    "recursive source", "recursive p", "recursive x", "write p", "fixed"]
  let row := fun n a b => line ([n] ++ TreeParent.columns true a ++ TreeParent.columns true b)
  return String.intercalate "\n" [line head, line (head.map fun _ => "---"),
    row "0" (TreeParent.begin true) Parent.first.1, row "1" (TreeParent.settled true) Parent.second.1]

end Checks.Scenes.ProtectionReplay
