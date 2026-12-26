import Checks.Scenes.DerivedJoin
import Checks.Recurrence.Fragments.Inject.Laws

namespace Checks.Scenes.ConditionalInject

open Wave.Algebra Wave.Recurrence Wave.Recurrence.Inject
open Checks.Recurrence.SourceTwice (twice targets values aligned notFixed)
open Checks.Scenes.DerivedJoin (total)

private def trigger : Nat := 7
private def destination := "result"

private def emit (value : Option Nat) : Object String (Option (Value Nat)) :=
  if value = some trigger then Object.empty.write destination (some (value.map Value.number))
  else Object.empty

def graph : Schema Nat where
  derived := DerivedJoin.graph
  handler := ⟨"total", fun value _ => emit value⟩

-- Render the schema fragment from its references, threshold and target.
-- The function's meaning is formalized by emit, not by a JavaScript runtime.
private def schema : String := String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    source: { type: 'number' },",
  "    twice: { type: 'number', controls: { derived: '../" ++ twice.source ++ " * 2' } },",
  "    " ++ graph.handler.source ++ ": {",
  "      type: 'number',",
  "      controls: {",
  "        derived: '" ++ String.intercalate " + " (total.sources.map ("../" ++ ·)) ++ "',",
  "        inject: value => value === " ++ toString trigger ++
    " ? { '../" ++ destination ++ "': value } : undefined",
  "      }",
  "    },",
  "    " ++ destination ++ ": { type: 'number' }",
  "  }",
  "}", ""]

#guard (include_str "ConditionalInject.js") == schema

-- The first call observes a missing total and returns an empty batch.
def load : State Nat := ⟨DerivedJoin.load, none⟩
def base : State Nat := ⟨DerivedJoin.base, some (some 6)⟩
def single : State Nat := ⟨DerivedJoin.single, base.previous⟩
def together : State Nat := ⟨DerivedJoin.together, base.previous⟩

theorem entry (p : Option (Option Nat)) :
    step graph ⟨DerivedJoin.load, p⟩ =
      ⟨Derived.step DerivedJoin.graph DerivedJoin.load, some none⟩ := by
  apply no_writes
  unfold writes
  split <;> rfl

theorem emptyCall : fires graph load = true ∧ reading graph load = none ∧
    writes graph load = Object.empty ∧ fires graph (step graph load) = false :=
  ⟨rfl, rfl, rfl, rfl⟩

private theorem initTwo : run graph load 2 = ⟨DerivedJoin.base, some none⟩ := by
  change step graph (step graph ⟨DerivedJoin.load, none⟩) = _
  rw [entry]
  exact no_writes graph _ rfl

theorem initialSettlement : run graph load 3 = base ∧ step graph base = base := by
  have fixed : Derived.step graph.derived DerivedJoin.base = DerivedJoin.base :=
    DerivedJoin.settles DerivedJoin.load
  constructor
  · rw [run, initTwo, no_writes graph _ rfl]
    change State.mk (Derived.step graph.derived DerivedJoin.base) (some (some 6)) = base
    rw [fixed]
    rfl
  · exact (fixed_iff _ _).mpr ⟨fixed, rfl⟩

private def a1 : State Nat :=
  ⟨Derived.step DerivedJoin.graph DerivedJoin.single, some (some 6)⟩
private def a2 : State Nat :=
  ⟨Derived.setValue (Derived.run DerivedJoin.graph DerivedJoin.single 2) "result" (.number 7),
    some (some 7)⟩
private def b1 : State Nat :=
  ⟨Derived.step DerivedJoin.graph DerivedJoin.together, some (some 6)⟩

private theorem aFirst : step graph single = a1 := no_writes graph _ rfl
private theorem bFirst : step graph together = b1 := no_writes graph _ rfl

private theorem aSecond : step graph a1 = a2 := by
  have batch : writes graph a1 = Object.empty.write "result" (some (some (.number 7))) := rfl
  simp only [step, batch, Object.overlay_single]
  rfl

theorem simultaneous :
    reading graph a1 = some 7 ∧ fires graph a1 = true ∧
    Derived.request graph.derived a1.core "total" = some (some (.number 9)) ∧
    (writes graph a1).read "result" = some (some (.number 7)) ∧
    reading graph a2 = some 9 ∧ a2.core.fields.read "result" = some (.number 7) :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

private theorem fixedA : Derived.step graph.derived a2.core = a2.core := by
  apply Derived.edit_unwatched DerivedJoin.graph _ (DerivedJoin.settles DerivedJoin.single)
  intro k expr h
  rcases targets total k expr h with ⟨rfl, rfl⟩ | ⟨rfl, rfl⟩ <;> decide

private theorem fixedB : Derived.step graph.derived b1.core = b1.core :=
  DerivedJoin.needsOne.2

theorem silentNine : ∀ s ∈ [a2, b1],
    reading graph s = some 9 ∧ fires graph s = true ∧
    writes graph s = Object.empty ∧ (step graph s).core = s.core := by
  intro s mem
  simp only [List.mem_cons, List.not_mem_nil, or_false] at mem
  rcases mem with rfl | rfl
  · refine ⟨rfl, rfl, rfl, ?_⟩
    rw [no_writes graph a2 rfl]
    exact fixedA
  · refine ⟨rfl, rfl, rfl, ?_⟩
    rw [no_writes graph b1 rfl]
    exact fixedB

theorem outcomes :
    let a := run graph single 3
    let b := run graph together 2
    values total a.core = (some 3, some 6, some 9) ∧
    values total b.core = (some 3, some 6, some 9) ∧
    a.core.fields.read "result" = some (.number 7) ∧ b.core.fields.read "result" = none := by
  dsimp only
  simp only [run, aFirst, aSecond, bFirst]
  rw [(silentNine a2 (by simp)).2.2.2, (silentNine b1 (by simp)).2.2.2]
  exact ⟨rfl, rfl, rfl, rfl⟩

private theorem pending (s : State Nat) (h : fires graph s = true) : step graph s ≠ s := by
  intro fixed
  simp [fires, ((fixed_iff _ _).mp fixed).2] at h

private theorem pendingDerived (s : State Nat)
    (h : Derived.step graph.derived s.core ≠ s.core) : step graph s ≠ s :=
  fun fixed => h ((fixed_iff _ _).mp fixed).1

theorem firstThree : ∀ s ∈ [load, single],
    step graph s ≠ s ∧ step graph (step graph s) ≠ step graph s ∧
    step graph (run graph s 2) ≠ run graph s 2 ∧
    step graph (run graph s 3) = run graph s 3 := by
  intro s mem
  simp only [List.mem_cons, List.not_mem_nil, or_false] at mem
  rcases mem with rfl | rfl
  · obtain ⟨h0, h1⟩ := DerivedJoin.needsTwo DerivedJoin.load (by simp)
    refine ⟨pendingDerived _ h0, ?_, ?_, ?_⟩
    · rw [load, entry]
      exact pendingDerived _ h1
    · rw [initTwo]
      exact pending _ rfl
    · rw [initialSettlement.1]
      exact initialSettlement.2
  · obtain ⟨h0, h1⟩ := DerivedJoin.needsTwo DerivedJoin.single (by simp)
    refine ⟨pendingDerived _ h0, ?_, ?_, ?_⟩
    · rw [aFirst]
      exact pendingDerived _ h1
    · simp only [run, aFirst, aSecond]
      exact pending _ rfl
    · simp only [run, aFirst, aSecond]
      exact settle_empty graph a2 fixedA rfl

theorem firstTwo :
    step graph together ≠ together ∧ step graph (step graph together) ≠ step graph together ∧
    step graph (run graph together 2) = run graph together 2 := by
  refine ⟨pendingDerived _ DerivedJoin.needsOne.1, ?_, ?_⟩
  · rw [bFirst]
    exact pending _ rfl
  · simp only [run, bFirst]
    exact settle_empty graph b1 fixedB rfl

#print axioms entry
#print axioms emptyCall
#print axioms initialSettlement
#print axioms simultaneous
#print axioms silentNine
#print axioms outcomes
#print axioms firstThree
#print axioms firstTwo

private def number (n : Option Nat) := (n.map toString).getD "undefined"

private def showWrite : Option (Option (Value Nat)) → String
  | none => "-"
  | some none => "undefined"
  | some (some (.number n)) => toString n
  | some (some _) => "non-numeric"

private def row (label : String) (start : State Nat) (n : Nat) : String :=
  let s := run graph start n
  let cell := fun key => number (Checks.Recurrence.SourceTwice.read total s.core key)
  let request := Derived.request graph.derived s.core
  let call := if fires graph s then number (reading graph s) else "-"
  let fixed := if aligned total s.core && !fires graph s then "yes" else "no"
  "| " ++ String.intercalate " | " [if n == 0 then label else "", toString n,
    cell "source", cell "twice", cell "total", cell "result", (s.previous.map number).getD "-",
    showWrite (request "twice"), showWrite (request "total"), call,
    showWrite ((writes graph s).read destination), fixed] ++ " |"

def table : String := String.intercalate "\n" (
  ["| input | wave | source | twice | total | result | last total | write twice | write total | inject | write result | fixed |",
   "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  (List.range 4).map (row "initial {source: 2}" load) ++
  (List.range 4).map (row "A. source.setValue(3)" single) ++
  (List.range 3).map (row "B. merge {source: 3, twice: 6}" together))

#eval IO.println table

end Checks.Scenes.ConditionalInject
