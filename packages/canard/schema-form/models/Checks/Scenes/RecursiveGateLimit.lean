import Checks.Scenes.RecursiveGate
import Wave.Schema.Graph.Bounded

namespace Checks.Scenes.RecursiveGate

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema.Graph

-- Enumerate only direct children. There is no recursive call here.
def visit (x : Bool × Raw) :=
  [Step.key "on", Step.key "next"].filterMap (children x).read

theorem covers (x y : Bool × Raw) :
    y ∈ visit x ↔ ∃ k, (children x).read k = some y := by
  rw [visit, List.mem_filterMap]
  constructor
  · rintro ⟨k, _, edge⟩
    exact ⟨k, edge⟩
  · rintro ⟨k, edge⟩
    refine ⟨k, ?_, edge⟩
    cases k with
    | index i => simp [children] at edge
    | key name =>
      by_cases on : name = "on"
      · simp [on]
      by_cases child : name = "next"
      · simp [child]
      simp [children, on, child] at edge

theorem cost (n : Nat) :
    Bounded.inspect visit (2 * (n + 1)) [(true, chain n)] = some 0 := by
  induction n with
  | zero => rfl
  | succ n ih =>
    have step : visit (true, chain (n + 1)) = [(false, one), (true, chain n)] := by
      simp [visit, children, chain_on, chain_next,
        show enabled (chain (n + 1)) = true from rfl]
    rw [show 2 * (n + 1 + 1) = 2 * (n + 1) + 1 + 1 by omega, Bounded.inspect, step]
    exact ih

theorem budget (n b : Nat) :
    Bounded.inspect visit b [(true, chain n)] =
      if 2 * (n + 1) ≤ b then some (b - 2 * (n + 1)) else none :=
  Bounded.threshold visit _ _ _ (cost n)

-- Every choice of one uniform cutoff eventually interrupts this run
-- even though none of the individual evaluations is infinite.
theorem no_common_limit (b : Nat) :
    FiniteBelow children (true, chain b) ∧ Bounded.inspect visit b [(true, chain b)] = none := by
  exact ⟨each_finite _, by rw [budget, ite_eq_right (by omega)]⟩

#print axioms covers
#print axioms cost
#print axioms budget
#print axioms no_common_limit

-- Inspect concrete budgets around the endpoint, never search unboundedly.
#eval IO.println <| Id.run do
  let cell := fun n b =>
    match Bounded.inspect visit b [(true, chain n)] with
    | none => "limit"
    | some left => toString left
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let budgets := [1, 2, 4, 8]
  let head := "rows before evaluation" :: budgets.map toString
  let mut table := [row head, row (head.map fun _ => "---")]
  for n in List.range 5 do
    table := table ++ [row (toString n :: budgets.map (cell n))]
  return String.intercalate "\n" table

end Checks.Scenes.RecursiveGate
