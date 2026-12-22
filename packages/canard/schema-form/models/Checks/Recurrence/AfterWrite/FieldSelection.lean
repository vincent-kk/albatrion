import Checks.Recurrence.AfterWrite.Transition

namespace Checks.Recurrence.AfterWrite.FieldSelection

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

variable {N : Type} {g : Schema N} (s t : State g) (held defaults : Fields N)

-- Defaults may change anywhere except at fields actually entering.
-- Other fields are free to enter or leave in this same evaluation.
theorem defaults_on_entry (other : Fields N)
    (agree : ∀ k, active g.gates s.flags k = false → active g.gates t.flags k = true →
      defaults.read k = other.read k) :
    Transition.complete defaults s t = Transition.complete other s t ∧
    Transition.carry defaults s t held = Transition.carry other s t held := by
  constructor
  · suffices eq : (Transition.complete defaults s t).data.core.fields =
        (Transition.complete other s t).data.core.fields from
      congrArg (fun f => {t with data.core.fields := f}) eq
    apply Object.ext
    intro k
    cases before : active g.gates s.flags k with
    | true => rw [Transition.continuing _ _ _ _ before, Transition.continuing _ _ _ _ before]
    | false =>
      cases after : active g.gates t.flags k with
      | false => rw [Transition.frozen _ _ _ _ before after, Transition.frozen _ _ _ _ before after]
      | true =>
        rw [Transition.entering _ _ _ _ before after, Transition.entering _ _ _ _ before after,
          agree k before after]
  · apply Object.ext
    intro k
    rw [Transition.read_carry, Transition.read_carry]
    cases before : active g.gates s.flags k <;> cases after : active g.gates t.flags k <;>
      simp [agree, before, after]

-- Selection of a new declaration is supplied by the caller. It starts
-- without an observation. The source is the same continuously active
-- field, and may have no numeric reading.
theorem new_injection [DecidableEq N] (h : Inject.Handler N)
    (before : active g.gates s.flags h.source = true)
    (after : active g.gates t.flags h.source = true) :
    let u := Transition.complete defaults s t
    let c := (current g u).derived
    let read := c.read u.data.core.fields
    let fresh : Inject.State N := ⟨u.data.core, none⟩
    u.data.core.fields.read h.source = t.data.core.fields.read h.source ∧
    (Transition.carry defaults s t held).read h.source = held.read h.source ∧
    Inject.fires ⟨c, h⟩ fresh = true ∧
    Inject.writes ⟨c, h⟩ fresh = h.eval (read h.source) read := by
  intro u c read fresh
  refine ⟨Transition.continuing defaults s t _ before, ?_,
    Inject.first_observation ⟨c, h⟩ fresh rfl⟩
  rw [Transition.read_carry, before, after]
  rfl

-- If neither writer touches the source, the new declaration cannot
-- disturb it and cannot make a second call just because it was selected.
theorem once [DecidableEq N] (c : Inject.Schema N) (core : Derived.State N)
    (formula : Derived.request c.derived core c.handler.source = none)
    (handler : (Inject.writes c ⟨core, none⟩).read c.handler.source = none) :
    let fresh : Inject.State N := ⟨core, none⟩
    let next := Inject.step c fresh
    next.core.fields.read c.handler.source = core.fields.read c.handler.source ∧
    Inject.fires c next = false := by
  intro fresh next
  have unchanged : next.core.fields.read c.handler.source = core.fields.read c.handler.source := by
    rw [Inject.read_omitted c fresh _ handler]
    exact congrArg (fun v => v.getD (core.fields.read c.handler.source)) formula
  have same : Inject.reading c next = Inject.reading c fresh :=
    congrArg (observedNumber c.derived.rule (c.derived.active c.handler.source)) unchanged
  refine ⟨unchanged, ?_⟩
  rw [Inject.fires, same]
  exact decide_eq_false_iff_not.mpr (fun ne => ne rfl)

#print axioms defaults_on_entry
#print axioms new_injection
#print axioms once

end Checks.Recurrence.AfterWrite.FieldSelection
