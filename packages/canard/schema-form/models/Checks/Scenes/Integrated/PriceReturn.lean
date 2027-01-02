import Checks.Scenes.PriceReturn
import Checks.Recurrence.Integrated.Orders
import Checks.Recurrence.Integrated.Prefix
import Checks.Recurrence.Integrated.Changing.Compression

open Wave.StepWave

namespace Checks.Scenes.PriceReturn.Unified

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.StepWave.Integrated
open Checks.Scenes.AfterWrite.Price Checks.Scenes.AfterWrite.PriceSource

-- The C input with price omitted. The observation of a missing
-- price is distinct from an absent declaration.
def spec (x : Bool × Bool) : Spec Nat (Bool × Bool) Unit Unit where
  keys := ["on", "mode"] ++ (if x.2 then ["price"] else []) ++ ["copy", "saved"]
  initialRule _ := g.rule
  resolve f :=
    let one := fun k => match f k with
      | some (.number n) => n == 1
      | _ => false
    (one "on", one "mode")
  rule _ _ := g.rule
  live y k := if k == "mode" then y.1 else if k == "price" then y.2 else true
  fallback _ _ := none
  formula _ k := if k == "copy" then some () else none
  expr _ _ := mirror.asFormula
  handler _ k := if k == "price" then some () else none
  body _ _ v _ := [("saved",v.map Value.number)]

def input : Fields Nat :=
  (Object.empty.write "on" (some (.number 0))).write "mode" (some (.number 1))

def first := Changing.start spec (spec (true, true)) input
def second := Changing.step spec first
def third := Changing.step spec second

theorem lost :
    first.shape = (false, true) ∧ second.shape = (false, false) ∧
    second.lastH "price" = some ((), none) ∧
    Changing.clean spec second (spec first.shape).keys = false ∧ third ≠ second :=
  ⟨rfl, rfl, rfl, rfl, Changing.vanished spec second "price" (by decide)
    (.inr (by decide))⟩

theorem bit :
    third = Changing.trim spec second ∧ Changing.step spec third = third ∧
    second.raw = third.raw ∧ second.shape = third.shape := by
  have quiet : Changing.step spec (Changing.trim spec second) = Changing.trim spec second := by
    apply (Changing.fixed spec (Changing.trim spec second)).mpr
    exact (test _ _ (Changing.trimmed _ _ (Changing.next_covered spec first).1)).mp rfl
  have eq : third = Changing.trim spec second :=
    (Changing.step_trim spec second).symm.trans quiet
  exact ⟨eq, by rw [eq]; exact quiet, by rw [eq]; rfl, by rw [eq]; rfl⟩

theorem exactly_two :
    Changing.searchFrom spec first [] 1 = none ∧
    Changing.searchFrom spec first [] 2 = some third := by
  have ok := Changing.start_covered spec (spec (true,true)) input
  have early (i : Nat) (h : i ≤ 1) :
      Changing.trace spec first (i+1) ≠ Changing.trace spec first i := by
    match i with
    | 0 =>
      intro eq
      have bad := congrArg Memory.shape eq
      change (false, false) = (false, true) at bad
      contradiction
    | 1 => exact lost.2.2.2.2
    | _+2 => omega
  refine ⟨(Changing.exhausted _ _ _ ok _).mpr early, ?_⟩
  rcases Changing.outcome spec first [] ok 2 with ⟨_, miss⟩ | ⟨i,h,hit,eq,_⟩
  · exact False.elim (miss 2 (by decide) bit.2.1)
  · have yes : i = 2 := by
      have low : ¬ i ≤ 1 := fun h => early i h eq
      omega
    subst i
    exact hit

#print axioms lost
#print axioms bit
#print axioms exactly_two

#eval IO.println <| Id.run do
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let head := ["wave", "price active", "read price", "write copy", "write saved",
    "full fixed", "trim only", "clean", "compact fixed"]
  let mut lines := [row head, row (head.map fun _ => "---")]
  let mut s := first
  let mut prev := []
  for i in [:3] do
    let f := spec s.shape
    let trimmed := Changing.trim spec s
    let same := stable f trimmed
    let clean := Changing.clean spec s prev
    let display := fun v : Option Nat => (v.map toString).getD "undefined"
    let saveRequest := (request f s "price").bind (fun b => b.lookup "saved")
    let copyRequest := ask f s "copy"
    lines := lines ++ [row [toString i, toString s.shape.2, display (number f s "price"),
      (copyRequest.map toString).getD "-", (saveRequest.map (fun v => display (numericReading g.rule v))).getD "-", toString (Changing.check spec (s, prev)),
      toString same, toString clean, toString (clean && same)]]
    if i < 2 then
      prev := f.keys
      s := cachedRun f (Changing.step spec s) 0
  return String.intercalate "\n" lines

end Checks.Scenes.PriceReturn.Unified
