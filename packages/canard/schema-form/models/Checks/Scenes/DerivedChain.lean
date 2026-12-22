import Checks.Recurrence.SourceTwice

namespace Checks.Scenes.DerivedChain

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Derived

open Checks.Recurrence.SourceTwice

private def offset : Nat := 1
private def total : Unary Nat (Option Nat) := ⟨"twice", fun v => v.map (· + offset)⟩

def chain := form total.asFormula

#guard (Lean.Json.parse (include_str "DerivedChain.json")).toOption ==
  some (schema ("../" ++ total.source ++ " + " ++ toString offset))

theorem reverseOrder :
    chain.formulas = (Object.empty.write "total" (some total.asFormula)).write "twice"
      (some twice.asFormula) :=
  Object.write_comm _ _ _ _ (by decide)

theorem settles (s : State Nat) : step chain (run chain s 2) = run chain s 2 :=
  Checks.Recurrence.SourceTwice.settles total.asFormula (by simp [Unary.asFormula, total]) s

def load : State Nat := initial (Object.empty.write "source" (some (.number 2)))
def three := setValue (run chain load 2) "source" (.number 3)
def edit := setValue (run chain three 2) "total" (.number 99)
def four := setValue edit "source" (.number 4)

theorem manualFixed : step chain edit = edit := by
  apply edit_unwatched chain _ (settles three)
  intro k expr h
  rcases targets total.asFormula k expr h with ⟨rfl, rfl⟩ | ⟨rfl, rfl⟩ <;> decide

theorem outputs :
    values total.asFormula (run chain load 2) = (some 2, some 4, some 5) ∧
    values total.asFormula (run chain three 2) = (some 3, some 6, some 7) ∧
    values total.asFormula edit = (some 3, some 6, some 99) ∧
    values total.asFormula (run chain four 2) = (some 4, some 8, some 9) :=
  ⟨rfl, rfl, rfl, rfl⟩

theorem delayedOverwrite :
    request chain four "total" = none ∧
    values total.asFormula (step chain four) = (some 4, some 8, some 99) ∧
    request chain (step chain four) "total" = some (some (.number 9)) :=
  ⟨rfl, rfl, rfl⟩

theorem needsTwo :
    ∀ s ∈ [load, three, four], step chain s ≠ s ∧ step chain (step chain s) ≠ step chain s := by
  intro s h
  simp only [List.mem_cons, List.not_mem_nil, or_false] at h
  rcases h with rfl | rfl | rfl <;> exact ⟨notFixed total.asFormula _ rfl, notFixed total.asFormula _ rfl⟩

#print axioms reverseOrder
#print axioms settles
#print axioms manualFixed
#print axioms outputs
#print axioms delayedOverwrite
#print axioms needsTwo

def table : String := String.intercalate "\n" (
  header ++
  rows total.asFormula "initial {source: 2}" load ++
  rows total.asFormula "source.setValue(3)" three ++
  rows total.asFormula "total.setValue(99)" edit ++
  rows total.asFormula "source.setValue(4)" four)

#eval IO.println table

end Checks.Scenes.DerivedChain
