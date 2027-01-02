import Checks.Scenes.AfterWrite.Observations
import Checks.Scenes.AfterWrite.Table
import Checks.Scenes.ActiveChain

namespace Checks.Scenes.CopyAfterWrite

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence
open Checks.Schema.Activity Checks.Recurrence.AfterWrite AfterWrite.Price
open StructureChain (gates rule pair)

private abbrev g := form []

private theorem safe : PreservesSources [] := by intro _ b h; cases h

theorem bound (x : Flags gates) (d : Inject.Ordered.State Nat) :
    let s := finish g x d
    step g (run g s 2) = run g s 2 :=
  twoWaves [] safe (by simp) x d

-- A wave can leave all stored fields and observation histories intact
-- and still be necessary. Its output changes what the next formula sees.
private theorem quiet (s : State g)
    (observed : s.data.core.last.read "copy" = some [cell [] s "price"])
    (other : ∀ k, k ≠ "copy" → s.data.core.last.read k = none)
    (empty : s.data.previous = []) : (step g s).data = s.data := by
  apply (Inject.Ordered.fixed_iff (current g s) s.data).mpr
  refine ⟨(Derived.fixed_iff _ _).mpr ?_, empty⟩
  apply Object.ext
  intro k
  rw [Derived.read_watch]
  by_cases h : k = "copy"
  · subst k; exact observed.symm
  · simp [current, g, form, Object.read_write_at, h, other k h]

private theorem history (s : State g) (k : String) (h : k ≠ "copy") :
    (step g s).data.core.last.read k = none := by
  change (Derived.watch (current g s).derived s.data.core.fields).read k = _
  simp [Derived.read_watch, current, g, form, Object.read_write_at, h]

variable (x : Flags gates) (n : Nat)

theorem delay :
    let a := close [] x n
    let b := reopen [] x n
    (step g a).data = a.data ∧ (step g b).data = b.data ∧
    pair a.flags = (false, true) ∧ pair (step g a).flags = (false, false) ∧
    pair b.flags = (true, false) ∧ pair (step g b).flags = (true, true) ∧
    request [] a = none ∧ request [] (step g a) = some none ∧
    request [] b = none ∧ request [] (step g b) = some (some (.number n)) := by
  intro a b
  have ha := closing safe x n
  have hb := opening safe x n
  have priceA : cell [] (step g a) "price" = none := (ha.next safe).price
  have priceB : cell [] (step g b) "price" = some n := (hb.next safe).price
  have a0 : a.data.core.last.read "copy" = some [cell [] a "price"] := by
    rw [ha.price]
    exact ((loaded [] x n).next safe).last
  have b0 : b.data.core.last.read "copy" = some [cell [] b "price"] := by
    rw [hb.price]
    exact (ha.next safe).last
  refine ⟨quiet a a0 (history (step g (load [] x n))) rfl,
    quiet b b0 (history (step g a)) rfl, ha.flags, (ha.next safe).flags, hb.flags,
    (hb.next safe).flags, unchanged a0, ?_, unchanged b0, ?_⟩
  · rw [changed (s := step g a) (some n) ha.last (by simp [priceA]), priceA]
    rfl
  · rw [changed (s := step g b) none hb.last (by simp [priceB]), priceB]
    rfl

-- Compare the computed copy with the original simultaneous reading,
-- after each input has reached its own fixed point.
theorem sameCopy :
    let agrees := fun (s : State g) (t : Derived.State Nat) =>
      (run g s 2).data.core.fields.read "copy" = (ActiveChain.advance t).fields.read "copy"
    agrees (load [] x n) (ActiveChain.load n) ∧
    agrees (close [] x n) (ActiveChain.close n) ∧
    agrees (reopen [] x n) (ActiveChain.reopen n) := by
  have alone : CopyAlone [] := by intro _ _ h; cases h
  exact ⟨copyAfterLoad safe alone x n,
    copyAfterEdit (m := false) safe alone (closing safe x n) (by decide),
    copyAfterEdit (m := true) safe alone (opening safe x n) (by decide)⟩

#print axioms bound
#print axioms delay
#print axioms sameCopy

#eval IO.println (table [] [] (fun _ => []))

end Checks.Scenes.CopyAfterWrite
