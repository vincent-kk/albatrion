import Lean.Data.Json
import Checks.Recurrence.Fragments.Derived.Laws
import Checks.Schema.Field

namespace Checks.Recurrence.SourceTwice

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Derived

private def factor : Nat := 2
def twice : Unary Nat (Option Nat) := ⟨"source", fun v => v.map (· * factor)⟩

variable (total : Formula Nat)

def form : Schema Nat where
  rule := Checks.Schema.Field.numeric
  formulas := (Object.empty.write "twice" (some twice.asFormula)).write "total" (some total)

-- Render the relative references and operators used in both scenes.
def schema (expression : String) : Lean.Json :=
  let numeric := ("type", Lean.Json.str "number")
  let field := fun expr => Lean.Json.mkObj
    [numeric, ("controls", Lean.Json.mkObj [("derived", .str expr)])]
  Lean.Json.mkObj [("type", .str "object"), ("properties", Lean.Json.mkObj [
    ("source", Lean.Json.mkObj [numeric]),
    ("twice", field ("../" ++ twice.source ++ " * " ++ toString factor)),
    ("total", field expression)])]

theorem targets (k : String) (expr : Formula Nat)
    (h : (form total).formulas.read k = some expr) :
    (k = "twice" ∧ expr = twice.asFormula) ∨ (k = "total" ∧ expr = total) := by
  by_cases ht : k = "total"
  · subst k
    exact .inr ⟨rfl, (Option.some.inj h).symm⟩
  by_cases hw : k = "twice"
  · subst k
    exact .inl ⟨rfl, (Option.some.inj h).symm⟩
  simp [form, Object.read_write_at, ht, hw] at h

private def rank (key : String) : Nat :=
  if key = "total" then 2 else if key = "twice" then 1 else 0

theorem settles (allowed : ∀ k ∈ total.sources, k = "source" ∨ k = "twice")
    (s : State Nat) : step (form total) (run (form total) s 2) = run (form total) s 2 := by
  apply settled_by_rank (form total) s (rank := rank) _ 1
  all_goals
    intro k expr h
    rcases targets total k expr h with ⟨rfl, rfl⟩ | ⟨rfl, rfl⟩ <;>
      simp [Unary.asFormula, twice, rank]
  intro k mem
  rcases allowed k mem with rfl | rfl <;> decide

def read (s : State Nat) (key : String) :=
  numericReading (form total).rule (s.fields.read key)

def values (s : State Nat) := (read total s "source", read total s "twice", read total s "total")

-- A mismatch at either target rules out settlement. The positive results
-- for the final rows are proved on whole states in each scene.
def aligned (s : State Nat) : Bool :=
  ["twice", "total"].all fun k => (watch (form total) s.fields).read k == s.last.read k

theorem notFixed (s : State Nat) (h : aligned total s = false) : step (form total) s ≠ s := by
  intro fixed
  simp [aligned, (fixed_iff (form total) s).mp fixed] at h

private def showNumber (value : Option Nat) := (value.map toString).getD "undefined"

private def row (s : State Nat) (label : String) (n : Nat) : String :=
  let cell := fun key => showNumber (read total s key)
  let write := fun key => match request (form total) s key with
    | none => "-"
    | some none => "undefined"
    | some (some (.number x)) => toString x
    | some (some _) => "non-numeric"
  let fixed := if aligned total s then "yes" else "no"
  "| " ++ String.intercalate " | " [label, toString n, cell "source", cell "twice",
    cell "total", write "twice", write "total", fixed] ++ " |"

def rows (label : String) (s : State Nat) : List String :=
  let first := row total s label 0
  if aligned total s then [first] else
    let t := step (form total) s
    let second := row total t "" 1
    if aligned total t then [first, second] else [first, second, row total (step (form total) t) "" 2]

def header :=
  ["| input | wave | source | twice | total | write twice | write total | fixed |",
   "| --- | --- | --- | --- | --- | --- | --- | --- |"]

end Checks.Recurrence.SourceTwice
