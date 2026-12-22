import Checks.Recurrence.Integrated.Impact

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence

variable {N X I J : Type} {C : Channel N} (g : Plan N X I J C) (s : Memory N X I J C)

-- No protected deletion sentinel is needed in reachable states.
def backed : Prop := ∀ k, s.held k = true → (s.raw.read k).isSome = true

theorem external_backed (before : String → Bool) (old proposed : Fields N) (next : X)
    (lastF : String → Option (I × List (Option C.Input))) (lastH : String → Option (J × Option C.Input)) :
    backed (external g before old proposed next lastF lastH) := by
  intro k h
  generalize a : external g before old proposed next lastF lastH = t at *
  have yes : (read g next t.raw k).isSome = true := by
    subst t
    exact (Bool.and_eq_true _ _ |>.mp h).2
  cases h : t.raw.read k with
  | some => rfl
  | none => simp [read, Lifecycle.observe, Field.read, h] at yes

theorem finish_backed (old : backed s) (p : Fields N) : backed (finish g s p) := by
  intro k hit
  have on : active g (finish g s p).shape k = true := (Bool.and_eq_true _ _ |>.mp hit).1
  have keep : (if active g s.shape k then s.held k else
      (grant g s (finish g s p).shape k).isSome) = true := (Bool.and_eq_true _ _ |>.mp hit).2
  cases a : active g s.shape k with
  | true =>
    simp [a] at keep
    obtain ⟨v, e⟩ := Option.isSome_iff_exists.mp (old k keep)
    rw [holds g s p k a keep v e]
    rfl
  | false =>
    simp [a] at keep
    obtain ⟨v, e⟩ := Option.isSome_iff_exists.mp keep
    rw [entering g s p k a on, e]
    rfl

theorem run_backed [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (old : backed s) (n : Nat) : backed (run g s n) := by
  induction n with
  | zero => exact old
  | succ n ih => exact finish_backed _ _ ih _

theorem receives_iff (old : backed s) (ok : valid g s) (x : X) (k : String) :
    receives g s x k ↔
      if active g s.shape k then s.held k = false
      else active g x k = true ∧ grant g s x k = none := by
  cases a : active g s.shape k with
  | false => simp [receives, a, ok.1 k a]
  | true =>
    cases b : s.held k with
    | false => simp [receives, a, b, grant]
    | true =>
      obtain ⟨v, e⟩ := Option.isSome_iff_exists.mp (old k b)
      simp [receives, a, b, e]

-- A new input discards the previous mask without discarding
-- observations. The previous mask cannot influence a later edit.
theorem edit_mask (held : String → Bool) (p : Fields N) :
    edit g {s with held} p = edit g s p := rfl

#print axioms external_backed
#print axioms finish_backed
#print axioms run_backed
#print axioms receives_iff
#print axioms edit_mask

end Wave.StepWave.Integrated
