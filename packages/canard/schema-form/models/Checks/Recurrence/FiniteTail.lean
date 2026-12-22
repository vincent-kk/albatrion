import Wave.Recurrence.Settlement.Laws

namespace Checks.Recurrence.FiniteTail

open Wave.Recurrence.Settlement

variable {X : Type}

private theorem repeat_index (n : Nat) (pool : List X) (size : pool.length = n)
    (u : Nat → X) (inside : ∀ i, i ≤ n → u i ∈ pool) :
    ∃ i j, i < j ∧ j ≤ n ∧ u i = u j := by
  classical
  induction n generalizing pool u with
  | zero =>
    have impossible := inside 0 (Nat.le_refl 0)
    simp [List.eq_nil_of_length_eq_zero size] at impossible
  | succ n ih =>
    by_cases hit : ∃ i, i ≤ n ∧ u 0 = u (i + 1)
    · obtain ⟨i, hi, eq⟩ := hit
      exact ⟨0, i+1, Nat.zero_lt_succ i, Nat.succ_le_succ hi, eq⟩
    have smaller : (pool.erase (u 0)).length = n := by
      rw [List.length_erase_of_mem (inside 0 (Nat.zero_le _)), size, Nat.add_sub_cancel]
    have rest (i : Nat) (hi : i ≤ n) : u (i + 1) ∈ pool.erase (u 0) := by
      have ne : u (i + 1) ≠ u 0 := fun h => hit ⟨i, hi, h.symm⟩
      exact (List.mem_erase_of_ne ne).mpr (inside _ (Nat.succ_le_succ hi))
    obtain ⟨i, j, lt, le, eq⟩ := ih _ smaller (fun i => u (i + 1)) rest
    exact ⟨i + 1, j + 1, Nat.succ_lt_succ lt, Nat.succ_le_succ le, eq⟩

-- After the first wave every full state belongs to a fixed finite list.
-- A repeated value at a single field is not sufficient for this argument.
theorem bound (states : Nat → X) (next : X → X)
    (wave : ∀ n, states (n + 1) = next (states n))
    (pool : List X) (inside : ∀ n, states (n + 1) ∈ pool) :
    states (pool.length + 1) = states pool.length ∨
    (Diverges states ∧ ∃ start period, 0 < start ∧ 1 < period ∧
      start + period ≤ pool.length + 1 ∧
      ∀ n, states (start + n + period) = states (start + n)) := by
  obtain ⟨i, j, lt, le, eq⟩ := repeat_index pool.length pool rfl
    (fun n => states (n+1)) (fun n _ => inside n)
  obtain ⟨p, hp⟩ := Nat.exists_eq_add_of_le lt
  have repeats (n : Nat) : states (i + 1 + n + (p + 1)) = states (i + 1 + n) := by
    induction n with
    | zero =>
      rw [show i + 1 + 0 + (p + 1) = j + 1 by omega]
      exact eq.symm
    | succ n ih =>
      rw [← Nat.add_assoc (i+1) n 1, Nat.add_right_comm _ 1 (p + 1), wave (i+1+n+(p+1)),
        wave (i+1+n), ih]
  by_cases fixed : states (i + 1 + 1) = states (i + 1)
  · left
    obtain ⟨k, h⟩ := Nat.exists_eq_add_of_le (Nat.le_trans lt le)
    rw [h, wave, stays states next wave fixed k, ← wave, fixed]
  · have d := oscillation states next wave (start := i + 1) (period := p + 1)
      (Nat.zero_lt_succ p) repeats fixed
    have positive : p ≠ 0 := by
      intro h
      subst p
      exact fixed (repeats 0)
    exact .inr ⟨d, i + 1, p + 1, Nat.zero_lt_succ i, by omega, by omega, repeats⟩

#print axioms repeat_index
#print axioms bound

end Checks.Recurrence.FiniteTail
