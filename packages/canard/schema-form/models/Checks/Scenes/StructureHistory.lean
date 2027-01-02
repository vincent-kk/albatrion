import Checks.Scenes.StructureChain
import Checks.Schema.Activity.Dependence

namespace Checks.Scenes.StructureHistory

open Wave.Algebra Wave.Schema.Controls Checks.Schema.Activity Checks.Recurrence.Activity
open Checks.Scenes.StructureChain

-- on is always active. price is never referenced. The incoming mode
-- alone determines which of two different results is produced.
theorem onlyMode (x y : Flags gates) :
    evaluate rule gates closed x = evaluate rule gates closed y ↔
    active gates x "mode" = active gates y "mode" := by
  rw [sameNext]
  constructor
  · intro h
    exact h "price" rfl (show true ≠ false by decide)
  · intro eq k h
    by_cases p : k = "price"
    · subst k; exact fun _ => eq
    by_cases m : k = "mode"
    · subst k; exact fun _ => rfl
    have atKey : gates.read k = some (gates.value k h) := by simp [Object.read, h]
    simp [gates, Object.read_write_at, p, m] at atKey

-- Start at the same settled object. The second path makes one extra
-- edit and settles before the common final overwrite of on.
private def middle := edit load 2
private def viaTwo := edit middle 0
private def waitTwo (s : Flags gates) := run rule gates middle (ready s)
private def indirect (s : Flags gates) := run rule gates viaTwo (waitTwo s 2)

theorem sameObject : viaTwo = closed := Object.write_write _ _ _ _

theorem settledBeforeEdit (s : Flags gates) :
    evaluate rule gates load (ready s) = ready s ∧
    waitTwo s 3 = waitTwo s 2 := ⟨(afterTwo load s).2, (afterTwo middle (ready s)).2⟩

private def price (f : Fields Nat) (x : Flags gates) :=
  Checks.Schema.Activity.read rule gates f x "price"

theorem differs (s : Flags gates) :
    price closed (closing s 1) = some 7 ∧ price viaTwo (indirect s 1) = none ∧
    closing s 1 ≠ indirect s 1 ∧ closing s 2 = indirect s 2 := by
  refine ⟨rfl, rfl, ?_, ?_⟩
  · intro same
    have eq := congrArg pair same
    change (false, true) = (false, false) at eq
    contradiction
  · unfold closing indirect
    rw [sameObject]
    exact agreeAfterTwo closed _ _

-- Even the post-evaluation reading of this one field cannot be reproduced
-- from the stored object alone on both paths.
theorem noReader (s : Flags gates) :
    ¬ ∃ compute : Fields Nat → Option Nat,
      compute closed = price closed (closing s 1) ∧
      compute viaTwo = price viaTwo (indirect s 1) := by
  rintro ⟨compute, direct, via⟩
  have eq := (direct.trans (differs s).1).symm.trans
    ((congrArg compute sameObject.symm).trans (via.trans (differs s).2.1))
  contradiction

#print axioms onlyMode
#print axioms sameObject
#print axioms settledBeforeEdit
#print axioms differs
#print axioms noReader

private def cell (f : Fields Nat) (x : Flags gates) :=
  let bit := fun b : Bool => if b then "1" else "0"
  bit (pair x).1 ++ bit (pair x).2 ++ " / " ++ ((price f x).map toString).getD "undefined"

private def row (label : String) (left right : Fields Nat) (x y : Flags gates) :=
  "| " ++ String.intercalate " | " [label, cell left x, cell right y] ++ " |"

#eval IO.println (
  let s : Flags gates := fun _ _ => false
  String.intercalate "\n" (
    ["| edit | direct (active / price) | via 2 (active / price) |",
     "| --- | --- | --- |",
     row "initial (settled)" load load (ready s) (ready s),
     row "skip / on.setValue(2), 0" load middle (ready s) (waitTwo s 0),
     row "skip / on.setValue(2), 1" load middle (ready s) (waitTwo s 1),
     row "skip / on.setValue(2), 2" load middle (ready s) (waitTwo s 2)] ++
    [0,1,2].map fun n => row ("on.setValue(0), " ++ toString n)
      closed viaTwo (closing s n) (indirect s n)))

end Checks.Scenes.StructureHistory
