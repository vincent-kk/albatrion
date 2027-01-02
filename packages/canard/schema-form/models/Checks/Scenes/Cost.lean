import Lean.Data.Json
import Checks.Recurrence.Fragments.Single.Laws
import Checks.Schema.Field

namespace Checks.Scenes.Cost

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Single

private def onValue : Nat := 1
private def factor : Nat := 10

def cost : Binding Nat where
  rule := Checks.Schema.Field.numeric
  target := "cost"
  active := ⟨"on", fun v => decide (v = some onValue)⟩
  derived := ⟨"q", fun v => v.map (· * factor)⟩

-- Compare the whole JSON object with the notation for these two controls.
-- This is a rendering check, not an evaluator for arbitrary strings.
private def schema : Lean.Json :=
  let numeric := ("type", Lean.Json.str "number")
  let controls := Lean.Json.mkObj [
    ("active", .str ("../" ++ cost.active.source ++ " === " ++ toString onValue)),
    ("derived", .str ("../" ++ cost.derived.source ++ " * " ++ toString factor))]
  Lean.Json.mkObj [("type", .str "object"), ("properties", Lean.Json.mkObj [
    (cost.active.source, Lean.Json.mkObj [numeric]),
    (cost.derived.source, Lean.Json.mkObj [numeric]),
    (cost.target, Lean.Json.mkObj [numeric, ("controls", controls)])])]

#guard (Lean.Json.parse (include_str "Cost.json")).toOption == some schema

def load : State Nat :=
  initial ((Object.empty.write "on" (some (.number 1))).write "q" (some (.number 2)))

-- Each new patch is applied only after the preceding state has settled.
def next (s : State Nat) (key : String) (input : Input Nat) :=
  submit cost (step cost s) (Object.empty.write key (some input))

def cleared := next load "cost" .undefined
def hidden := next cleared "on" (.number 0)
def shown := next hidden "on" (.number 1)
def changed := next shown "q" (.number 3)

theorem settles (s : State Nat) : step cost (step cost s) = step cost s :=
  settled_after_step cost s (by decide) (by decide)

theorem firstFixed :
    step cost load ≠ load ∧ step cost cleared = cleared ∧
    step cost hidden ≠ hidden ∧ step cost shown ≠ shown ∧ step cost changed ≠ changed := by
  simp only [ne_eq, fixed_iff]
  decide

theorem results :
    let read := fun s => visible cost (step cost s).fields
    read load = some (.number 20) ∧ read cleared = none ∧
    read hidden = none ∧ read shown = some (.number 20) ∧ read changed = some (.number 30) :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

-- Exactly the same original object can require different actions.
theorem sameFields :
    cleared.fields = shown.fields := by
  apply Object.ext
  intro k
  by_cases hc : k = "cost"
  · subst k
    exact Eq.trans (b := none) rfl rfl
  by_cases ho : k = "on"
  · subst k
    exact Eq.trans (b := some (.number 1)) rfl rfl
  have keep (s : State Nat) (v : Input Nat) (quiet : request cost s = none) :
      (next s "on" v).fields.read k = s.fields.read k := by
    simp only [next, submit, step, quiet, merge, mergeControlled, reconcile]
    rw [Object.read_write_of_ne _ _ _ (show k ≠ cost.target from hc)]
    exact Input.read_merge_omitted (some (.object s.fields)) _ k
      (by simp [Object.read_write_at, ho])
  exact ((keep hidden (.number 1) rfl).trans (keep cleared (.number 0) rfl)).symm

theorem fields_insufficient :
    ¬ ∃ f : Fields Nat → Option (Option Nat), ∀ s, f s.fields = request cost s := by
  rintro ⟨f, h⟩
  have eq := (h cleared).symm.trans ((congrArg f sameFields).trans (h shown))
  change (none : Option (Option Nat)) = some (some 20) at eq
  cases eq

#print axioms sameFields
#print axioms fields_insufficient
#print axioms settles
#print axioms firstFixed
#print axioms results

private def showNumber (value : Option Nat) : String :=
  (value.map toString).getD "undefined"

private def row (label : String) (wave : Nat) (s : State Nat) : String :=
  let read := number cost s.fields
  let target := if enabled cost s.fields then showNumber (read cost.target) else "inactive"
  let last := (s.last.map showNumber).getD "off"
  let write := ((request cost s).map showNumber).getD "-"
  let fixed := if watch cost s.fields = s.last then "yes" else "no"
  "| " ++ String.intercalate " | " [label, toString wave, showNumber (read cost.active.source),
    showNumber (read cost.derived.source), target, last, write, fixed] ++ " |"

-- fixed_iff and settles justify the stopping test and the single successor.
def rows (label : String) (s : State Nat) : List String :=
  row label 0 s :: if watch cost s.fields = s.last then [] else [row "" 1 (step cost s)]

def header :=
  ["| input | wave | on | q | cost | last q | write cost | fixed |",
   "| --- | --- | --- | --- | --- | --- | --- | --- |"]

def table : String := String.intercalate "\n" (
  header ++
  rows "initial {on: 1, q: 2}" load ++
  rows "merge {cost: undefined}" cleared ++
  rows "merge {on: 0}" hidden ++
  rows "merge {on: 1}" shown ++
  rows "merge {q: 3}" changed)

#eval IO.println table

end Checks.Scenes.Cost
