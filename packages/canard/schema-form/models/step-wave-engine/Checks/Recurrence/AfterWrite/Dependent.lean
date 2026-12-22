import Checks.Recurrence.Fragments.Request
import Wave.Recurrence.Settlement.Laws

namespace Checks.Recurrence.AfterWrite.Dependent

open Wave.Algebra Wave.Recurrence Wave.Recurrence.Settlement

-- A continuously active numeric target sees the declaration and inputs
-- selected by the other fields at the start of this calculation. Those
-- fields evolve independently of this target. There is no competing write.
variable {X A N : Type} [DecidableEq A] (base : Nat → X)
  (observe : X → A) (eval : A → Option N) (field : Nat → Option N × Option A)
  (update : ∀ n, field (n + 1) =
    let now := observe (base n)
    let request := answer eval (field n).2 now ((field n).1.map Value.number)
    (request.getD (field n).1, some now))

include update

theorem fixed_iff (n : Nat) :
    (base (n + 1), field (n + 1)) = (base n, field n) ↔
      base (n + 1) = base n ∧ (field n).2 = some (observe (base n)) := by
  rw [Prod.mk.injEq, update]
  refine and_congr_right fun _ => ⟨fun h => (congrArg Prod.snd h).symm, fun h => ?_⟩
  apply Prod.ext <;> simp [h, answer]

variable (up : X → X) (wave : ∀ n, base (n + 1) = up (base n))
include wave

-- Even if the inputs or the declaration changed at every earlier wave,
-- the last observation catches up in at most one more transition.
theorem after_base {n : Nat} (fixed : base (n + 1) = base n) :
    (base (n + 2), field (n + 2)) = (base (n + 1), field (n + 1)) := by
  apply (fixed_iff base observe eval field update (n + 1)).mpr
  constructor
  · exact (wave (n + 1)).trans ((congrArg up fixed).trans (wave n).symm)
  · rw [update, fixed]

theorem divergence_iff :
    Diverges (fun n => (base n, field n)) ↔ Diverges base := by
  exact ⟨fun d n h => d (n + 1) (after_base base observe eval field update up wave h),
    fun d n h => d n (congrArg Prod.fst h)⟩

#print axioms fixed_iff
#print axioms after_base
#print axioms divergence_iff

end Checks.Recurrence.AfterWrite.Dependent
