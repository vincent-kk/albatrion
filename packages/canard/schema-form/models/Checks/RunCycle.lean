import Wave.StepWave.Bounded
import Checks.Recurrence.Mutual

open Wave.StepWave

namespace Checks.RunCycle

open Checks.Recurrence Checks.Recurrence.Mutual
open Wave.Recurrence.Derived Wave.Recurrence.Settlement

-- Reuse the two readings instead of repeatedly traversing all prior waves.
private def advance (k : Nat) (s : State Nat) : State Nat :=
  let t := step (graph k) s
  let fields := (t.fields.write "x" (t.fields.read "x")).write "y" (t.fields.read "y")
  {t with fields}

private theorem advance_eq (k : Nat) (s : State Nat) :
    advance k s = step (graph k) s := by
  simp [advance]

-- This test is specific to the two formulas of Mutual.graph.
private def fixed (k : Nat) (s : State Nat) :=
  decide (s.last.read "x" = some [(graph k).read s.fields "y"] ∧
    s.last.read "y" = some [(graph k).read s.fields "x"])

def check (k p q x y budget : Nat) :=
  Bounded.search (advance k) (fixed k) (edit k p q x y) budget

variable (k p q x y : Nat)

private theorem reachable (n : Nat) :
    ∃ a b c d, run (graph k) (edit k p q x y) n = pair k a b c d := by
  induction n with
  | zero => exact ⟨p, q, x, y, reached k p q x y⟩
  | succ n ih =>
    obtain ⟨a, b, c, d, eq⟩ := ih
    rw [run, eq, pairStep]
    exact ⟨_, _, _, _, rfl⟩

theorem limit_iff :
    (∀ budget, check k p q x y budget = none) ↔
      Diverges (run (graph k) (edit k p q x y)) := by
  refine Bounded.all_limits_iff (advance k) (fixed k) (run (graph k) (edit k p q x y))
    (fun n => advance_eq k (run (graph k) (edit k p q x y) n)) ?_
  intro n
  obtain ⟨a, b, c, d, eq⟩ := reachable k p q x y n
  rw [run, eq, fixedPair, fixed, decide_eq_true_eq]
  change (some [some b] = some [some d] ∧ some [some a] = some [some c]) ↔ _
  simp [and_comm]

end Checks.RunCycle

-- An exhausted search is a process error, not evidence of divergence.
def main (args : List String) : IO UInt32 := do
  let [exampleName, raw] := args | return ← usage
  let some budget := raw.toNat? | return ← usage
  let check := Checks.RunCycle.check
  let result ← match exampleName with
    | "settle" => pure (check 0 0 0 1 0 budget)
    | "oscillate" => pure (check 0 0 0 1 2 budget)
    | "grow" => pure (check 1 0 0 1 0 budget)
    | _ => return ← usage
  match result with
  | some _ =>
    IO.println s!"Settled within {budget} waves."
    return 0
  | none =>
    IO.eprintln s!"Wave limit reached ({budget}). Settlement was not observed."
    return 1
where
  usage : IO UInt32 := do
    IO.eprintln "Usage: RunCycle.lean (settle|oscillate|grow) <wave-limit>"
    return 2
