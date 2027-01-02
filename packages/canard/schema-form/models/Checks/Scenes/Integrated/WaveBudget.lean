import Checks.Recurrence.StructureBudget
import Checks.Scenes.Integrated.Growth
import Checks.Scenes.Integrated.ProtectedFeedback

open Wave.StepWave

namespace Checks.Scenes.WaveBudget

open Wave.Algebra Wave.Algebra.Value.Path Wave.Recurrence.Settlement
open Checks.Scenes.RecursiveGate.Unified
open Wave.Schema.Graph.Bounded

-- One occurrence per on field, including the first one.
def line : Nat → List Nat
  | 0 => []
  | n+1 => [n]

theorem cost (n : Nat) : inspect line (n+1) [n] = some 0 := by
  induction n with
  | zero => rfl
  | succ n ih => exact ih

theorem growth_threshold (n fuel : Nat) :
    inspect line fuel [(Wave.StepWave.Integrated.Changing.trace spec opened n).shape] =
      if n+1 ≤ fuel then some (fuel-(n+1)) else none := by
  rw [(Checks.Scenes.RecursiveGate.Unified.states n).1, threshold line _ _ _ (cost n)]

theorem every_limit (fuel : Nat) :
    inspect line fuel [(Wave.StepWave.Integrated.Changing.trace spec opened fuel).shape] = none ∧
    inspect line (fuel+1) [(Wave.StepWave.Integrated.Changing.trace spec opened fuel).shape] = some 0 := by
  simp [growth_threshold]

-- The two positions root and x stay bounded even on an infinite cycle.
theorem small_cycle :
    Diverges (Checks.Scenes.ProtectedFeedback.atWave true) ∧
    ∀ i, inspect line 2 [((Checks.Scenes.ProtectedFeedback.m.frame
      (Checks.Scenes.ProtectedFeedback.atWave true i).1.shape).keys.length - 1)] = some 0 :=
  ⟨Checks.Scenes.ProtectedFeedback.diverges,fun _ => rfl⟩

#print axioms cost
#print axioms growth_threshold
#print axioms every_limit
#print axioms small_cycle

end Checks.Scenes.WaveBudget
