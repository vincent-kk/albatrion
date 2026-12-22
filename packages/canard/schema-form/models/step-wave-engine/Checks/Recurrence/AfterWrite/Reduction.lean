import Checks.Recurrence.AfterWrite.Transition

namespace Checks.Recurrence.AfterWrite.Reduction

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

variable {N : Type} {g : Schema N} (defaults : Fields N) (s t : State g)

-- State exactly when the lifecycle pass has no effect on the proposal.
theorem complete_iff :
    Transition.complete defaults s t = t ↔
      ∀ k, active g.gates s.flags k = false →
        if active g.gates t.flags k then
          ∀ v, (Protection.selected k (defaults.read k) s t).read k = some v →
            t.data.core.fields.read k = some v
        else t.data.core.fields.read k = s.data.core.fields.read k := by
  constructor
  · intro eq k off
    have raw := congrArg (fun u => u.data.core.fields.read k) eq
    cases now : active g.gates t.flags k with
    | false => exact raw.symm.trans (Transition.frozen defaults s t k off now)
    | true =>
      rw [Transition.entering _ _ _ k off now, Protection.onEntry] at raw
      simp only [First.read_view] at raw
      simp only [↓reduceIte]
      intro v h
      rw [h] at raw
      exact raw.symm
  · intro ok
    suffices fields : (Transition.complete defaults s t).data.core.fields =
        t.data.core.fields from congrArg (fun f => {t with data.core.fields := f}) fields
    apply Object.ext
    intro k
    cases prev : active g.gates s.flags k with
    | true => exact Transition.continuing _ _ _ _ prev
    | false =>
      specialize ok k prev
      cases now : active g.gates t.flags k with
      | false =>
        rw [now] at ok
        exact (Transition.frozen defaults s t k prev now).trans (Eq.symm ok)
      | true =>
        simp only [now, ↓reduceIte] at ok
        rw [Transition.entering _ _ _ k prev now, Protection.onEntry]
        simp only [First.read_view]
        cases h : (Protection.selected k (defaults.read k) s t).read k with
        | none => rfl
        | some v => exact (ok v h).symm

variable [DecidableEq N] (p : Fields N)

-- Omit the input view, then compare restoring originals on either side of
-- the gate evaluation. Both calculations use the very same incoming state.
theorem timing_iff (ready : First.view p s.data = s.data) :
    let plain := step g s
    Protection.advance p s = {plain with data := First.view p plain.data} ↔
      ∀ k (h : g.gates.has k = true),
        let e := g.gates.value k h
        let raw := plain.data.core.fields.read e.source
        let on := active g.gates s.flags e.source
        e.eval (observedNumber g.rule on (p.read e.source <|> raw)) =
          e.eval (observedNumber g.rule on raw) := by
  intro plain
  rw [Protection.ordinary _ _ ready]
  constructor
  · intro eq k h
    have test := congrArg (fun u : State g => u.flags k h) eq
    simp only [plain, step, finish, evaluate, Checks.Schema.Activity.read, First.read_view] at test
    exact test
  · intro tests
    apply congrArg (State.mk (First.view p plain.data))
    funext k h
    simp only [evaluate, Checks.Schema.Activity.read, First.read_view]
    exact tests k h

-- Compare the current output, without assuming that discarding the map is
-- harmless in any later wave.
theorem omit_iff (ready : First.view p s.data = s.data)
    (support : ∀ k, active g.gates s.flags k = false → p.read k = none) :
    (Transition.wave defaults (s, p)).1 = (Transition.wave defaults (s, Object.empty)).1 ↔
      ∀ k v, p.read k = some v → (step g s).data.core.fields.read k = some v := by
  simp only [Transition.wave, Protection.advance_empty]
  constructor
  · intro eq k v hv
    have on : active g.gates s.flags k = true := by
      cases f : active g.gates s.flags k with
      | true => rfl
      | false => rw [support k f] at hv; contradiction
    have raw := congrArg (fun u => u.data.core.fields.read k) eq
    rw [Transition.continuing _ _ _ _ on, Transition.continuing _ _ _ _ on,
      Protection.originals _ _ ready, hv] at raw
    exact raw.symm
  · intro unchanged
    have fields : (First.view p (step g s).data).core.fields = (step g s).data.core.fields := by
      apply Object.ext
      intro k
      rw [First.read_view]
      cases h : p.read k with
      | none => rfl
      | some v => exact (unchanged k v h).symm
    have same : First.view p (step g s).data = (step g s).data :=
      congrArg (fun f => {(step g s).data with core.fields := f}) fields
    rw [Protection.ordinary _ _ ready, same]
    rfl

-- At every output the incoming view of the next calculation is redundant.
-- The remaining view is applied before evaluating the gates.
theorem after_wave (x : State g × Fields N) :
    let y := Transition.wave defaults x
    let data := Inject.Ordered.step (current g y.1) y.1.data
    let t := finish g y.1.flags (First.view y.2 data)
    Transition.wave defaults y =
      (Transition.complete defaults y.1 t, Transition.carry defaults y.1 t y.2) := by
  intro y data t
  have eq : Protection.advance y.2 y.1 = t :=
    Protection.ordinary _ _ (Transition.aligned defaults x)
  rw [Transition.wave, eq]

#print axioms after_wave

#print axioms complete_iff
#print axioms timing_iff
#print axioms omit_iff

end Checks.Recurrence.AfterWrite.Reduction
