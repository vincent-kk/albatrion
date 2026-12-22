import Checks.Recurrence.Activity.Conditional
import Checks.Recurrence.FiniteTail

namespace Checks.Recurrence.Activity.Conditional

open Wave.Schema.Declarations.Conditional
open Wave.Recurrence.Settlement

variable {K C D : Type}

-- This finite cover is a proof witness. It need not be minimal or
-- generated in an implementation. Tests may be correlated.
theorem alternatives (part : Part C D) :
    ∃ options : List (List D), ∀ sample, select sample part ∈ options := by
  induction part with
  | sites ds => exact ⟨[ds], fun _ => List.mem_cons_self⟩
  | both a b ha hb =>
    obtain ⟨left, l⟩ := ha
    obtain ⟨right, r⟩ := hb
    refine ⟨left.flatMap (fun xs => right.map (xs ++ ·)), ?_⟩
    intro sample
    exact List.mem_flatMap.mpr ⟨_, l sample, List.mem_map.mpr ⟨_, r sample, rfl⟩⟩
  | choose c a b ha hb =>
    obtain ⟨left, l⟩ := ha
    obtain ⟨right, r⟩ := hb
    refine ⟨left ++ right, fun sample => List.mem_append.mpr ?_⟩
    rw [select]
    split
    · exact Or.inl (l sample)
    · exact Or.inr (r sample)

-- All coordinates not represented in keys have the same empty list.
-- The cover tracks the full assignment, not one observable projection.
theorem assignments (tree : K → Part C D) (keys : List K) :
    ∃ pool : List (K → List D), ∀ sample : C → Bool, ∃ s ∈ pool,
      (∀ k ∈ keys, s k = select sample (tree k)) ∧ ∀ k, k ∉ keys → s k = [] := by
  classical
  induction keys with
  | nil => exact ⟨[fun _ => []], fun _ => ⟨_, List.mem_cons_self, by simp⟩⟩
  | cons k keys ih =>
    obtain ⟨pool, covered⟩ := ih
    obtain ⟨options, has⟩ := alternatives (tree k)
    refine ⟨pool.flatMap (fun s => options.map fun ds j => if j = k then ds else s j), ?_⟩
    intro sample
    obtain ⟨s, member, inside, outside⟩ := covered sample
    refine ⟨fun j => if j = k then select sample (tree k) else s j,
      List.mem_flatMap.mpr ⟨s, member, List.mem_map.mpr ⟨_, has sample, rfl⟩⟩, ?_, ?_⟩
    · intro j hj
      by_cases h : j = k
      · simp [h]
      · simp only [h, ite_false, inside j ((List.mem_cons.mp hj).resolve_left h)]
    · intro j hj
      simp only [List.mem_cons, not_or] at hj
      simp only [hj.1, ite_false, outside j hj.2]

-- One bound works for every starting assignment and every deterministic
-- test reader. Neither structural convergence nor a small bound follows.
theorem finite_or_periodic (tree : K → Part C D) (keys : List K)
    (outside : ∀ k, k ∉ keys → tree k = .sites []) :
    ∃ bound : Nat, ∀ (sample : (K → List D) → C → Bool) (states : Nat → K → List D),
      (∀ n k, states (n + 1) k = select (sample (states n)) (tree k)) →
      states (bound + 1) = states bound ∨
        (Diverges states ∧ ∃ start period, 0 < start ∧ 1 < period ∧
          start + period ≤ bound + 1 ∧
          ∀ n, states (start + n + period) = states (start + n)) := by
  obtain ⟨pool, covered⟩ := assignments tree keys
  refine ⟨pool.length, ?_⟩
  intro sample states wave
  apply Checks.Recurrence.FiniteTail.bound states
    (fun s k => select (sample s) (tree k)) (fun n => funext (wave n)) pool
  intro n
  obtain ⟨s, mem, eq, empty⟩ := covered (sample (states n))
  have same : states (n + 1) = s := by
    funext k
    rw [wave]
    by_cases h : k ∈ keys
    · exact (eq k h).symm
    · rw [empty k h, outside k h, select]
  rw [same]
  exact mem

#print axioms alternatives
#print axioms assignments
#print axioms finite_or_periodic

end Checks.Recurrence.Activity.Conditional
