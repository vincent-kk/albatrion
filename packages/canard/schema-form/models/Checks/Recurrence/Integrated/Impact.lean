import Checks.Recurrence.Integrated.Settlement

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.AfterWrite

variable {N X I J : Type} {C : Channel N} (g : Plan N X I J C) (s : Memory N X I J C)

-- A predicate on the incoming state and ONE completed proposal.
-- No alternatives need to be run to identify the relevant positions.
def receives (next : X) (k : String) : Prop :=
  (active g s.shape k = true ∨ active g next k = true) ∧
  (s.held k = false ∨ s.raw.read k = none) ∧ grant g s next k = none

theorem receives_read (p : Fields N) (k : String)
    (yes : receives g s (finish g s p).shape k) :
    (finish g s p).raw.read k = p.read k := by
  obtain ⟨either, free, empty⟩ := yes
  have view : (restore s.raw s.held p).read k = p.read k := by
    rw [Mask.read]
    rcases free with h | h <;> simp [h]
  cases old : active g s.shape k with
  | true => rw [continuing _ _ _ _ old, view]
  | false =>
    rw [entering _ _ _ _ old (either.resolve_left (by simp [old])), empty, view]
    rfl

-- The exact test includes fields written as they disappear and
-- excludes frozen targets, restored originals and protected entries.
theorem finish_iff (p q : Fields N) :
    finish g s p = finish g s q ↔
      ∀ k, receives g s (finish g s p).shape k → p.read k = q.read k := by
  constructor
  · intro eq k h
    rw [← receives_read g s p k h, eq, receives_read _ _ q k (eq ▸ h)]
  intro same
  have shared (k : String)
      (either : active g s.shape k = true ∨ active g (finish g s p).shape k = true)
      (empty : grant g s (finish g s p).shape k = none) :
      (restore s.raw s.held p).read k = (restore s.raw s.held q).read k := by
    rw [Mask.read, Mask.read]
    by_cases free : s.held k = false ∨ s.raw.read k = none
    · rw [same k ⟨either, free, empty⟩]
    · simp only [not_or, Bool.not_eq_false] at free
      rw [free.1]
      cases h : s.raw.read k with
      | none => exact False.elim (free.2 h)
      | some => rfl
  have view : read g s.shape (restore s.raw s.held p) =
      read g s.shape (restore s.raw s.held q) := by
    funext k
    cases h : active g s.shape k with
    | false => rw [off _ _ _ _ h, off _ _ _ _ h]
    | true => rw [read, read, shared k (.inl h) (by simp [grant, h])]
  have shape : (finish g s p).shape = (finish g s q).shape := congrArg g.resolve view
  have raw : (finish g s p).raw = (finish g s q).raw := by
    apply Object.ext
    intro k
    cases h : active g s.shape k with
    | true =>
      rw [continuing _ _ _ _ h, continuing _ _ _ _ h]
      exact shared k (.inl h) (by simp [grant, h])
    | false =>
      cases after : active g (finish g s p).shape k with
      | false => rw [frozen _ _ _ _ h after, frozen _ _ _ _ h (shape ▸ after)]
      | true =>
        rw [entering _ _ _ _ h after, entering _ _ _ _ h (shape ▸ after), ← shape]
        cases v : grant g s (finish g s p).shape k with
        | some => rfl
        | none => rw [shared k (.inr after) v]
  have held : (finish g s p).held = (finish g s q).held := by
    simp only [finish] at shape ⊢
    rw [shape]
  change Memory.mk (finish g s p).raw (finish g s p).shape (finish g s p).held
    (seenF g s) (seenH g s) = _
  rw [raw, shape, held]
  rfl

#print axioms receives_read
#print axioms finish_iff

end Wave.StepWave.Integrated
