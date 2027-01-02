import Checks.Recurrence.Fragments.Inject.Ordered.Laws
import Checks.Scenes.InjectReturn

namespace Checks.Scenes.OrderedInject

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Wave.Recurrence.Inject.Ordered

private def target := "result"
private def send (key : String) : Inject.Handler Nat :=
  ⟨key, fun v _ => Object.empty.write target (some (v.map Value.number))⟩

private def graph : Schema Nat :=
  ⟨{ rule := Checks.Schema.Field.numeric, formulas := Object.empty }, [send "a", send "b"]⟩

private def render (h : Inject.Handler Nat) := String.intercalate "\n" [
  "    " ++ h.source ++ ": {",
  "      type: 'number',",
  "      controls: { inject: value => ({ '../" ++ target ++ "': value }) }",
  "    },"]

#guard (include_str "OrderedInject.js") == String.intercalate "\n" (
  ["const schema = {", "  type: 'object',", "  properties: {"] ++
  graph.handlers.map render ++
  ["    " ++ target ++ ": { type: 'number' }", "  }", "}", ""])

private def pair (a : Nat) (b : Input Nat) :=
  (Object.empty.write "a" (some (.number a))).write "b" (some b)

private def load := initial (pair 0 (.number 0))
private def ready := step graph load

private def both : State Nat :=
  {ready with core := Derived.mergeObject ready.core (pair 1 (.number 2))}
private def single : State Nat :=
  let s := step graph both
  {s with core := Derived.setValue s.core "a" (.number 3)}
private def clear : State Nat :=
  let s := step graph single
  {s with core := Derived.mergeObject s.core (pair 4 .undefined)}

private def result (s : State Nat) := s.core.fields.read target

theorem outcomes :
    result ready = some (.number 0) ∧
    result (step graph both) = some (.number 2) ∧
    result (step graph single) = some (.number 3) ∧
    result (step graph clear) = none ∧
    (step graph clear).previous = [some 4, none] :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

-- The empty history starts both runs, so each order records its own observations.
theorem reversed :
    let g := {graph with handlers := graph.handlers.reverse}
    let base := step g load
    let input := {base with core := Derived.mergeObject base.core (pair 1 (.number 2))}
    result (step g input) = some (.number 1) := rfl

private theorem first (s : State Nat)
    (changed : s.previous ≠ observations graph s)
    (stable : observations graph (step graph s) = observations graph s) :
    step graph s ≠ s ∧ step graph (step graph s) = step graph s := by
  refine ⟨fun eq => changed (((fixed_iff graph s).mp eq).2),
    (fixed_iff graph _).mpr ⟨(Derived.fixed_iff _ _).mpr ?_, stable.symm⟩⟩
  apply Object.ext
  intro k
  change (Derived.watch graph.derived _).read k = (Derived.watch graph.derived _).read k
  simp [Derived.read_watch, graph]

theorem firstFixed :
    (step graph load ≠ load ∧ step graph ready = ready) ∧
    (step graph both ≠ both ∧ step graph (step graph both) = step graph both) ∧
    (step graph single ≠ single ∧ step graph (step graph single) = step graph single) ∧
    (step graph clear ≠ clear ∧ step graph (step graph clear) = step graph clear) :=
  ⟨first load (by decide) (Eq.trans (b := [some 0, some 0]) rfl rfl),
   first both (by decide) (Eq.trans (b := [some 1, some 2]) rfl rfl),
   first single (by decide) (Eq.trans (b := [some 3, some 2]) rfl rfl),
   first clear (by decide) (Eq.trans (b := [some 4, none]) rfl rfl)⟩

#print axioms outcomes
#print axioms reversed
#print axioms firstFixed

private def number (v : Option (Value Nat)) :=
  ((numericReading graph.derived.rule v).map toString).getD "undefined"

private def row (label : String) (wave : Nat) (s : State Nat) :=
  let cell := fun key => number (s.core.fields.read key)
  let writes := (batches graph s).map fun b => ((b.read target).map number).getD "-"
  let fixed := if s.previous == observations graph s then "yes" else "no"
  "| " ++ String.intercalate " | " ([label, toString wave, cell "a", cell "b",
    cell target] ++ writes ++ [fixed]) ++ " |"

private def rows (label : String) (s : State Nat) :=
  [row label 0 s, row "" 1 (step graph s)]

#eval IO.println (String.intercalate "\n" (
  ["| input | wave | a | b | result | a inject | b inject | fixed |",
   "| --- | --- | --- | --- | --- | --- | --- | --- |"] ++
  rows "initial {a: 0, b: 0}" load ++ rows "merge {a: 1, b: 2}" both ++
  rows "a.setValue(3)" single ++ rows "merge {a: 4, b: undefined}" clear))

-- Combine the existing gated source with b, which stays active.
-- The previous list [1] belongs to b. Only source has a first observation.
open InjectReturn (control) in
theorem earlierEntry (n : Nat) :
    let input := ((Object.empty.write "on" (some (.number 0))).write
      "source" (some (.number n))).write "b" (some (.number 1))
    let x := initial input
    let old : Schema Nat := ⟨(Inject.Active.graph control x.core.fields).derived, [send "b"]⟩
    let settled := step old x
    let edit := {settled with core := Derived.setValue settled.core "on" (.number 1)}
    let source := Inject.Active.graph control edit.core.fields
    let both : Schema Nat := ⟨source.derived, [control.handler, send "b"]⟩
    let a := Inject.Active.step control ⟨x.core, none⟩
    let fresh : Inject.State Nat := ⟨edit.core, a.previous⟩
    let steady : Inject.State Nat := ⟨edit.core, settled.previous.head?⟩
    let bySource := Inject.Active.step control fresh
    let byPosition := step both edit
    Inject.Active.enabled control x.core.fields = false ∧ a.previous = none ∧
    settled.previous = [some 1] ∧ step old settled = settled ∧
    Inject.Active.fires control fresh = true ∧
    Inject.fires ⟨source.derived, send "b"⟩ steady = false ∧
    Inject.writes ⟨source.derived, send "b"⟩ steady = Object.empty ∧
    bySource.core.fields.read target = some (.number n) ∧
    Inject.fires source ⟨edit.core, edit.previous.head?⟩ = decide (n ≠ 1) ∧
    (batches both edit)[1]?.bind (·.read target) = some (some (.number 1)) ∧
    result byPosition = some (.number 1) ∧
    result (step {both with handlers := both.handlers.reverse} edit) = some (.number n) ∧
    (result byPosition = bySource.core.fields.read target ↔ n = 1) ∧
    step both byPosition = byPosition ∧
    step both ⟨bySource.core, observations both edit⟩ = ⟨bySource.core, observations both edit⟩ := by
  intro input x old settled edit source both a fresh steady bySource byPosition
  refine ⟨rfl, rfl, rfl, ?_, rfl, rfl, rfl, rfl, ?_, rfl, rfl, rfl, ?_, ?_, ?_⟩
  · apply (fixed_iff _ _).mpr
    refine ⟨(Derived.fixed_iff _ _).mpr ?_, rfl⟩
    apply Object.ext
    intro k
    exact Eq.trans (b := none) rfl rfl
  · change decide (some (some 1) ≠ some (some n)) = decide (n ≠ 1)
    simp [ne_comm]
  · change some (Value.number 1) = some (.number n) ↔ n = 1
    simp [eq_comm]
  all_goals
    apply (fixed_iff _ _).mpr
    refine ⟨(Derived.fixed_iff _ _).mpr ?_, Eq.trans (b := [some n, some 1]) rfl ?_⟩
    · apply Object.ext
      intro k
      exact Eq.trans (b := none) rfl rfl
    · dsimp only [byPosition, bySource, both, fresh, a, source, edit, settled, old, x, input]
      match n with
      | 0 | 1 | _ + 2 => rfl

#print axioms earlierEntry

open InjectReturn (control) in
#eval IO.println (
  let header := ["source", "input", "wave", "source own", "b own", "result own",
    "source by slot", "b by slot", "result by slot"]
  let showBatch := fun (b : Batch Nat) => ((b.read target).map number).getD "-"
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let rowsFor := fun (n : Nat) =>
    let input := ((Object.empty.write "on" (some (.number 0))).write
      "source" (some (.number n))).write "b" (some (.number 1))
    let x := initial input
    let old : Schema Nat := ⟨(Inject.Active.graph control x.core.fields).derived, [send "b"]⟩
    let settled := step old x
    let edit := {settled with core := Derived.setValue settled.core "on" (.number 1)}
    let a := Inject.Active.step control ⟨x.core, none⟩
    let fresh : Inject.State Nat := ⟨edit.core, a.previous⟩
    let steady : Inject.State Nat := ⟨edit.core, settled.previous.head?⟩
    let source := Inject.Active.graph control edit.core.fields
    let both : Schema Nat := ⟨source.derived, [control.handler, send "b"]⟩
    let own := [Inject.Active.writes control fresh, Inject.writes ⟨source.derived, send "b"⟩ steady]
    let done : State Nat := ⟨(Inject.Active.step control fresh).core, observations both edit⟩
    let shifted := step both edit
    let off := fun z => ["off"] ++ (batches old z).map showBatch ++ [number (result z)]
    let showState := fun z => (batches both z).map showBatch ++ [number (result z)]
    [line ([toString n, "initial", "0"] ++ off x ++ off x),
     line (["", "", "1"] ++ off settled ++ off settled),
     line (["", "on.setValue(1)", "0"] ++ own.map showBatch ++ [number (result edit)] ++
       showState edit),
     line (["", "", "1"] ++ showState done ++ showState shifted)]
  String.intercalate "\n" ([line header, line (header.map fun _ => "---")] ++
    rowsFor 7 ++ rowsFor 1))

end Checks.Scenes.OrderedInject
