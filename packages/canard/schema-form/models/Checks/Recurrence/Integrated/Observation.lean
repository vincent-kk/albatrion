import Checks.Recurrence.Integrated.Settlement

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence Wave.Recurrence.Settlement

variable {N X I J : Type} {C : Channel N} (g : Plan N X I J C) (s : Memory N X I J C)

-- The previous structure also suffices to reconstruct the evaluation
-- of a user proposal, after restoring frozen fields and supplying defaults.
theorem edit_evaluated (input : Fields N) :
    g.resolve (read g s.shape (edit g s input).raw) = (edit g s input).shape := by
  have same : read g s.shape (edit g s input).raw = read g s.shape input := by
    funext k
    cases h : active g s.shape k with
    | false => rw [off _ _ _ _ h, off _ _ _ _ h]
    | true =>
      rw [read, read, edit, external_at _ _ _ _ _ _ _ _ (member g _ _ h), h,
        Lifecycle.update_active]
  rw [same]
  rfl

-- This is a projection for comparing states, not extra state.
def observation := (s.shape, seenF g s, seenH g s)

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

-- If the structure is unchanged, the protected result has already
-- been tested in that structure. No second evaluation is necessary.
theorem after_same (same : (wave g s).shape = s.shape) :
    wave g (wave g s) = wave g s ↔ observation g (wave g s) = observation g s := by
  have stable := evaluated g s (proposal g s)
  rw [← wave, ← same] at stable
  rw [fixed_iff _ _ (next_valid g s).1]
  rw [and_iff_right stable]
  simp only [observation, Prod.mk.injEq, same, true_and]
  exact Iff.rfl

theorem next_fixed (same : observation g (wave g s) = observation g s) :
    wave g (wave g s) = wave g s :=
  (after_same g s (congrArg Prod.fst same)).mpr same

theorem settlement :
    Settles (fun n => run g s n) ↔ Settles (fun n => observation g (run g s n)) := by
  constructor
  · rintro ⟨n, fixed⟩
    exact ⟨n, congrArg (observation g) fixed⟩
  · rintro ⟨n, equal⟩
    exact ⟨n+1, next_fixed g (run g s n) equal⟩

theorem divergence :
    Diverges (fun n => run g s n) ↔ Diverges (fun n => observation g (run g s n)) := by
  rw [diverges_iff, diverges_iff, settlement]

-- The full state and observation may first repeat one step apart.
theorem window (n : Nat) :
    let trace := fun i => run g s i
    let obs := fun i => observation g (trace i)
    (trace (n+1) = trace n → obs (n+1) = obs n) ∧
    (obs (n+1) = obs n → trace (n+2) = trace (n+1)) :=
  ⟨congrArg (observation g), next_fixed g (run g s n)⟩

#print axioms edit_evaluated
#print axioms after_same
#print axioms next_fixed
#print axioms settlement
#print axioms divergence
#print axioms window

end Wave.StepWave.Integrated
