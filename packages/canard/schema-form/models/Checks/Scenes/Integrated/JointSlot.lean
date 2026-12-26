import Checks.Scenes.Integrated.LateSlot
import Checks.Recurrence.Tree.Protection.Joint
import Wave.Algebra.Value.Protection.Extent

open Wave.StepWave

namespace Checks.Scenes.JointSlot

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Checks.Scenes.LateSlot (model path array root slot stable Full)
open Wave.Algebra.Value.Protection.Extent (atLength)

def run (b : Bool) : Nat → Full
  | 0 => LateSlot.run b 0
  | i+1 => Joint.step (model b) (run b i)

theorem verified (b : Bool) (i : Nat) :
    stable b (run b i) = true ↔ run b (i+1) = run b i := by
  have ok : aligned (model b) (run b i).1 := by
    cases i with
    | zero => exact initial _ _ _
    | succ i => exact Protection.after (model b) (run b i).1 (run b i).2 _
  have past : ∀ k, k ∉ ((model b).frame false).keys →
      (run b i).1.lastF k = none ∧ (run b i).1.lastH k = none := by
    cases i with
    | zero => exact fun _ _ => ⟨rfl,rfl⟩
    | succ i => exact Protection.previous (model b) (run b i)
  exact (Protection.test (model b) (run b i) ok _ past _ beq_iff_eq).trans
    (Joint.fixed (model b) (run b i) ok).symm

theorem first (b : Bool) :
    run b 1 ≠ run b 0 ∧ run b 2 ≠ run b 1 ∧ run b 3 = run b 2 := by
  rw [ne_eq,ne_eq,← verified b 0,← verified b 1,← verified b 2]
  cases b <;> exact ⟨by intro h; contradiction, by intro h; contradiction,rfl⟩

theorem result (b : Bool) :
    slot (run b 0) = some none ∧ (run b 0).1.held "item" = false ∧
    slot (run b 1) = some (some (.number 5)) ∧ (run b 1).1.held "item" = true ∧
    injections (model b) (run b 1).1 = [(path "rows",some (array []))] ∧
    slot (run b 2) = some (some (.number 5)) ∧
    (positions (read? (run b 2).1.root (path "rows")).join).length = 1 := by
  cases b <;> exact ⟨rfl,rfl,rfl,rfl,rfl,rfl,rfl⟩

theorem alternate (b : Bool) :
    let a := positions (read? (run b 1).1.root (path "rows")).join
    let empty := Wave.Algebra.Array.ofItems (X := Value Nat) []
    atLength a.length a empty = atLength (max a.length empty.length) a empty := by
  intro a empty
  apply (Wave.Algebra.Value.Protection.Extent.coincide_iff _ _).mpr
  exact Nat.zero_le _

#print axioms verified
#print axioms first
#print axioms result
#print axioms alternate

#eval IO.println <| Id.run do
  let row := fun cs => "| " ++ String.intercalate " | " cs ++ " |"
  let head := ["wave","old child first","joint child first","joint parent first","write","held item","fixed"]
  let xs := fun (t : Full) => match slot t with
    | some (some (.number n)) => "[" ++ toString n ++ "]"
    | some none => "[undefined]"
    | _ => "[]"
  let cols := fun i =>
    let t := run false i
    let w := match injections (model false) t.1 with
      | [([.key "stage"],some (.number n))] => "stage=" ++ toString n
      | [([.key "rows"],some (.array a))] => "rows length=" ++ toString a.length
      | _ => "-"
    row [toString i, xs (LateSlot.run false i),xs t,xs (run true i),w,
      toString (t.1.held "item"),toString (stable false t)]
  return String.intercalate "\n" ([row head,row (head.map fun _ => "---")] ++ (List.range 3).map cols)

#eval IO.println <| Id.run do
  let row := fun cs => "| " ++ String.intercalate " | " cs ++ " |"
  let head := ["claims","proposal","fixed length","allow extension"]
  let xs := fun (a : Wave.Algebra.Array (Value Nat)) =>
    let cell := fun v => match v with | some (Value.number n) => toString n | _ => "undefined"
    "[" ++ String.intercalate ", " (a.items.map cell) ++ "]"
  let cases : List (List (Raw Nat) × List (Raw Nat)) :=
    [([some (.number 5)],[]),([none],[]),([],[some (.number 7)]),
      ([none],[some (.number 7),some (.number 8)])]
  let line := fun (pair : List (Raw Nat) × List (Raw Nat)) =>
    let a := Wave.Algebra.Array.ofItems pair.1
    let b := Wave.Algebra.Array.ofItems pair.2
    row [xs a,xs b,xs (atLength a.length a b),xs (atLength (max a.length b.length) a b)]
  return String.intercalate "\n" ([row head,row (head.map fun _ => "---")] ++ cases.map line)

end Checks.Scenes.JointSlot
