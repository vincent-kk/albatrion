import Checks.Recurrence.Fragments.Inject.Laws
import Checks.Schema.Field

namespace Checks.Scenes.InjectEntry

open Wave.Algebra Wave.Recurrence Wave.Recurrence.Inject

private def fallback : Nat := 10
private def result := "result"

def graph : Schema Nat where
  derived := { rule := Checks.Schema.Field.numeric, formulas := Object.empty }
  handler := ⟨"source", fun value _ =>
    Object.empty.write result (some (some (.number (value.getD fallback))))⟩

private def schema := String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    " ++ graph.handler.source ++ ": {",
  "      type: 'number',",
  "      controls: {",
  "        inject: value => ({",
  "          '../" ++ result ++ "': value ?? " ++ toString fallback,
  "        })",
  "      }",
  "    },",
  "    " ++ result ++ ": { type: 'number' }",
  "  }",
  "}", ""]

#guard (include_str "InjectEntry.js") == schema

-- Only result can be written. This leaves the source unchanged.
theorem oneWave (s : State Nat) : step graph (step graph s) = step graph s := by
  apply (settled_after_step_iff _ _).mpr
  constructor
  · have skip : (writes graph s).read "source" = none := by
      unfold writes
      split <;> rfl
    have keep : (step graph s).core.fields.read "source" = s.core.fields.read "source" := by
      simp only [step, Object.read_overlay, skip, Option.getD_none, Derived.read_step]
      rfl
    unfold reading rootValue Derived.Schema.read
    rw [show graph.handler.source = "source" from rfl, keep]
  · intro k expr h
    simp [graph] at h

def load : State Nat := initial Object.empty

private def edit (s : State Nat) (k : String) (value : Input Nat) : State Nat :=
  {s with core := Derived.setValue s.core k value}

def cleared := edit (step graph load) result .undefined
def zero := edit cleared "source" (.number 0)
def missing := edit (step graph zero) "source" .undefined
def repeated := edit (step graph missing) "source" .undefined

theorem firstMissing :
    reading graph load = none ∧ fires graph load = true ∧
    (step graph load).core.fields.read result = some (.number 10) ∧
    (step graph load).previous = some none ∧ fires graph (step graph load) = false :=
  ⟨rfl, (first_observation graph load rfl).1, rfl, rfl, rfl⟩

-- Clearing the target restores the exact original object. Forgetting the
-- distinction between unseen and observed absence loses the next request.
theorem sameObject :
    load.core.fields = cleared.core.fields ∧ load.core.last = cleared.core.last ∧
    load.previous = none ∧ cleared.previous = some none ∧
    (writes graph load).read result = some (some (.number 10)) ∧
    (writes graph cleared).read result = none := by
  refine ⟨?_, ?_, rfl, rfl, rfl, rfl⟩
  · apply Object.ext
    intro k
    change load.core.fields.read k =
      ((step graph load).core.fields.write result none).read k
    rw [Object.read_write_at]
    by_cases h : k = result
    · subst k
      rfl
    · have skip : (writes graph load).read k = none := by
        rw [(first_observation graph load rfl).2]
        exact Object.read_write_of_ne _ _ _ h
      rw [ite_eq_right h]
      simp only [step, Object.read_overlay, skip, Option.getD_none, Derived.read_step]
      rfl
  · apply Object.ext
    intro k
    rfl

theorem zeroAndBack :
    reading graph zero = some 0 ∧ (step graph zero).core.fields.read result = some (.number 0) ∧
    reading graph missing = none ∧
    (step graph missing).core.fields.read result = some (.number 10) ∧
    (writes graph repeated).read result = none ∧
    repeated.core.fields.read result = some (.number 10) :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

private theorem fixed (s : State Nat) (last : s.core.last = Object.empty)
    (same : s.previous = some (reading graph s)) : step graph s = s := by
  apply (fixed_iff _ _).mpr
  refine ⟨(Derived.fixed_iff _ _).mpr ?_, same⟩
  rw [last]
  apply Object.ext
  intro k
  rfl

theorem immediate : step graph cleared = cleared ∧ step graph repeated = repeated := by
  have empty (s : State Nat) : (step graph s).core.last = Object.empty := by
    apply Object.ext
    intro k
    rfl
  exact ⟨fixed cleared (empty load) (Eq.trans (b := some none) rfl rfl),
    fixed repeated (empty missing) (Eq.trans (b := some none) rfl rfl)⟩

private theorem pending (s : State Nat) (h : fires graph s = true) : step graph s ≠ s := by
  intro eq
  simp [fires, ((fixed_iff _ _).mp eq).2] at h

theorem needsOne : step graph load ≠ load ∧ step graph zero ≠ zero ∧ step graph missing ≠ missing :=
  ⟨pending _ rfl, pending _ rfl, pending _ rfl⟩

#print axioms oneWave
#print axioms firstMissing
#print axioms sameObject
#print axioms zeroAndBack
#print axioms immediate
#print axioms needsOne

private def number (x : Option Nat) := (x.map toString).getD "undefined"

private def row (label : String) (s : State Nat) (wave : Nat) : String :=
  let source := number (reading graph s)
  let previous := (s.previous.map number).getD "-"
  let call := if fires graph s then source else "-"
  let write := match (writes graph s).read result with
    | none => "-"
    | some none => "undefined"
    | some (some (.number n)) => toString n
    | some (some _) => "non-numeric"
  let settled := if fires graph s then "no" else "yes"
  "| " ++ String.intercalate " | " [label, toString wave, source,
    number (rootValue graph s result), previous, call, write, settled] ++ " |"

private def rows (label : String) (s : State Nat) : List String :=
  let first := row label s 0
  if fires graph s then [first, row "" (step graph s) 1] else [first]

def table := String.intercalate "\n" (
  ["| input | wave | source | result | last source | inject | write result | fixed |",
   "| --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  rows "initial {}" load ++
  rows "result.setValue(undefined)" cleared ++
  rows "source.setValue(0)" zero ++
  rows "source.setValue(undefined)" missing ++
  rows "source.setValue(undefined)" repeated)

#eval IO.println table

end Checks.Scenes.InjectEntry
