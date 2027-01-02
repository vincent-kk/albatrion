import Checks.Recurrence.Fragments.Inject.Laws
import Wave.Schema.Controls.Laws
import Checks.Schema.Field

namespace Checks.Scenes.InjectedGate

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Wave.Recurrence.Inject

private def rule := Checks.Schema.Field.numeric
private def target := "cost"
private def gate := "on"
private def source := "a"
private def onValue : Nat := 1
private def factor : Nat := 100
private def fallback : Option (Value Nat) := some (.number 10)
private def rate : Unary Nat (Option Nat) := ⟨source, fun x => x.map (· * factor)⟩

private def enabled (fields : Fields Nat) :=
  decide (numericReading rule (fields.read gate) = some onValue)

private def graph (active : Bool) : Schema Nat where
  derived := {
    rule := rule
    formulas := if active then Object.empty.write target (some rate.asFormula) else Object.empty
    active := fun k => if k = target then active else true }
  handler := ⟨source, fun v _ => Object.empty.write gate (some (v.map Value.number))⟩

#guard (include_str "InjectedGate.js") == String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    " ++ (graph true).handler.source ++ ": {",
  "      type: 'number',",
  "      controls: { inject: value => ({ '../" ++ gate ++ "': value }) }",
  "    },",
  "    " ++ gate ++ ": { type: 'number' },",
  "    " ++ target ++ ": {",
  "      type: 'number',",
  "      default: " ++ toString ((numericReading rule fallback).getD 0) ++ ",",
  "      controls: {",
  "        active: '../" ++ gate ++ " === " ++ toString onValue ++ "',",
  "        derived: '../" ++ rate.source ++ " * " ++ toString factor ++ "'",
  "      }",
  "    }",
  "  }",
  "}", ""]

private def current (s : State Nat) := graph (enabled s.core.fields)

-- Only the reconciled state is observed by the next wave.
private def advance (d : Option (Value Nat)) (s : State Nat) : State Nat :=
  let next := step (current s) s
  let fields := reconcile rule target enabled d s.core.fields next.core.fields
  {next with core := {next.core with fields}}

private def load := initial ((Object.empty.write source (some (.number 0))).write
  gate (some (.number 0)))

-- All external edits in this scene overwrite only a.
private def edit (s : State Nat) (n : Nat) : State Nat :=
  {s with core := Derived.setValue s.core source (.number n)}

private def turnOn (d : Option (Value Nat)) := edit (advance d load) 1

private def entry (d : Option (Value Nat)) := advance d (turnOn d)
private def result (d : Option (Value Nat)) := advance d (entry d)

-- The formula was absent in the wave that wrote the gate.
theorem appears (d : Option (Value Nat)) :
    enabled (turnOn d).core.fields = false ∧
    (writes (current (turnOn d)) (turnOn d)).read gate = some (some (.number 1)) ∧
    Derived.request (current (turnOn d)).derived (turnOn d).core target = none ∧
    enabled (entry d).core.fields = true ∧ (entry d).core.last.read target = none ∧
    (entry d).core.fields.read target = Wave.Schema.Lifecycle.usable rule d := by
  refine ⟨rfl, rfl, rfl, rfl, rfl, ?_⟩
  let s := turnOn d
  let proposed := (step (current s) s).core.fields
  have e := reconcile_entry s.core.fields rule target enabled d proposed rfl rfl
  exact e.trans (Wave.Schema.Lifecycle.start_empty rule d)

theorem entryRequest (d : Option (Value Nat)) :
    Derived.request (current (entry d)).derived (entry d).core target ≠ none ↔
      Wave.Schema.Field.read rule d = none := by
  have stored : (entry d).core.fields.read target =
      Wave.Schema.Lifecycle.start rule true d none := by
    rw [(appears d).2.2.2.2.2,Wave.Schema.Lifecycle.start_empty]
  rw [Derived.request_on_appearance_iff _ _ target rate.asFormula rfl rfl rfl d none stored]
  exact ⟨And.right, fun h => ⟨rfl, h⟩⟩

theorem withDefault :
    (entry fallback).core.fields.read target = some (.number 10) ∧
    Derived.request (graph true).derived (entry fallback).core target = none ∧
    (result fallback).core.fields.read target = some (.number 10) ∧
    (result fallback).core.last.read target = some [some 1] :=
  ⟨rfl, (Derived.on_entry (graph true).derived (entry fallback).core target
    rate.asFormula rfl rfl rfl).1, rfl, rfl⟩

theorem withoutDefault :
    (entry none).core.fields.read target = none ∧
    Derived.request (graph true).derived (entry none).core target = some (some (.number 100)) ∧
    (result none).core.fields.read target = some (.number 100) ∧
    (result none).core.last.read target = some [some 1] :=
  ⟨rfl, (Derived.on_entry (graph true).derived (entry none).core target
    rate.asFormula rfl rfl rfl).1, rfl, rfl⟩

#print axioms appears
#print axioms entryRequest
#print axioms withDefault
#print axioms withoutDefault

section
variable (d : Option (Value Nat)) (s : State Nat)

private theorem keepSource :
    (advance d s).core.fields.read source = s.core.fields.read source := by
  have absent : (writes (current s) s).read source = none := by
    unfold writes
    split <;> rfl
  unfold advance
  simp only [reconcile_other _ _ _ _ _ _ (show source ≠ target by decide),
    read_omitted _ _ _ absent]
  have noFormula : (current s).derived.formulas.read source = none := by
    unfold current
    cases enabled s.core.fields <;> rfl
  simp [Derived.request, noFormula]

private theorem quiet :
    (advance d s).previous = some (reading (current (advance d s)) (advance d s)) := by
  change some (numericReading rule (s.core.fields.read source)) =
    some (numericReading rule ((advance d s).core.fields.read source))
  rw [keepSource]

private theorem stableGate :
    enabled (advance d (advance d s)).core.fields = enabled (advance d s).core.fields := by
  let t := advance d s
  have absent : (writes (current t) t).read gate = none := by
    rw [skip_unchanged _ _ (quiet d s)]
    rfl
  have noFormula : (current t).derived.formulas.read gate = none := by
    unfold current
    cases enabled t.core.fields <;> rfl
  have keep : (advance d t).core.fields.read gate = t.core.fields.read gate := by
    unfold advance
    simp only [reconcile_other _ _ _ _ _ _ (show gate ≠ target by decide),
      read_omitted _ _ _ absent, Derived.request, noFormula]
    rfl
  change enabled (advance d t).core.fields = enabled t.core.fields
  unfold enabled
  rw [keep]

-- If the selection survives, the only remaining subscription reads a.
private theorem settle (same : enabled (advance d s).core.fields = enabled s.core.fields) :
    advance d (advance d s) = advance d s := by
  let t := advance d s
  have graphEq : current t = current s := congrArg graph same
  have fixed : step (current t) t = t := by
    refine (fixed_iff _ _).mpr ⟨(Derived.fixed_iff _ _).mpr ?_, quiet d s⟩
    rw [graphEq]
    change Derived.watch (current s).derived (advance d s).core.fields =
      Derived.watch (current s).derived s.core.fields
    apply Object.ext
    intro k
    apply Derived.same_subscription
    intro expr selected key member
    unfold current at selected
    cases hEnabled : enabled s.core.fields with
    | false => simp [graph, hEnabled] at selected
    | true =>
      by_cases h : k = target
      · subst k
        simp [graph, hEnabled] at selected
        subst expr
        simp [Unary.asFormula, rate] at member
        exact member ▸ keepSource d s
      · simp [graph, hEnabled, Object.read_write_at, h] at selected
  change advance d t = t
  unfold advance
  rw [fixed]
  simp only [reconcile_same]

/-- Any incoming state settles by wave two, regardless of the default.
    No handler or formula can change a, and only the handler writes on. -/
theorem twoWaves :
    advance d (advance d (advance d s)) = advance d (advance d s) :=
  settle d (advance d s) (stableGate d s)

end

#print axioms twoWaves

theorem sharedStart (d : Option (Value Nat)) : advance d load = advance none load := rfl

theorem firstFixed (d : Option (Value Nat)) :
    advance d load ≠ load ∧ advance d (advance d load) = advance d load ∧
    entry d ≠ turnOn d ∧ result d ≠ entry d ∧ advance d (result d) = result d := by
  refine ⟨?_, settle d load rfl, ?_, ?_, twoWaves d (turnOn d)⟩
  · intro eq
    have h := congrArg State.previous eq
    change some (some 0) = (none : Option (Option Nat)) at h
    cases h
  · intro eq
    have h := congrArg (fun t : State Nat => enabled t.core.fields) eq
    change true = false at h
    cases h
  · intro eq
    have h := congrArg (fun t : State Nat => t.core.last.read target) eq
    change some [some 1] = (none : Option (List (Option Nat))) at h
    cases h

-- The visible value stops changing a wave before the subscription does.
theorem sameFields :
    (result fallback).core.fields = (entry fallback).core.fields := by
  let s := entry fallback
  have noI : writes (current s) s = Object.empty := skip_unchanged _ _ rfl
  have noD : Derived.writes (current s).derived s.core = Object.empty := by
    apply Object.ext
    intro k
    simp only [Derived.writes, Object.read_ofRead, Object.read_empty]
    by_cases h : k = target
    · subst k
      exact withDefault.2.1
    · have absent : (current s).derived.formulas.read k = none := by
        change (graph true).derived.formulas.read k = _
        simp [graph, Object.read_write_at, h]
      simp [Derived.request, absent]
  change (advance fallback s).core.fields = s.core.fields
  simp only [advance, step, Derived.step, noI, noD, Object.overlay_empty, reconcile_same]

#print axioms sharedStart
#print axioms firstFixed
#print axioms sameFields

-- Continue from the first settled activation.
section
variable (d : Option (Value Nat)) (n : Nat)

private theorem gateWrite (s : State Nat) (v : Nat)
    (issued : (writes (current s) s).read gate = some (some (.number v))) :
    (advance d s).core.fields.read gate = some (.number v) := by
  unfold advance
  rw [reconcile_other _ _ _ _ _ _ (show gate ≠ target by decide)]
  exact read_injected _ _ _ _ issued

private theorem targetStep (s : State Nat) :
    (advance d s).core.fields.read target =
      Wave.Schema.Lifecycle.update rule (enabled s.core.fields) (enabled (advance d s).core.fields)
        d (s.core.fields.read target)
        ((Derived.request (current s).derived s.core target).getD (s.core.fields.read target)) := by
  have absent : (writes (current s) s).read target = none := by
    unfold writes
    split <;> rfl
  have same : enabled (advance d s).core.fields = enabled (step (current s) s).core.fields := by
    simp only [enabled, advance, reconcile_other _ _ _ _ _ _ (show gate ≠ target by decide)]
  rw [same, ← read_omitted _ _ _ absent]
  exact Object.read_write _ _ _

private def closing := edit (result d) n
private def hidden := advance d (closing d n)
private def closed := advance d (hidden d n)

private theorem lastActive (s : State Nat) (on : enabled s.core.fields = true)
    (input : s.core.fields.read source = some (.number n)) :
    (advance d s).core.last.read target = some [some n] := by
  change (Derived.watch (current s).derived s.core.fields).read target = _
  rw [current, on]
  change some [numericReading rule (s.core.fields.read source)] = _
  rw [input]
  rfl

private theorem injectEdit (s : State Nat) (m : Nat)
    (prior : s.previous = some (some m)) (diff : n ≠ m) :
    (writes (current (edit s n)) (edit s n)).read gate = some (some (.number n)) := by
  have fire : fires (current (edit s n)) (edit s n) = true := by
    change decide (s.previous ≠ some (some n)) = true
    simp [prior, Ne.symm diff]
  rw [writes, fire]
  rfl

private theorem editEnabled (s : State Nat) :
    enabled (edit s n).core.fields = enabled s.core.fields := by
  simp [enabled, edit, Derived.setValue, Object.read_write_at, show gate ≠ source by decide]

private theorem changed (s : State Nat) (on : enabled s.core.fields = true)
    (prior : s.core.last.read target = some [some 1]) (away : n ≠ 1) :
    Derived.request (current (edit s n)).derived (edit s n).core target =
      some (some (.number (n * 100))) := by
  have same := (editEnabled n s).trans on
  rw [current, same]
  let g := (graph true).derived
  have atKey : g.formulas.read target = some rate.asFormula := rfl
  change Derived.request g _ _ = _
  rw [Derived.request, atKey, Option.bind_some]
  have args : rate.asFormula.readings (g.read (edit s n).core.fields) = [some n] := rfl
  have old : (edit s n).core.last.read target = some [some 1] := prior
  simp only [args, old, answer, show some [some 1] ≠ some [some n] by simp [Ne.symm away],
    ite_false]
  rfl

theorem exitRequests (away : n ≠ 1) :
    let s := closing d n
    enabled s.core.fields = true ∧
    (writes (current s) s).read gate = some (some (.number n)) ∧
    Derived.request (current s).derived s.core target = some (some (.number (n * 100))) := by
  have on : enabled (result d).core.fields = true :=
    (stableGate d (turnOn d)).trans (appears d).2.2.2.1
  exact ⟨(editEnabled n _).trans on, injectEdit n (result d) 1 rfl away,
    changed n (result d) on rfl away⟩

/-- Both requests read the same active graph. The result is already hidden
    when the next wave observes it. -/
theorem freeze (away : n ≠ 1) :
    let t := hidden d n
    enabled t.core.fields = false ∧ rootValue (current t) t target = none ∧
    t.core.fields.read target = some (.number (n * 100)) ∧
    t.core.last.read target = some [some n] := by
  let s := closing d n
  obtain ⟨on, inj, req⟩ := exitRequests d n away
  have off : enabled (advance d s).core.fields = false := by
    rw [enabled, gateWrite d s n inj]
    change decide (some n = some 1) = false
    simp [away]
  refine ⟨off, ?_, ?_, lastActive d n s on rfl⟩
  · change rootValue (current (advance d s)) (advance d s) target = none
    rw [current, off]
    rfl
  · change (advance d (closing d n)).core.fields.read target = _
    rw [targetStep, req, on]
    rfl

theorem closedFixed (away : n ≠ 1) :
    hidden d n ≠ closing d n ∧ closed d n ≠ hidden d n ∧
    (closed d n).core.last.read target = none ∧
    (closed d n).core.fields.read target = some (.number (n * 100)) ∧
    advance d (closed d n) = closed d n := by
  have off := (freeze d n away).1
  have last : (closed d n).core.last.read target = none := by
    change (Derived.watch (current (hidden d n)).derived (hidden d n).core.fields).read target = _
    rw [current, off]
    rfl
  refine ⟨?_, ?_, last, ?_, twoWaves d (closing d n)⟩
  · intro eq
    rw [eq, (exitRequests d n away).1] at off
    contradiction
  · intro eq
    rw [eq, (freeze d n away).2.2.2] at last
    contradiction
  · rw [closed, targetStep, show enabled (advance d (hidden d n)).core.fields = false from
      (stableGate d (closing d n)).trans off, off]
    exact (freeze d n away).2.2.1

end

#print axioms exitRequests
#print axioms freeze
#print axioms closedFixed

section
variable (d : Option (Value Nat)) (n : Nat)

private def returning := edit (closed d n) 1
private def back := advance d (returning d n)
private def restored := advance d (back d n)

theorem reopen (away : n ≠ 1) :
    let s := returning d n
    let t := back d n
    enabled s.core.fields = false ∧
    (writes (current s) s).read gate = some (some (.number 1)) ∧
    enabled t.core.fields = true ∧ t.core.last.read target = none ∧
    t.core.fields.read target = some (.number (n * 100)) := by
  have off : enabled (returning d n).core.fields = false :=
    (editEnabled 1 (closed d n)).trans ((stableGate d (closing d n)).trans (freeze d n away).1)
  have prior : (closed d n).previous = some (some n) := by
    change some (numericReading rule ((hidden d n).core.fields.read source)) = _
    rw [hidden, keepSource]
    rfl
  have inj := injectEdit 1 (closed d n) n prior (Ne.symm away)
  have on : enabled (advance d (returning d n)).core.fields = true := by
    rw [enabled, gateWrite d (returning d n) 1 inj]
    rfl
  have stored : (returning d n).core.fields.read target = some (.number (n * 100)) := by
    simp only [returning, edit, Derived.setValue, Object.read_write_of_ne _ _ _
      (show target ≠ source by decide)]
    exact (closedFixed d n away).2.2.2.1
  refine ⟨off, inj, on, ?_, ?_⟩
  · change (Derived.watch (current (returning d n)).derived (returning d n).core.fields).read target = _
    rw [current, off]
    rfl
  · rw [back, targetStep, current, off, stored, on]
    rfl

theorem resume (away : n ≠ 1) :
    let s := back d n
    let t := restored d n
    rootValue (current s) s target = some (n * 100) ∧
    Derived.request (current s).derived s.core target = none ∧
    rootValue (current t) t target = some (n * 100) ∧
    t.core.last.read target = some [some 1] := by
  obtain ⟨_, _, on, fresh, stored⟩ := reopen d n away
  have same : enabled (restored d n).core.fields = true :=
    (stableGate d (returning d n)).trans on
  have skip : Derived.request (current (back d n)).derived (back d n).core target = none := by
    rw [current, on, (Derived.on_entry (graph true).derived (back d n).core target
      rate.asFormula rfl rfl fresh).1, stored]
    rfl
  have kept : (restored d n).core.fields.read target = some (.number (n * 100)) := by
    rw [restored, targetStep, on, skip, stored]
    rfl
  have input : (back d n).core.fields.read source = some (.number 1) := by
    rw [back, keepSource]
    rfl
  refine ⟨?_, skip, ?_, lastActive d 1 _ on input⟩
  · simp only [rootValue, current, on, Derived.Schema.read, stored]
    rfl
  · simp only [rootValue, current, same, Derived.Schema.read, kept]
    rfl

theorem restoredFixed (away : n ≠ 1) :
    back d n ≠ returning d n ∧ restored d n ≠ back d n ∧
    advance d (restored d n) = restored d n := by
  obtain ⟨off, _, on, fresh, _⟩ := reopen d n away
  refine ⟨?_, ?_, twoWaves d (returning d n)⟩
  · intro eq
    rw [eq, off] at on
    contradiction
  · intro eq
    have last := (resume d n away).2.2.2
    rw [eq, fresh] at last
    contradiction

end

#print axioms reopen
#print axioms resume
#print axioms restoredFixed

section
variable (d : Option (Value Nat))

/-- The whole subscription map, not just the entry displayed in the trace. -/
theorem finalObservations (n : Nat) (away : n ≠ 1) :
    let t := restored d n
    rootValue (current t) t source = some 1 ∧ rootValue (current t) t gate = some 1 ∧
    t.previous = some (some 1) ∧
    t.core.last = Object.empty.write target (some [some 1]) := by
  have on := (reopen d n away).2.2.1
  have active : enabled (restored d n).core.fields = true :=
    (stableGate d (returning d n)).trans on
  have input : (restored d n).core.fields.read source = some (.number 1) := by
    rw [restored, keepSource, back, keepSource]
    rfl
  have src : rootValue (current (restored d n)) (restored d n) source = some 1 := by
    simp only [rootValue, current, active, Derived.Schema.read, input]
    rfl
  refine ⟨src, ?_, ?_, ?_⟩
  · change numericReading rule ((restored d n).core.fields.read gate) = some onValue
    exact of_decide_eq_true active
  · exact (quiet d (back d n)).trans (congrArg some src)
  · apply Object.ext
    intro k
    by_cases h : k = target
    · subst k
      rw [Object.read_write]
      exact (resume d n away).2.2.2
    · change (Derived.watch (current (back d n)).derived (back d n).core.fields).read k = _
      rw [current, on, Derived.read_watch]
      simp [graph, Object.read_write_at, h]

/-- Fixing the schema, the final inputs and both observation histories
    still leaves a distinct settled cost for every closing value. -/
theorem pathDependence (n m : Nat) (hn : n ≠ 1) (hm : m ≠ 1) :
    let x := restored d n
    let y := restored d m
    advance d x = x ∧ advance d y = y ∧
    rootValue (current x) x source = rootValue (current y) y source ∧
    rootValue (current x) x gate = rootValue (current y) y gate ∧
    x.previous = y.previous ∧ x.core.last = y.core.last ∧
    (rootValue (current x) x target = rootValue (current y) y target ↔ n = m) := by
  obtain ⟨a, g, i, f⟩ := finalObservations d n hn
  obtain ⟨b, h, j, l⟩ := finalObservations d m hm
  refine ⟨(restoredFixed d n hn).2.2, (restoredFixed d m hm).2.2,
    a.trans b.symm, g.trans h.symm, i.trans j.symm, f.trans l.symm, ?_⟩
  rw [(resume d n hn).2.2.1, (resume d m hm).2.2.1, Option.some.injEq]
  exact ⟨Nat.eq_of_mul_eq_mul_right (by decide), fun eq => congrArg (· * 100) eq⟩

end

#print axioms finalObservations
#print axioms pathDependence

private def num (v : Option Nat) := (v.map toString).getD "undefined"
private def showWrite (v : Option (Option (Value Nat))) :=
  (v.map fun x => num (numericReading rule x)).getD "-"

private def row (label : String) (wave : Nat) (s : State Nat) :=
  let g := current s
  let cell := fun k => num (rootValue g s k)
  let cost := if enabled s.core.fields then cell target else "inactive"
  let last := ((s.core.last.read target).map fun xs => num xs.head?.join).getD "off"
  let prior := (s.previous.map num).getD "-"
  "| " ++ String.intercalate " | " [label, toString wave, cell source, cell gate,
    cost, num (numericReading rule (s.core.fields.read target)), prior, last,
    showWrite ((writes g s).read gate),
    showWrite (Derived.request g.derived s.core target)] ++ " |"

private def rows (label : String) (d : Option (Value Nat)) (n : Nat) :=
  [row (label ++ ", a.setValue(1)") 0 (turnOn d), row "" 1 (entry d), row "" 2 (result d),
   row ("a.setValue(" ++ toString n ++ ")") 0 (closing d n),
   row "" 1 (hidden d n), row "" 2 (closed d n),
   row "a.setValue(1)" 0 (returning d n), row "" 1 (back d n), row "" 2 (restored d n)]

#eval IO.println (String.intercalate "\n" (
  ["| input | wave | a | on | cost | stored cost | last inject a | last derived a | inject on | derived cost |",
   "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
   row "initial {a: 0, on: 0}" 0 load, row "" 1 (advance fallback load)] ++
  rows "default 10" fallback 2 ++ rows "no default" none 2 ++ rows "default 10" fallback 3))

end Checks.Scenes.InjectedGate
