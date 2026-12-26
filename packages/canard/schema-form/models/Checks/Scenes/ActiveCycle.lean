import Lean.Data.Json
import Checks.Recurrence.Fragments.Derived.Basic
import Checks.Schema.Field

namespace Checks.Scenes.ActiveCycle

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Derived

private def rule := Checks.Schema.Field.numeric
private def isOne (v : Option Nat) := decide (v = some 1)
def gateA : Unary Nat Bool := ⟨"b", isOne⟩
def gateB (negated : Bool) : Unary Nat Bool :=
  ⟨"a", fun v => if negated then !(isOne v) else isOne v⟩

private def schema (negated : Bool) : Lean.Json :=
  let field := fun (gate : Unary Nat Bool) (op : String) => Lean.Json.mkObj
    [("type", .str "number"), ("controls", Lean.Json.mkObj
      [("active", .str ("../" ++ gate.source ++ op ++ "1"))])]
  Lean.Json.mkObj [("type", .str "object"), ("properties", Lean.Json.mkObj [
    ("a", field gateA " === "),
    ("b", field (gateB negated) (if negated then " !== " else " === "))])]

#guard (Lean.Json.parse (include_str "ActiveCycle.json")).toOption == some (schema false)
#guard (Lean.Json.parse (include_str "ActiveCycleNot.json")).toOption == some (schema true)

-- A candidate supplies the two flags to the existing field reader.
-- Neither a starting assignment nor an iteration order is chosen here.
private def graph (a b : Bool) : Schema Nat where
  rule := rule
  active k := if k = "a" then a else if k = "b" then b else true
  formulas := Object.empty

def conditions (negated : Bool) (f : Fields Nat) (a b : Bool) :=
  let read := (graph a b).read f
  let other := gateB negated
  (gateA.eval (read gateA.source), other.eval (read other.source))

def one (f : Fields Nat) (key : String) :=
  isOne (numericReading rule (f.read key))

private theorem visibleOne (raw : Option (Value Nat)) (active : Bool) :
    isOne (observedNumber rule active raw) = (active && isOne (numericReading rule raw)) := by
  cases active <;> rfl

-- Classify every stored object, including missing and unreadable originals.
theorem solutions (f : Fields Nat) (a b : Bool) :
    ((a, b) = conditions false f a b ↔
      (a = false ∧ b = false) ∨
      (one f "a" = true ∧ one f "b" = true ∧ a = true ∧ b = true)) ∧
    ((a, b) = conditions true f a b ↔
      ¬ (one f "a" = true ∧ one f "b" = true) ∧ a = one f "b" ∧ b = true) := by
  have readA : isOne ((graph a b).read f "a") = (a && one f "a") :=
    visibleOne (f.read "a") a
  have readB : isOne ((graph a b).read f "b") = (b && one f "b") :=
    visibleOne (f.read "b") b
  simp only [conditions, gateA, gateB, Bool.false_eq_true, ↓reduceIte, readA, readB]
  cases one f "a" <;> cases one f "b" <;> cases a <;> cases b <;> decide

def load (n : Nat) : Fields Nat :=
  (initial ((Object.empty.write "a" (some (.number n))).write "b" (some (.number 1)))).fields

theorem ambiguous (a b : Bool) :
    (a, b) = conditions false (load 1) a b ↔ a = b := by
  cases a <;> cases b <;> decide

theorem distinctReadings :
    let read := fun a b => (graph a b).read (load 1)
    (read false false "a", read false false "b") = (none, none) ∧
    (read true true "a", read true true "b") = (some 1, some 1) :=
  ⟨rfl, rfl⟩

theorem impossible (a b : Bool) :
    (a, b) ≠ conditions true (load 1) a b := by
  cases a <;> cases b <;> decide

theorem unique (negated a b : Bool) :
    (a, b) = conditions negated (load 0) a b ↔ a = negated ∧ b = negated := by
  cases negated <;> cases a <;> cases b <;> decide

#print axioms solutions
#print axioms ambiguous
#print axioms distinctReadings
#print axioms impossible
#print axioms unique

private def flags (p : Bool × Bool) :=
  let bit := fun x : Bool => if x then "1" else "0"
  bit p.1 ++ bit p.2

private def row (n : Nat) (p : Bool × Bool) :=
  let f := load n
  let read := fun k => (((graph p.1 p.2).read f k).map toString).getD "undefined"
  let cols := fun negated =>
    let q := conditions negated f p.1 p.2
    [flags q, if p = q then "yes" else "no"]
  "| " ++ String.intercalate " | " (["{a: " ++ toString n ++ ", b: 1}", flags p,
    read "a", read "b"] ++ cols false ++ cols true) ++ " |"

-- Each row tests a candidate independently, never a successor wave.
#eval IO.println (String.intercalate "\n" (
  ["| initial | candidate | a | b | === | agrees | !== | agrees |",
   "| --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  [1, 0].flatMap fun n => [(false, false), (false, true), (true, false), (true, true)].map (row n)))

end Checks.Scenes.ActiveCycle
