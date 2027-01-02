import Checks.Recurrence.Fragments.Single.Basic
import Wave.Schema.Controls.Laws

namespace Wave.Recurrence.Single

open Wave.Algebra Wave.Schema.Controls

variable {N : Type} [DecidableEq N] (b : Binding N) (s : State N)

/-- No subscription survives an inactive wave. The stored object is unchanged. -/
theorem inactive (off : enabled b s.fields = false) :
    request b s = none ∧ step b s = ⟨s.fields, none⟩ := by
  simp [step, request, watch, off]

/-- On entry the target's reading decides whether to compute.
    Either way the current source becomes the new baseline. -/
theorem on_entry {q : Option N} (fresh : s.last = none)
    (now : watch b s.fields = some q) :
    request b s = (if (visible b s.fields).isNone then some (b.derived.eval q) else none) ∧
    (step b s).last = some q := by
  simp [step, request, answer, now, fresh]

/-- A nonempty target returning after inactivity keeps its current value,
    regardless of changes to the source during the inactive interval. -/
theorem resume_populated (off : enabled b s.fields = false)
    (patch : Object String (Input N)) (q : Option N)
    (now : watch b (submit b (step b s) patch).fields = some q)
    (present : (visible b (submit b (step b s) patch).fields).isSome) :
    let t := submit b (step b s) patch
    request b t = none ∧ step b t = ⟨t.fields, some q⟩ := by
  let t := submit b (step b s) patch
  have fresh : t.last = none := by
    change (step b s).last = none
    rw [(inactive b s off).2]
  have skip : request b t = none := by
    rw [(on_entry b t fresh now).1]
    change (visible b t.fields).isSome = true at present
    cases h : visible b t.fields <;> simp [h] at present ⊢
  change request b t = none ∧ step b t = ⟨t.fields, some q⟩
  exact ⟨skip, by simp only [step, skip, show watch b t.fields = some q from now]⟩

theorem skip_unchanged (same : watch b s.fields = s.last) :
    request b s = none := by
  unfold request
  rw [same]
  cases s.last <;> simp [answer]

theorem fire_changed {x y : Option N}
    (before : s.last = some x) (after : watch b s.fields = some y) (changed : x ≠ y) :
    request b s = some (b.derived.eval y) := by
  simp [request, after, before, changed, answer]

/-- Test equality of the complete state, including the remembered reading.
    This criterion does not require decidable equality on recursive values. -/
theorem fixed_iff :
    step b s = s ↔ watch b s.fields = s.last := by
  constructor
  · intro h
    exact congrArg State.last h
  · intro h
    simp [step, skip_unchanged b s h, h]

/-- A single formula cannot change either of its own inputs under these
    assumptions. After one step, a further step leaves the full state fixed. -/
theorem settled_after_step
    (gate : b.active.source ≠ b.target) (source : b.derived.source ≠ b.target) :
    step b (step b s) = step b s := by
  apply (fixed_iff b (step b s)).mpr
  unfold step
  cases request b s with
  | none => rfl
  | some x => exact watch_write_target b s.fields _ gate source

end Wave.Recurrence.Single
