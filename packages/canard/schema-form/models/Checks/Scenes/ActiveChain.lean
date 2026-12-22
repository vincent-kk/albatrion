import Lean.Data.Json
import Checks.Recurrence.Fragments.Derived.Laws
import Checks.Schema.Field

namespace Checks.Scenes.ActiveChain

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Derived

private def rule := Checks.Schema.Field.numeric
private def gate (key : String) : Unary Nat Bool := ⟨key, fun v => decide (v = some 1)⟩
private def mirror : Unary Nat (Option Nat) := ⟨"price", id⟩

private def graph (mode price : Bool) : Schema Nat where
  rule := rule
  active k := if k = "mode" then mode else if k = "price" then price else true
  formulas := Object.empty.write "copy" (some mirror.asFormula)

private def schema : Lean.Json :=
  let numeric := ("type", Lean.Json.str "number")
  let field := fun (control source suffix : String) => Lean.Json.mkObj
    [numeric, ("controls", Lean.Json.mkObj [(control, .str ("../" ++ source ++ suffix))])]
  Lean.Json.mkObj [("type", .str "object"), ("properties", Lean.Json.mkObj [
    ("on", Lean.Json.mkObj [numeric]),
    ("mode", field "active" (gate "on").source " === 1"),
    ("price", field "active" (gate "mode").source " === 1"),
    ("copy", field "derived" mirror.source "")])]

#guard (Lean.Json.parse (include_str "ActiveChain.json")).toOption == some schema

-- Resolve this acyclic pair from one object. No write occurs between reads.
private def modeOn (f : Fields Nat) :=
  (gate "on").eval (numericReading rule (f.read "on"))

private def priceOn (f : Fields Nat) :=
  (gate "mode").eval (observedNumber rule (modeOn f) (f.read "mode"))

-- Test both equations against the readings of a proposed configuration.
-- Neither equation assumes that its source is visible.
theorem uniqueActivity (f : Fields Nat) (m p : Bool) :
    (m = (gate "on").eval ((graph m p).read f "on") ∧
     p = (gate "mode").eval ((graph m p).read f "mode")) ↔
    (m = modeOn f ∧ p = priceOn f) := by
  change (m = modeOn f ∧ p = (gate "mode").eval (observedNumber rule m (f.read "mode"))) ↔ _
  constructor <;> rintro ⟨rfl, h⟩ <;> exact ⟨rfl, h⟩

private def current (f : Fields Nat) := graph (modeOn f) (priceOn f)
def advance (s : State Nat) := step (current s.fields) s

private theorem keep (s : State Nat) (k : String) (other : k ≠ "copy") :
    (advance s).fields.read k = s.fields.read k := by
  rw [advance, read_step]
  simp [request, current, graph, Object.read_write_at, other]

-- Only copy is written. It feeds neither gate nor the subscription.
theorem settles (s : State Nat) : advance (advance s) = advance s := by
  have stable : current (advance s).fields = current s.fields := by
    simp only [current, priceOn, modeOn, keep s "on" (by decide), keep s "mode" (by decide)]
  change step (current (advance s).fields) (advance s) = advance s
  rw [stable, fixed_iff]
  apply Object.ext
  intro k
  apply same_subscription
  intro expr atKey key mem
  by_cases h : k = "copy"
  · subst k
    simp [current, graph] at atKey
    subst expr
    simp [Unary.asFormula, mirror] at mem
    exact keep s key (by rw [mem]; decide)
  · simp [current, graph, Object.read_write_at, h] at atKey

def load (n : Nat) : State Nat := initial
  (((Object.empty.write "on" (some (.number 1))).write "mode" (some (.number 1))).write
    "price" (some (.number n)))
def close (n : Nat) := setValue (advance (load n)) "on" (.number 0)
def reopen (n : Nat) := setValue (advance (close n)) "on" (.number 1)

theorem hidden (n : Nat) :
    let s := close n
    s.fields.read "mode" = some (.number 1) ∧ s.fields.read "price" = some (.number n) ∧
    (current s.fields).read s.fields "mode" = none ∧
    (current s.fields).read s.fields "price" = none ∧
    request (current s.fields) s "copy" = some none ∧
    (advance s).fields.read "copy" = none :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

theorem restored (n : Nat) :
    let s := reopen n
    (current s.fields).read s.fields "mode" = some 1 ∧
    (current s.fields).read s.fields "price" = some n ∧
    request (current s.fields) s "copy" = some (some (.number n)) ∧
    (advance s).fields.read "copy" = some (.number n) :=
  ⟨rfl, rfl, rfl, rfl⟩

theorem firstFixed (n : Nat) :
    advance (load n) ≠ load n ∧ advance (close n) ≠ close n ∧ advance (reopen n) ≠ reopen n := by
  refine ⟨?_, ?_, ?_⟩ <;> intro h <;>
    have eq := congrArg (fun s : State Nat => s.last.read "copy") h
  · change some [some n] = (none : Option (List (Option Nat))) at eq
    cases eq
  · change some [none] = some [some n] at eq
    cases eq
  · change some [some n] = some [none] at eq
    cases eq

-- Using the stored mode would leave price active despite its false gate.
theorem stalePrice (n : Nat) :
    let s := close n
    (gate "mode").eval (numericReading rule (s.fields.read "mode")) = true ∧
    (gate "mode").eval ((graph false true).read s.fields "mode") = false ∧
    (graph false true).read s.fields "price" = some n ∧
    request (graph false true) s "copy" = none :=
  ⟨rfl, rfl, rfl, skip_unchanged _ _ _ rfl⟩

theorem roundTrip (n : Nat) : advance (reopen n) = advance (load n) := by
  have fields : (advance (reopen n)).fields = (advance (load n)).fields := by
    apply Object.ext
    intro k
    by_cases hc : k = "copy"
    · subst k
      exact (restored n).2.2.2
    rw [keep _ k hc, keep _ k hc]
    by_cases ho : k = "on"
    · subst k
      rfl
    simp only [reopen, close, setValue, Object.read_write_of_ne _ _ _ ho, keep _ k hc]
  have left := settles (reopen n)
  change step (current (advance (reopen n)).fields) (advance (reopen n)) = _ at left
  rw [fields] at left
  exact fixed_ext _ _ _ left (settles (load n)) fields

#print axioms uniqueActivity
#print axioms settles
#print axioms hidden
#print axioms restored
#print axioms firstFixed
#print axioms stalePrice
#print axioms roundTrip

private def num (v : Option Nat) := (v.map toString).getD "undefined"

private def row (label : String) (wave : Nat) (s : State Nat) :=
  let g := current s.fields
  let cell := fun k => num (g.read s.fields k)
  let stored := fun k => num (numericReading rule (s.fields.read k))
  let prior := ((s.last.read "copy").map fun xs => num xs.head?.join).getD "off"
  let write := ((request g s "copy").map fun v => num (numericReading rule v)).getD "-"
  "| " ++ String.intercalate " | " [label, toString wave, cell "on", stored "mode",
    cell "mode", stored "price", cell "price", cell "copy", prior, write] ++ " |"

-- firstFixed and settles justify the two rows for each input.
private def rows (label : String) (s : State Nat) :=
  [row label 0 s, row "" 1 (advance s)]

#eval IO.println (String.intercalate "\n" (
  ["| input | wave | on | stored mode | mode | stored price | price | copy | last price | write copy |",
   "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  rows "initial {on: 1, mode: 1, price: 7}" (load 7) ++
  rows "on.setValue(0)" (close 7) ++ rows "on.setValue(1)" (reopen 7)))

end Checks.Scenes.ActiveChain
