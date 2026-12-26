import Checks.Scenes.SaveAfterWrite

namespace Checks.Scenes.InitialActivity

open Wave.Algebra Wave.Schema.Controls Checks.Schema.Activity
open Checks.Recurrence.AfterWrite AfterWrite.Price
open StructureChain (gates pair rule)
open SaveAfterWrite (hs g batch safe alone savedAtFirstRead)

-- Two independent loads, never a switch edit or a reset of a running form.
variable (x : Flags gates) (on n : Nat)

theorem first :
    let s := loadWith hs x on n
    pair s.flags = (decide (on = 1), (pair x).1) ∧
    cell hs s "price" = (if (pair x).1 then some n else none) :=
  ⟨(loadedWith hs x on n).flags, (loadedWith hs x on n).price⟩

theorem settled :
    let s := loadWith hs x on n
    let t := run g s 2
    step g t = t ∧
    pair t.flags = (decide (on = 1), decide (on = 1)) ∧
    t.data.core.fields.read "price" = some (.number n) ∧
    cell hs t "price" = (if on = 1 then some n else none) ∧
    t.data.core.fields.read "copy" = (if on = 1 then some (.number n) else none) ∧
    t.data.core.fields.read "saved" = (if (pair x).1 then some (.number n) else none) := by
  have h := loadedWith hs x on n
  have after := (h.next safe).next safe
  exact ⟨SaveAfterWrite.bound x (loadWith hs x on n).data, after.flags, after.priceRaw,
    by simpa only [run, decide_eq_true_eq] using after.price,
    copyWith safe alone x on n, savedAtFirstRead h (by intro eq; cases eq)⟩

-- The first read and the resulting injection are independent of on.
-- The settled price and copy are not.
theorem fromInitial :
    let s := initial g (priceInput on n)
    let t := run g s 2
    cell hs s "price" = some n ∧
    step g t = t ∧
    cell hs t "price" = (if on = 1 then some n else none) ∧
    t.data.core.fields.read "copy" = (if on = 1 then some (.number n) else none) ∧
    t.data.core.fields.read "saved" = some (.number n) := by
  obtain ⟨fixed, _, _, price, copy, saved⟩ := settled (seed true) on n
  exact ⟨(first (seed true) on n).2, fixed, price, copy, saved⟩

-- Equality at settlement is a diagnostic, not a requirement on inject.
theorem agree_iff :
    let t := run g (loadWith hs x on n) 2
    t.data.core.fields.read "saved" = t.data.core.fields.read "copy" ↔
      (pair x).1 = decide (on = 1) := by
  obtain ⟨_, _, _, _, copy, saved⟩ := settled x on n
  dsimp only
  rw [saved, copy]
  cases (pair x).1 <;> by_cases h : on = 1 <;> simp [h]

theorem noConstantSeed :
    ¬ ∃ y : Flags gates, ∀ k : Nat,
      let t := run g (loadWith hs y k n) 2
      t.data.core.fields.read "saved" = t.data.core.fields.read "copy" := by
  rintro ⟨y, always⟩
  have off : (pair y).1 = false := (agree_iff y 0 n).mp (always 0)
  have on : (pair y).1 = true := (agree_iff y 1 n).mp (always 1)
  exact Bool.false_ne_true (off.symm.trans on)

#print axioms first
#print axioms settled
#print axioms fromInitial
#print axioms agree_iff
#print axioms noConstantSeed

private def columns (s : State g) :=
  let bit := fun b : Bool => if b then "1" else "0"
  let flags := pair s.flags
  let showKey := fun k => AfterWrite.Price.number (cell hs s k)
  let write := fun v : Option (Option (Value Nat)) =>
    (v.map fun raw => AfterWrite.Price.number (numericReading rule raw)).getD "-"
  [bit flags.1 ++ bit flags.2, showKey "price", showKey "copy", showKey "saved",
    write (request hs s), write ((batch s).read "saved")]

-- Compare both seeds through the proved bound, including early fixed points.
private def row (k i : Nat) :=
  let side := fun s => columns (run g s i)
  let start := initial g (priceInput k 7)
  let hidden := loadWith hs (seed false) k 7
  "| " ++ String.intercalate " | " ([toString k, toString i] ++ side start ++ side hidden) ++ " |"

#eval IO.println (
  let header := ["on", "wave", "11 active", "price", "copy", "saved", "write copy", "write saved",
    "00 active", "price", "copy", "saved", "write copy", "write saved"]
  String.intercalate "\n" (
    ["| " ++ String.intercalate " | " header ++ " |",
     "| " ++ String.intercalate " | " (header.map fun _ => "---") ++ " |"] ++
    [1,0].flatMap fun k => [0,1,2].map (row k)))

end Checks.Scenes.InitialActivity
