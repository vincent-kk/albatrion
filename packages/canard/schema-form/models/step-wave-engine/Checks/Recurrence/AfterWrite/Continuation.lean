import Checks.Recurrence.AfterWrite.Protection

namespace Checks.Recurrence.AfterWrite.Protection

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence

variable {N : Type} {g : Schema N} (chosen : Fields N) (s : State g)

theorem entry_aligned (key : String) (fallback : Option (Value N)) (t : State g) :
    First.view (selected key fallback s t) (onEntry key fallback s t).data =
      (onEntry key fallback s t).data :=
  First.view_idempotent _ _

variable [DecidableEq N]

/-- Continue the same settlement with the same protected originals.
    Use this while the selected fields stay active. No new entry is handled here. -/
def advance : State g :=
  finish g s.flags (First.step (current g s) chosen s.data)

theorem aligned :
    First.view chosen (advance chosen s).data = (advance chosen s).data :=
  First.view_idempotent _ _

-- The full ordinary calculation runs on the incoming state. Restore the
-- selected fields before evaluating the gates with the incoming flags.
theorem ordinary (ready : First.view chosen s.data = s.data) :
    advance chosen s = finish g s.flags (First.view chosen (step g s).data) := by
  rw [advance, First.step, ready]
  rfl

theorem histories (ready : First.view chosen s.data = s.data) :
    (advance chosen s).data.core.last = (step g s).data.core.last ∧
    (advance chosen s).data.previous = (step g s).data.previous := by
  rw [ordinary chosen s ready]
  exact ⟨rfl, rfl⟩

theorem originals (ready : First.view chosen s.data = s.data) (k : String) :
    (advance chosen s).data.core.fields.read k =
      (chosen.read k <|> (step g s).data.core.fields.read k) := by
  rw [ordinary chosen s ready]
  exact First.read_view _ _ _

theorem advance_empty : advance Object.empty s = step g s := by
  rw [advance, First.step_empty]
  rfl

-- A fixed point must account for the observation histories and the flags.
-- Removing protection at such a point cannot expose a queued write.
theorem advance_fixed_iff :
    advance chosen s = s ↔ First.view chosen s.data = s.data ∧ step g s = s := by
  constructor
  · intro eq
    have data : First.step (current g s) chosen s.data = s.data := congrArg State.data eq
    obtain ⟨ready, idle⟩ := (First.fixed_iff _ _ _).mp data
    rw [advance, data] at eq
    rw [step, idle]
    exact ⟨ready, eq⟩
  · rintro ⟨ready, eq⟩
    have idle : Inject.Ordered.step (current g s) s.data = s.data := congrArg State.data eq
    rw [advance, (First.fixed_iff _ _ _).mpr ⟨ready, idle⟩]
    rw [step, idle] at eq
    exact eq

#print axioms entry_aligned
#print axioms aligned
#print axioms ordinary
#print axioms histories
#print axioms originals
#print axioms advance_empty
#print axioms advance_fixed_iff

end Checks.Recurrence.AfterWrite.Protection
