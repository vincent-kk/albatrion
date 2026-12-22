import Wave.Recurrence.Settlement.Basic

namespace Wave.Recurrence.Settlement

variable {α : Type} (states : Nat → α)

theorem diverges_iff : Diverges states ↔ ¬ Settles states := by
  simp [Diverges, Settles]

theorem cases : Settles states ∨ Diverges states := by
  rw [diverges_iff]
  exact Classical.em _

variable (next : α → α) (wave : ∀ n, states (n + 1) = next (states n))
include wave

/-- Once a deterministic wave fixes a full state, every later state agrees. -/
theorem stays {n : Nat} (fixed : states (n + 1) = states n) (k : Nat) :
    states (n + k) = states n := by
  induction k with
  | zero => rfl
  | succ k ih =>
    rw [← Nat.add_assoc, wave, ih, ← wave, fixed]

/-- An eventual period must contain an actual change. A constant tail
    also satisfies the period equation, but is settled. -/
theorem oscillation {start period : Nat} (pos : 0 < period)
    (repeats : ∀ n, states (start + n + period) = states (start + n))
    (changes : states (start + 1) ≠ states start) : Diverges states := by
  intro n fixed
  have again (m : Nat) : states (start + m * period) = states start := by
    induction m with
    | zero => simp
    | succ m ih => rw [Nat.succ_mul, ← Nat.add_assoc, repeats, ih]
  have late : n ≤ start + n * period :=
    Nat.le_trans (Nat.le_mul_of_pos_right n pos) (Nat.le_add_left _ _)
  obtain ⟨k, eq⟩ := Nat.exists_eq_add_of_le late
  have h := again n
  rw [eq, stays states next wave fixed k] at h
  apply changes
  rw [wave, ← h, ← wave, fixed]

end Wave.Recurrence.Settlement
