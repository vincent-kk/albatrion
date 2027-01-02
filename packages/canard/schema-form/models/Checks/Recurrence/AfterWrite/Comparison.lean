import Checks.Recurrence.AfterWrite.Transition

namespace Checks.Recurrence.AfterWrite.Comparison

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

variable {N : Type} {g : Schema N} (defaults : Fields N) (s : State g)
  (p : Fields N) (data : Inject.Ordered.State N)

-- A calculation may issue any writes. The old flags govern this evaluation.
-- Compare the originals, flags and protection independently of both histories.
theorem originals_iff (ready : First.view p s.data = s.data)
    (support : ∀ k, active g.gates s.flags k = false → p.read k = none) :
    let t := finish g s.flags (First.view p data)
    let u := Transition.complete defaults s t
    (u.data.core.fields = s.data.core.fields ∧ u.flags = s.flags ∧
      Transition.carry defaults s t p = p) ↔
    evaluate g.rule g.gates s.data.core.fields s.flags = s.flags ∧
      ∀ k, active g.gates s.flags k = true → p.read k = none →
        data.core.fields.read k = s.data.core.fields.read k := by
  intro t u
  have evaluated : evaluate g.rule g.gates u.data.core.fields s.flags = t.flags :=
    Transition.sameEvaluation defaults s t
  constructor
  · rintro ⟨fields, flags, _⟩
    refine ⟨by rw [← fields, evaluated]; exact flags, ?_⟩
    intro k on free
    have h := congrArg (fun f => f.read k) fields
    rw [Transition.continuing defaults s t k on] at h
    change (First.view p data).core.fields.read k = _ at h
    rw [First.read_view, free] at h
    exact h
  · rintro ⟨stable, same⟩
    have unchanged (k : String) (on : active g.gates s.flags k = true) :
        t.data.core.fields.read k = s.data.core.fields.read k := by
      change (First.view p data).core.fields.read k = _
      rw [First.read_view]
      have h := congrArg (fun d => d.core.fields.read k) ready
      rw [First.read_view] at h
      cases hp : p.read k with
      | none => exact same k on hp
      | some v => rw [hp] at h; exact h
    have reads (k : String) :
        Checks.Schema.Activity.read g.rule g.gates t.data.core.fields s.flags k =
        Checks.Schema.Activity.read g.rule g.gates s.data.core.fields s.flags k := by
      unfold Checks.Schema.Activity.read
      cases hk : active g.gates s.flags k with
      | false => rfl
      | true => rw [unchanged k hk]
    have flags : t.flags = s.flags := by
      change evaluate g.rule g.gates t.data.core.fields s.flags = _
      refine Eq.trans ?_ stable
      funext k h
      simp only [evaluate, reads]
    refine ⟨?_, flags, Transition.carry_same defaults s t p flags support⟩
    apply Object.ext
    intro k
    cases hk : active g.gates s.flags k with
    | true => exact (Transition.continuing defaults s t k hk).trans (unchanged k hk)
    | false => exact Transition.frozen defaults s t k hk (flags.symm ▸ hk)

-- Every completed proposal restores protection and drops hidden keys.
-- The origin of the writes plays no part in this invariant.
theorem next_ready :
    let t := finish g s.flags (First.view p data)
    let u := Transition.complete defaults s t
    let q := Transition.carry defaults s t p
    First.view q u.data = u.data ∧
    ∀ k, active g.gates u.flags k = false → q.read k = none := by
  intro t u q
  exact ⟨Transition.complete_aligned defaults s t p (First.view_idempotent p data),
    Transition.live defaults s t p⟩

#print axioms originals_iff
#print axioms next_ready

end Checks.Recurrence.AfterWrite.Comparison
