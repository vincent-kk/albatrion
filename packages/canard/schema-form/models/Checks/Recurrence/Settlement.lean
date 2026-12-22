import Wave.Recurrence.Settlement.Laws
import Checks.RunCycle
import Checks.Scenes.CopyCycle
import Checks.Scenes.GrowingCycle

open Wave.StepWave

namespace Checks.Recurrence.Settlement

open Wave.Recurrence.Derived Wave.Recurrence.Settlement
open Checks.Recurrence.Mutual

#print axioms Settles
#print axioms Diverges
#print axioms diverges_iff
#print axioms Wave.Recurrence.Settlement.cases
#print axioms stays
#print axioms oscillation

theorem copying : Settles (run (graph 0) (edit 0 0 0 1 0)) :=
  ⟨2, Checks.Scenes.CopyCycle.settles 0 0 1 0 (.inr (.inl rfl))⟩

theorem oscillating : Diverges (run (graph 0) (edit 0 0 0 1 2)) := by
  apply oscillation _ (fun s => step (graph 0) s) (fun _ => rfl)
    (start := 1) (period := 2) (by decide)
  · intro n
    rw [Nat.add_comm 1 n]
    exact (Checks.Scenes.CopyCycle.exampleCycle n).2
  · rw [run, run, run, reached, pairStep, Ne, fixedPair]
    decide

theorem growing : Diverges (run (graph 1) (edit 1 0 0 1 0)) :=
  fun n => (Checks.Scenes.GrowingCycle.examples n).2.2.2

#print axioms copying
#print axioms oscillating
#print axioms growing

#print axioms Checks.RunCycle.limit_iff

-- Include the boundary state. A short budget can reject a settling edit.
#guard (Checks.RunCycle.check 0 0 0 0 0 0).isSome
#guard (Checks.RunCycle.check 0 0 0 1 0 1).isNone
#guard (Checks.RunCycle.check 0 0 0 1 0 2).isSome
#guard (Checks.RunCycle.check 0 0 0 1 2 8).isNone
#guard (Checks.RunCycle.check 1 0 0 1 0 8).isNone

end Checks.Recurrence.Settlement
