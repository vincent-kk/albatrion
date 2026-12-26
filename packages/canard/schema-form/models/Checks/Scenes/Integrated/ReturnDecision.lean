import Checks.Scenes.Integrated.ReturnNotice
import Checks.Recurrence.Integrated.Changing.Decisions

open Wave.StepWave

namespace Checks.Scenes.ReturnNotice

open Wave.Algebra Checks.Recurrence Wave.StepWave.Integrated
open Wave.StepWave.Integrated.Changing.Decisions

def decisions (s : State Nat Unit Unit Empty) := pack (fun _ => spec) s spec.keys

theorem same_raw : before.raw = first.raw := by
  have noRequest : proposal spec first = first.raw := rfl
  change (finish spec first (proposal spec first)).raw = first.raw
  rw [noRequest]
  apply Object.ext
  intro k
  cases h : active spec first.shape k with
  | false => exact frozen _ _ _ _ h h
  | true => rw [continuing _ _ _ _ h, AfterWrite.Mask.self]

theorem same_protection : before.held = first.held := by
  funext k
  change (active spec first.shape k && if active spec first.shape k then first.held k
    else (grant spec first first.shape k).isSome) = first.held k
  cases h : active spec first.shape k with
  | false => exact ((initial_valid spec input).1 k h).symm
  | true => simp

theorem silent_choices (k : String) :
    (decisions first).fireF k = false ∧ (decisions before).fireF k = false ∧
    (decisions first).fireH k = false ∧ (decisions before).fireH k = false := by
  by_cases mem : k ∈ spec.keys
  · change k ∈ ["source", "twice"] at mem
    simp at mem
    rcases mem with rfl | rfl <;> exact ⟨rfl, rfl, rfl, rfl⟩
  · have a := finite (fun _ => spec) first spec.keys k mem
    have b := finite (fun _ => spec) before spec.keys k mem
    exact ⟨a.1, b.1, a.2, b.2⟩

-- Erasing just the agreement bit would identify the initial state
-- with the first fixed state, although all firing flags are false.
theorem necessary :
    {decisions first with same := true} = decisions before ∧
      (decisions first).same = false ∧ (decisions before).same = true ∧
      wave spec first ≠ first ∧ wave spec before = before := by
  have f : (decisions first).fireF = (decisions before).fireF := by
    funext k
    exact (silent_choices k).1.trans (silent_choices k).2.1.symm
  have h : (decisions first).fireH = (decisions before).fireH := by
    funext k
    exact (silent_choices k).2.2.1.trans (silent_choices k).2.2.2.symm
  refine ⟨?_, rfl, rfl, fixed.1, fixed.2.1⟩
  change Packet.mk first.raw () first.held (decisions first).fireF (decisions first).fireH true =
    Packet.mk before.raw () before.held (decisions before).fireF (decisions before).fireH true
  rw [same_raw, same_protection, f, h]

#print axioms same_raw
#print axioms same_protection
#print axioms silent_choices
#print axioms necessary

end Checks.Scenes.ReturnNotice
