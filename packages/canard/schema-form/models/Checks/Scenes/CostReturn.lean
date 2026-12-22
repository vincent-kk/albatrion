import Checks.Scenes.Cost

namespace Checks.Scenes.CostReturn

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Single
open Checks.Scenes.Cost (cost load header rows)

-- Reuse the exact Cost schema, initial state, and atomic parent merge.
def manual := Cost.next load "cost" (.number 99)
def hidden := Cost.next manual "on" (.number 0)
def changedOff := Cost.next hidden "q" (.number 3)
def shown := Cost.next changedOff "on" (.number 1)
def changedOn := Cost.next shown "q" (.number 4)

-- The same hidden change, with the target cleared before hiding it.
def emptyOff := Cost.next Cost.hidden "q" (.number 3)
def emptyShown := Cost.next emptyOff "on" (.number 1)

private theorem quietOff : watch cost changedOff.fields = changedOff.last :=
  Eq.trans (b := none) rfl rfl

theorem whileHidden :
    hidden.last = some (some 2) ∧ changedOff.last = none ∧
    number cost changedOff.fields "q" = some 3 ∧
    visible cost changedOff.fields = none ∧
    changedOff.fields.read "cost" = some (.number 99) ∧
    request cost changedOff = none ∧ step cost changedOff = changedOff := by
  exact ⟨rfl, rfl, rfl, rfl, rfl, skip_unchanged cost changedOff quietOff,
    (fixed_iff cost changedOff).mpr quietOff⟩

theorem restored :
    visible cost shown.fields = some (.number 99) ∧
    request cost shown = none ∧ step cost shown = ⟨shown.fields, some (some 3)⟩ :=
  ⟨rfl, resume_populated cost changedOff rfl
    (Object.empty.write "on" (some (.number 1))) (some 3) rfl rfl⟩

theorem updatesAgain :
    changedOn.last = some (some 3) ∧
    request cost changedOn = some (some 40) ∧
    visible cost (step cost changedOn).fields = some (.number 40) := by
  refine ⟨rfl, ?_, rfl⟩
  exact fire_changed cost changedOn (x := some 3) (y := some 4) rfl rfl (by decide)

theorem emptyReturn :
    emptyShown.last = none ∧ visible cost emptyShown.fields = none ∧
    request cost emptyShown = some (some 30) ∧
    visible cost (step cost emptyShown).fields = some (.number 30) :=
  ⟨rfl, rfl, (on_entry cost emptyShown (q := some 3) rfl rfl).1, rfl⟩

-- Cost.settles bounds every trace by one wave. This decides whether
-- the incoming state was already fixed, including subscription history.
theorem firstFixed :
    step cost manual = manual ∧ step cost hidden ≠ hidden ∧
    step cost changedOff = changedOff ∧ step cost shown ≠ shown ∧
    step cost changedOn ≠ changedOn ∧ step cost emptyOff = emptyOff ∧
    step cost emptyShown ≠ emptyShown := by
  simp only [ne_eq, fixed_iff]
  decide

#print axioms whileHidden
#print axioms restored
#print axioms updatesAgain
#print axioms emptyReturn
#print axioms firstFixed

def table := String.intercalate "\n" (
  header ++
  rows "initial {on: 1, q: 2}" load ++
  rows "1. merge {cost: 99}" manual ++
  rows "1. merge {on: 0}" hidden ++
  rows "1. merge {q: 3}" changedOff ++
  rows "1. merge {on: 1}" shown ++
  rows "1. merge {q: 4}" changedOn ++
  rows "2. merge {cost: undefined}" Cost.cleared ++
  rows "2. merge {on: 0}" Cost.hidden ++
  rows "2. merge {q: 3}" emptyOff ++
  rows "2. merge {on: 1}" emptyShown)

#eval IO.println table

end Checks.Scenes.CostReturn
