import Checks.Recurrence.Mutual

namespace Checks.Scenes.GrowingCycle

open Wave.Recurrence.Derived Checks.Recurrence.Mutual

#guard (Lean.Json.parse (include_str "GrowingCycle.json")).toOption == some (schema 1)

variable (p q x y : Nat)

/-- A triggered edge can still write the value its target already has. -/
theorem settledAfterOne :
    step (graph 1) (run (graph 1) (edit 1 p q x y) 1) =
      run (graph 1) (edit 1 p q x y) 1 ↔
    (q = y ∨ x = y + 1) ∧ (p = x ∨ y = x + 1) := by
  rw [run, run, reached, pairStep, fixedPair]
  by_cases a : q = y <;> by_cases b : p = x <;> simp [a, b]

section
variable (moves : ¬ ((q = y ∨ x = y + 1) ∧ (p = x ∨ y = x + 1)))
include moves

-- At least one changed reading forces a strictly larger reading on the
-- opposite side in the next wave, even when both formulas fire together.
private theorem propagates (n : Nat) :
    ∃ a b c d, run (graph 1) (edit 1 p q x y) (n + 1) = pair 1 a b c d ∧
      ((a ≠ c ∧ d ≠ c + 1 ∧ n + 1 ≤ c) ∨
       (b ≠ d ∧ c ≠ d + 1 ∧ n + 1 ≤ d)) := by
  induction n with
  | zero =>
    rw [run, run, reached, pairStep]
    refine ⟨_, _, _, _, rfl, ?_⟩
    split <;> split <;> omega
  | succ n ih =>
    obtain ⟨a, b, c, d, eq, signal⟩ := ih
    rw [run, eq, pairStep]
    refine ⟨_, _, _, _, rfl, ?_⟩
    split <;> split <;> omega

private def largest (s : State Nat) :=
  max (((graph 1).read s.fields "x").getD 0) (((graph 1).read s.fields "y").getD 0)

/-- Lower bound for every wave, not just a growing subsequence. -/
theorem growth (n : Nat) :
    n ≤ largest (run (graph 1) (edit 1 p q x y) n) := by
  cases n with
  | zero => exact Nat.zero_le _
  | succ n =>
    obtain ⟨a, b, c, d, eq, h⟩ := propagates p q x y moves n
    rw [eq]
    change n + 1 ≤ max c d
    rcases h with h | h
    · exact Nat.le_trans h.2.2 (Nat.le_max_left _ _)
    · exact Nat.le_trans h.2.2 (Nat.le_max_right _ _)

/-- A repeated state would recur arbitrarily late, violating the lower bound. -/
theorem noRepeat (i j : Nat) (lt : i < j) :
    run (graph 1) (edit 1 p q x y) i ≠ run (graph 1) (edit 1 p q x y) j := by
  let s := run (graph 1) (edit 1 p q x y)
  obtain ⟨d, rfl⟩ := Nat.exists_eq_add_of_le (Nat.le_of_lt lt)
  intro eq
  have shift (n : Nat) : s (i + d + n) = s (i + n) := by
    induction n with
    | zero => exact eq.symm
    | succ n ih =>
      rw [← Nat.add_assoc, ← Nat.add_assoc]
      exact congrArg (fun t => step (graph 1) t) ih
  have again (m : Nat) : s (i + d * m) = s i := by
    induction m with
    | zero => rfl
    | succ m ih =>
      rw [Nat.mul_succ, Nat.add_comm (d * m), ← Nat.add_assoc, shift, ih]
  let m := largest (s i) + 1
  have bound : i + d * m ≤ largest (s (i + d * m)) := growth p q x y moves _
  rw [again] at bound
  have high : m ≤ d * m := Nat.le_mul_of_pos_left _ (by omega)
  omega

theorem neverFixed (n : Nat) :
    step (graph 1) (run (graph 1) (edit 1 p q x y) n) ≠ run (graph 1) (edit 1 p q x y) n :=
  Ne.symm (noRepeat p q x y moves n (n + 1) (Nat.lt_succ_self n))

end

theorem settlement_iff :
    (∃ n, step (graph 1) (run (graph 1) (edit 1 p q x y) n) =
      run (graph 1) (edit 1 p q x y) n) ↔
      (q = y ∨ x = y + 1) ∧ (p = x ∨ y = x + 1) := by
  constructor
  · rintro ⟨n, fixed⟩
    exact Decidable.byContradiction fun h => neverFixed p q x y h n fixed
  · exact fun h => ⟨1, (settledAfterOne p q x y).mpr h⟩

theorem examples (n : Nat) :
    let a := edit 1 0 2 1 2
    let b := edit 1 0 0 1 0
    step (graph 1) a ≠ a ∧
    step (graph 1) (step (graph 1) a) = step (graph 1) a ∧
    n ≤ largest (run (graph 1) b n) ∧
    step (graph 1) (run (graph 1) b n) ≠ run (graph 1) b n := by
  refine ⟨?_, (settledAfterOne 0 2 1 2).mpr (by decide),
    growth 0 0 1 0 (by decide) n, neverFixed 0 0 1 0 (by decide) n⟩
  rw [reached, Ne, fixedPair]
  decide

-- A at wave zero and B at wave one agree on the entire object.
theorem sameFields :
    let a := edit 1 0 2 1 2
    let b := step (graph 1) (edit 1 0 0 1 0)
    a.fields = b.fields ∧ a.last ≠ b.last ∧
    request (graph 1) a "x" = none ∧
    request (graph 1) b "x" = some (some (.number 3)) := by
  rw [reached, reached, pairStep]
  refine ⟨rfl, ?_, rfl, rfl⟩
  intro eq
  have h := congrArg (fun o => o.read "x") eq
  change some [some (2 : Nat)] = some [some 0] at h
  contradiction

#print axioms settledAfterOne
#print axioms growth
#print axioms noRepeat
#print axioms neverFixed
#print axioms settlement_iff
#print axioms examples
#print axioms sameFields

#eval IO.println (String.intercalate "\n" (header ++
  rows 1 "A. initial {x: 0, y: 2}" (load 0 2) 2 ++
  rows 1 "A. {x: 1, y: 2}" (edit 1 0 2 1 2) 2 ++
  rows 1 "B. initial {x: 0, y: 0}" (load 0 0) 2 ++
  rows 1 "B. {x: 1, y: 0}" (edit 1 0 0 1 0) 6))

end Checks.Scenes.GrowingCycle
