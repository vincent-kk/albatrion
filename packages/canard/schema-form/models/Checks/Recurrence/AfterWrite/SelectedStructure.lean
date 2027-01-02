import Checks.Recurrence.AfterWrite.Selected
import Checks.Recurrence.AfterWrite.Mask

namespace Checks.Recurrence.AfterWrite.Selected

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence

-- X is the complete structural choice on this fixed set of sibling
-- positions. It determines the active flags and each reading rule.
-- The resolver can use the old structure captured in its environment.
variable {N I J X : Type} [DecidableEq N] [DecidableEq I] [DecidableEq J]
  (shape : X) (live : X → String → Bool) (rule : X → String → Interpretation N)
  (resolve : Fields N → X)
  (raw : Fields N) (held : String → Bool)
  (keys : List String)
  (formula : String → Option I) (expr : String → I → Formula N)
  (handler : String → Option J)
  (body : String → J → Option N → Inject.RootValue N → Inject.Ordered.Batch N)
  (lastF : String → Option (I × List (Option N)))
  (lastH : String → Option (J × Option N))

-- Entry handling may use the entire protected proposal. The result
-- applies to every choice of entry original and entry protection.
-- Other keys continue or freeze by Lifecycle.update.
theorem structure_iff
    (entry : Fields N → X → String → Option (Value N))
    (hold : Fields N → X → String → Bool)
    (support : ∀ k, live shape k = false → held k = false) :
    let read := fun k => observedNumber (rule shape k) (live shape k) (raw.read k)
    let seenF := fun k => (formula k).map fun i => (i, (expr k i).readings read)
    let seenH := fun k => (handler k).map fun j => (j, read k)
    let fields := propose (rule shape) (live shape) raw keys formula expr handler body lastF lastH
    let check := fun proposed =>
      let view := restore raw held proposed
      let next := resolve view
      let keep := fun k =>
        if live next k then
          if live shape k then held k else hold view next k
        else false
      let value := fun k =>
        if !live shape k && live next k then entry view next k
        else Lifecycle.update (rule next k) (live shape k) (live next k)
          none (raw.read k) (view.read k)
      next = shape ∧ (∀ k, value k = raw.read k) ∧ (∀ k, keep k = held k)
    (check fields ∧ keys.map seenF = keys.map lastF ∧ keys.map seenH = keys.map lastH) ↔
    resolve raw = shape ∧ (∀ k ∈ keys, lastF k = seenF k) ∧ (∀ k ∈ keys, lastH k = seenH k) := by
  intro read seenF seenH fields check
  refine Iff.trans (reduce (rule shape) (live shape) raw keys formula expr handler body
    lastF lastH check) (and_congr_left' ?_)
  unfold check
  dsimp only
  rw [Mask.self]
  refine ⟨And.left, fun h => ?_⟩
  rw [h]
  refine ⟨rfl, fun k => ?_, fun k => ?_⟩
  · cases e : live shape k <;> rfl
  · cases e : live shape k with
    | true => rfl
    | false => exact (support k e).symm

#print axioms structure_iff

end Checks.Recurrence.AfterWrite.Selected
