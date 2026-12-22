import Checks.Recurrence.Integrated.Changing.Search
import Checks.Recurrence.Integrated.Rest

namespace Wave.StepWave.Integrated.Changing

open Wave.Schema.Controls Wave.StepWave.Bounded

variable {N X I J : Type} {C : Channel N} (f : Plan N X I J C) (s : Memory N X I J C)

theorem initial_eq (input : Fields N) :
    start (fun _ => f) f input = initial f input := rfl

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

-- The structure, readings and declarations may change. Only the
-- specification that interprets them is fixed.
theorem wave_eq : step (fun _ => f) s = wave f s :=
  same_frame (fun _ => f) s (proposal f s) rfl

theorem run_eq (n : Nat) : trace (fun _ => f) s n = run f s n := by
  induction n with
  | zero => rfl
  | succ n ih => rw [trace, wave_eq, ih, run]

theorem search_eq [DecidableEq X] (ok : valid f s) (budget : Nat) :
    searchFrom (fun _ => f) s f.keys budget =
      search (fun t => wave f t) (fun t => stable f t) s budget := by
  have same (t : Memory N X I J C) : check (fun _ => f) (t, f.keys) = stable f t := by
    simp [check, stable, List.all_append]
  induction budget generalizing s with
  | zero =>
    rw [searchFrom, search, search, same]
    split <;> rfl
  | succ b ih =>
    rw [searchFrom, search, search, same]
    split
    · rfl
    · change searchFrom (fun _ => f) (step (fun _ => f) s) f.keys b = _
      rw [wave_eq, ih _ (next_valid _ _)]

-- The same lossless representation at rest applies to changing
-- candidate sets. No previous frame is needed after settlement.
theorem recovered (g : X → Plan N X I J C) (eq : step g s = s) :
    let t := resume (g s.shape) s.raw s.shape
    t = {s with held := fun _ => false} ∧ step g t = t := by
  have h := (fixed g s).mp eq
  intro t
  have same : t = {s with held := fun _ => false} := recover _ _ h
  refine ⟨same, ?_⟩
  rw [same, fixed]
  exact release _ _ h

#print axioms initial_eq
#print axioms wave_eq
#print axioms run_eq
#print axioms search_eq
#print axioms recovered

end Wave.StepWave.Integrated.Changing
