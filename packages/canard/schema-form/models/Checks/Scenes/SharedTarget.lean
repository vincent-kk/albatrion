import Checks.Recurrence.Fragments.Inject.Laws
import Checks.Schema.Field

namespace Checks.Scenes.SharedTarget

open Wave.Algebra Wave.Recurrence Wave.Schema.Controls

private def source := "q"
private def target := "cost"
private def factor : Nat := 10
private def rate : Unary Nat (Option Nat) := ⟨source, fun q => q.map (· * factor)⟩

private def formula : Derived.Schema Nat :=
  { rule := Checks.Schema.Field.numeric, formulas := Object.empty.write target (some rate.asFormula) }

private def injection : Inject.Schema Nat where
  derived := formula
  handler := ⟨source, fun v _ => Object.empty.write target (some (v.map Value.number))⟩

private def schema := String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    " ++ injection.handler.source ++ ": {",
  "      type: 'number',",
  "      controls: { inject: value => ({ '../" ++ target ++ "': value }) }",
  "    },",
  "    " ++ target ++ ": {",
  "      type: 'number',",
  "      controls: { derived: '../" ++ rate.source ++ " * " ++ toString factor ++ "' }",
  "    }",
  "  }",
  "}", ""]

#guard (include_str "SharedTarget.js") == schema

private abbrev Snapshot := Inject.State Nat
private def d (s : Snapshot) := Derived.writes formula s.core
private def i (s : Snapshot) := Inject.writes injection s

-- Compare two orders of application, never two orders of observation.
private def observe (s : Snapshot) (out : Fields Nat) : Snapshot :=
  ⟨⟨out, Derived.watch formula s.core.fields⟩, some (Inject.reading injection s)⟩

private def derivedThenInject (s : Snapshot) := Inject.step injection s
private def injectThenDerived (s : Snapshot) := observe s ((s.core.fields.overlay (i s)).overlay (d s))

private def load : Snapshot := Inject.initial (Object.empty.write source (some (.number 0)))
private def edit : Snapshot :=
  let base := derivedThenInject load
  {base with core := Derived.setValue base.core source (.number 3)}

theorem sameInitial :
    (d load).read target = some (some (.number 0)) ∧
    (i load).read target = some (some (.number 0)) ∧ derivedThenInject load = injectThenDerived load := by
  refine ⟨rfl, rfl, congrArg (observe load) ?_⟩
  apply (Inject.overlay_comm_iff injection load).mpr
  intro k x y left right
  change (i load).read k = some y at right
  by_cases h : k = target
  · subst k
    have same : (d load).read target = (i load).read target :=
      Eq.trans (b := some (some (.number 0))) rfl rfl
    exact Option.some.inj (left.symm.trans (same.trans right))
  · have absent : (i load).read k = none := by
      rw [i, (Inject.first_observation injection load rfl).2]
      simp [injection, Object.read_write_at, h]
    simp [absent] at right

theorem differentResults :
    (d edit).read target = some (some (.number 30)) ∧
    (i edit).read target = some (some (.number 3)) ∧
    (derivedThenInject edit).core.fields.read target = some (.number 3) ∧
    (injectThenDerived edit).core.fields.read target = some (.number 30) ∧
    derivedThenInject edit ≠ injectThenDerived edit := by
  refine ⟨rfl, rfl, rfl, rfl, ?_⟩
  intro eq
  have h := congrArg (fun s : Snapshot => s.core.fields.read target) eq
  change some (Value.number 3) = some (Value.number 30) at h
  cases h

-- Neither observer watches cost. Recording q suffices for both to stop.
private theorem quiet (s : Snapshot)
    (prior : s.core.last = Derived.watch formula s.core.fields)
    (seen : s.previous = some (Inject.reading injection s)) :
    derivedThenInject s = s ∧ injectThenDerived s = s := by
  have noD : d s = Object.empty := by
    apply Object.ext
    intro k
    simp only [d, Derived.writes, Object.read_ofRead, Object.read_empty]
    exact Derived.skip_unchanged formula s.core k (by rw [prior])
  have noI : i s = Object.empty := Inject.skip_unchanged injection s seen
  have fixed : Inject.step injection s = s :=
    (Inject.fixed_iff injection s).mpr ⟨(Derived.fixed_iff formula s.core).mpr prior.symm, seen⟩
  exact ⟨fixed, by simp [injectThenDerived, noD, noI, observe, ← prior, ← seen]⟩

private theorem watched (a b : Fields Nat) (same : a.read source = b.read source) :
    Derived.watch formula a = Derived.watch formula b := by
  apply Object.ext
  intro k
  apply Derived.same_subscription
  intro expr atKey key mem
  by_cases h : k = target
  · subst k
    simp [formula] at atKey
    subst expr
    simp [Unary.asFormula, rate] at mem
    exact mem ▸ same
  · simp [formula, Object.read_write_at, h] at atKey

theorem noReplay :
    (derivedThenInject (derivedThenInject load) = derivedThenInject load ∧ injectThenDerived (derivedThenInject load) = derivedThenInject load) ∧
    (derivedThenInject (derivedThenInject edit) = derivedThenInject edit ∧ injectThenDerived (derivedThenInject edit) = derivedThenInject edit) ∧
    (derivedThenInject (injectThenDerived edit) = injectThenDerived edit ∧ injectThenDerived (injectThenDerived edit) = injectThenDerived edit) :=
  ⟨quiet _ (watched load.core.fields (derivedThenInject load).core.fields rfl) rfl,
   quiet _ (watched edit.core.fields (derivedThenInject edit).core.fields rfl) rfl,
   quiet _ (watched edit.core.fields (injectThenDerived edit).core.fields rfl) rfl⟩

#print axioms sameInitial
#print axioms differentResults
#print axioms noReplay

private def showNum (v : Option (Value Nat)) :=
  ((numericReading formula.rule v).map toString).getD "undefined"

private def row (label : String) (wave : Nat) (s : Snapshot) :=
  "| " ++ String.intercalate " | " [label, toString wave, showNum (s.core.fields.read source),
    showNum (s.core.fields.read target), (((d s).read target).map showNum).getD "-",
    (((i s).read target).map showNum).getD "-", showNum ((derivedThenInject s).core.fields.read target),
    showNum ((injectThenDerived s).core.fields.read target)] ++ " |"

#eval IO.println (String.intercalate "\n" [
  "| input | wave | q | cost | derived | inject | D then I | I then D |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |",
  row "initial {q: 0}" 0 load, row "after initial" 1 (derivedThenInject load),
  row "q.setValue(3)" 0 edit, row "after D then I" 1 (derivedThenInject edit),
  row "after I then D" 1 (injectThenDerived edit)])

end Checks.Scenes.SharedTarget
