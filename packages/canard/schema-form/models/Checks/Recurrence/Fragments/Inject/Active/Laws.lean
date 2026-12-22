import Checks.Recurrence.Fragments.Inject.Active.Basic
import Checks.Recurrence.Fragments.Inject.Laws
import Wave.Schema.Controls.Laws

namespace Wave.Recurrence.Inject.Active

open Wave.Algebra Wave.Schema.Controls

variable {N : Type} (b : Binding N) (s : State N)

/-- The root hides an inactive source. Only the observation needs to
    distinguish a missing active reading from an inactive source. -/
theorem root_source :
    rootValue (graph b s.core.fields) s b.handler.source = (observation b s).join := by
  cases h : enabled b s.core.fields with
  | false =>
    rw [observation, h, ite_eq_right (by decide)]
    exact Derived.read_inactive _ _ _ (by simp [graph, h])
  | true => simp [observation, h, reading, graph]

variable [DecidableEq N]

theorem remember : (step b s).previous = observation b s := by
  unfold step observation
  split <;> rfl

/-- A lost observation alone never calls the handler. The new
    observation must be present and distinct from the last one. -/
theorem fires_iff :
    fires b s = true ↔ enabled b s.core.fields = true ∧ s.previous ≠ observation b s := by
  cases h : enabled b s.core.fields <;> simp [fires, Inject.fires, observation, h]

theorem read_step (k : String) :
    (step b s).core.fields.read k = ((writes b s).read k).getD (s.core.fields.read k) := by
  cases h : enabled b s.core.fields <;>
    simp [step, writes, h, Inject.step, Derived.read_step, Derived.request, graph]

theorem inactive (off : enabled b s.core.fields = false) :
    fires b s = false ∧ writes b s = Object.empty ∧ (step b s).core = s.core ∧
    (step b s).previous = none := by
  simp [fires, writes, step, off]

theorem first_active (on : enabled b s.core.fields = true) (fresh : s.previous = none) :
    fires b s = true ∧ writes b s =
      b.handler.eval (reading (graph b s.core.fields) s) (rootValue (graph b s.core.fields) s) := by
  simp only [fires, writes, on, Bool.true_and, ite_true]
  exact first_observation (graph b s.core.fields) s fresh

/-- Once inactive, no comparison with the frozen value can suppress a call. -/
theorem reappears (off : enabled b s.core.fields = false)
    (patch : Object String (Input N))
    (on : enabled b (submit b (step b s) patch).core.fields = true) :
    fires b (submit b (step b s) patch) = true := by
  exact (first_active b _ on (inactive b s off).2.2.2).1

theorem frozen_on_return (off : enabled b s.core.fields = false)
    (patch : Object String (Input N)) (omitted : patch.read b.handler.source = none) :
    (submit b (step b s) patch).core.fields.read b.handler.source =
      s.core.fields.read b.handler.source := by
  unfold submit
  rw [(inactive b s off).2.2.1]
  exact mergeControlled_omitted _ _ _ _ _ omitted

theorem fixed_iff (empty : s.core.last = Object.empty) :
    step b s = s ↔ s.previous = observation b s := by
  constructor
  · intro h
    rw [← remember, h]
  · intro h
    cases active : enabled b s.core.fields
    · simp [observation, active] at h
      simp [step, active, ← h]
    · rw [step, ite_eq_left active]
      apply (Inject.fixed_iff _ _).mpr
      refine ⟨(Derived.fixed_iff _ _).mpr ?_, by simpa [observation, active] using h⟩
      rw [empty]
      apply Object.ext
      intro k
      rfl

/-- If the gate and the source are untouched, no second wave is needed. -/
theorem settled_after_step
    (gate : (writes b s).read b.gate.source = none)
    (source : (writes b s).read b.handler.source = none) :
    step b (step b s) = step b s := by
  have sameGate : enabled b (step b s).core.fields = enabled b s.core.fields := by
    simp only [enabled, read_step, gate, Option.getD_none]
  cases active : enabled b s.core.fields
  · simp [step, active]
  · have same : reading (graph b s.core.fields) (step b s) = reading (graph b s.core.fields) s := by
      unfold reading rootValue Derived.Schema.read
      simp only [graph]
      rw [read_step, source]
      rfl
    have sameGraph : graph b (step b s).core.fields = graph b s.core.fields := by
      simp only [graph, sameGate]
    rw [step, sameGraph, sameGate, active, ite_eq_left rfl]
    rw [step, ite_eq_left active] at same ⊢
    apply (settled_after_step_iff _ _).mpr
    refine ⟨same.symm, ?_⟩
    intro k expr h
    simp [graph] at h

end Wave.Recurrence.Inject.Active
