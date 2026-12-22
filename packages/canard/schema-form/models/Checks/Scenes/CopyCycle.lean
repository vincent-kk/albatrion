import Checks.Recurrence.Mutual

namespace Checks.Scenes.CopyCycle

open Wave.Recurrence.Derived Checks.Recurrence.Mutual

#guard (Lean.Json.parse (include_str "CopyCycle.json")).toOption == some (schema 0)

variable (p q x y : Nat)

/-- With at most one changed coordinate, or two equal new values, the
    second wave is already fixed, including the subscription history. -/
theorem settles (h : p = x ∨ q = y ∨ x = y) :
    step (graph 0) (run (graph 0) (edit 0 p q x y) 2) =
      run (graph 0) (edit 0 p q x y) 2 := by
  rw [reached, run, run, run, pairStep, pairStep, fixedPair]
  by_cases a : p = x <;> by_cases b : q = y <;> simp [a, b] at h ⊢
  all_goals simp [h]

theorem oneChange :
    let s := edit 0 0 0 1 0
    let t := step (graph 0) s
    let u := step (graph 0) t
    t ≠ s ∧ u ≠ t ∧ t.fields = u.fields ∧
    u = pair 0 1 1 1 1 ∧ step (graph 0) u = u := by
  refine ⟨?_, ?_, ?_, ?_, settles 0 0 1 0 (.inr (.inl rfl))⟩
  · rw [reached, Ne, fixedPair]
    decide
  · rw [reached, pairStep, Ne, fixedPair]
    decide
  · rw [reached, pairStep, pairStep]
    rfl
  · rw [reached, pairStep, pairStep]
    rfl

#print axioms settles
#print axioms oneChange

section
variable (hx : p ≠ x) (hy : q ≠ y) (diff : x ≠ y)
include hx hy diff

-- The edit still has the old history. From wave one, even the histories alternate.
private theorem alternates (n : Nat) :
    run (graph 0) (edit 0 p q x y) (n + 1) = pair 0 x y y x ∨
    run (graph 0) (edit 0 p q x y) (n + 1) = pair 0 y x x y := by
  induction n with
  | zero =>
    left
    rw [run, run, reached, pairStep]
    simp [hx, hy]
  | succ n ih =>
    rw [run]
    rcases ih with h | h <;> rw [h, pairStep] <;> simp [diff, Ne.symm diff]

theorem periodTwo (n : Nat) :
    run (graph 0) (edit 0 p q x y) (n + 3) = run (graph 0) (edit 0 p q x y) (n + 1) := by
  rw [run, run]
  rcases alternates p q x y hx hy diff n with h | h <;>
    rw [h, pairStep, pairStep] <;> simp [diff, Ne.symm diff]

theorem neverFixed (n : Nat) :
    step (graph 0) (run (graph 0) (edit 0 p q x y) n) ≠ run (graph 0) (edit 0 p q x y) n := by
  cases n with
  | zero => rw [run, reached, Ne, fixedPair]; exact fun h => hx h.1
  | succ n =>
    rcases alternates p q x y hx hy diff n with h | h <;>
      rw [h, Ne, fixedPair] <;> simp [diff, Ne.symm diff]

end

/-- Exact criterion for all natural-number pairs after one atomic overwrite. -/
theorem settlement_iff :
    (∃ n, step (graph 0) (run (graph 0) (edit 0 p q x y) n) =
      run (graph 0) (edit 0 p q x y) n) ↔ p = x ∨ q = y ∨ x = y := by
  constructor
  · rintro ⟨n, fixed⟩
    by_cases hx : p = x
    · exact .inl hx
    by_cases hy : q = y
    · exact .inr (.inl hy)
    exact .inr (.inr (Decidable.byContradiction fun diff =>
      neverFixed p q x y hx hy diff n fixed))
  · exact fun h => ⟨2, settles p q x y h⟩

theorem exampleCycle (n : Nat) :
    let s := edit 0 0 0 1 2
    step (graph 0) (run (graph 0) s n) ≠ run (graph 0) s n ∧
    run (graph 0) s (n + 3) = run (graph 0) s (n + 1) :=
  ⟨neverFixed 0 0 1 2 (by decide) (by decide) (by decide) n,
   periodTwo 0 0 1 2 (by decide) (by decide) (by decide) n⟩

#print axioms periodTwo
#print axioms neverFixed
#print axioms settlement_iff
#print axioms exampleCycle

#eval IO.println (String.intercalate "\n" (header ++
  rows 0 "initial {x: 0, y: 0}" (load 0 0) 2 ++
  rows 0 "A. {x: 1, y: 0}" (edit 0 0 0 1 0) 3 ++
  rows 0 "B. {x: 1, y: 1}" (edit 0 0 0 1 1) 2 ++
  rows 0 "C. {x: 1, y: 2}" (edit 0 0 0 1 2) 4))

end Checks.Scenes.CopyCycle
