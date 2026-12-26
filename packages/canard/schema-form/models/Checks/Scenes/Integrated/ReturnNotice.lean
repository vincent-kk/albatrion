import Checks.Recurrence.Integrated.Effects
import Checks.Recurrence.SourceTwice

open Wave.StepWave

namespace Checks.Scenes.ReturnNotice

open Wave.Algebra Wave.Schema.Controls Checks.Recurrence Wave.StepWave.Integrated

def spec : Spec Nat Unit Unit Empty where
  keys := ["source", "twice"]
  initialRule _ := Checks.Schema.Field.numeric
  resolve _ := ()
  rule _ _ := Checks.Schema.Field.numeric
  live _ _ := true
  fallback _ _ := none
  formula _ k := if k == "twice" then some () else none
  expr _ _ := SourceTwice.twice.asFormula
  handler _ _ := none
  body _ i := nomatch i

def input : Fields Nat :=
  (Object.empty.write "source" (some (.number 1))).write "twice" (some (.number 4))

def first := initial spec input
def before := wave spec first
def overwrite : Fields Nat := Object.empty.write "source" (some (.number 2))
def change := edit spec before overwrite
def after := wave spec change

def missing := Effects.validate (fun _ => spec) id ["twice"] (fun _ xs => xs.head?.join.isNone)

theorem fixed :
    wave spec first ≠ first ∧ wave spec before = before ∧
    wave spec change ≠ change ∧ wave spec after = after := by
  have init := initial_valid spec input
  have prior := next_valid spec first
  have changed := edit_valid spec before overwrite prior
  have final := next_valid spec change
  refine ⟨fun e => ?_, (test _ _ prior).mp rfl, fun e => ?_, (test _ _ final).mp rfl⟩
  · have eq : stable spec first = true := (test _ _ init).mpr e
    contradiction
  · have eq : stable spec change = true := (test _ _ changed).mpr e
    contradiction

theorem returns :
    let get := Effects.publicRead (fun _ => spec)
    Effects.delta get before change "twice" ∧ Effects.delta get change after "twice" ∧
    ¬Effects.delta get before after "twice" ∧
    missing before = false ∧ missing change = true ∧ missing after = false := by
  intro get
  have a : get before "twice" = some (.number 4) := rfl
  have b : get change "twice" = none := rfl
  have c : get after "twice" = some (.number 4) := rfl
  change _ ∧ _ ∧ _ ∧ (get before "twice").isNone = false ∧
    (get change "twice").isNone = true ∧ (get after "twice").isNone = false
  simp only [Effects.delta, a, b, c]
  simp

#print axioms fixed
#print axioms returns

def table (start editState : State Nat Unit Unit Empty) := Id.run do
  let num := fun x : Option Nat => (x.map toString).getD "undefined"
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let headings := ["input", "wave", "source", "twice", "write twice", "missing", "fixed"]
  let mut out := [row headings, row (headings.map fun _ => "---")]
  for (label, s) in [("initial", start), ("overwrite", editState)] do
    for i in [0:2] do
      let t := run spec s i
      let write := ((ask spec t "twice").map toString).getD "-"
      out := out ++ [row [label, toString i, num (number spec t "source"),
        num (number spec t "twice"), write, toString (missing t), toString (stable spec t)]]
  return String.intercalate "\n" out

#eval IO.println (table first change)

end Checks.Scenes.ReturnNotice
