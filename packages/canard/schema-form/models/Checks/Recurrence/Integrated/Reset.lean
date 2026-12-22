import Checks.Recurrence.Integrated.Settlement
import Wave.Schema.Lifecycle.Reset.Laws

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Wave.Schema.Lifecycle Wave.Recurrence.Settlement
open Wave.StepWave.Bounded

variable {N X I J : Type} {C : Channel N} [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] [DecidableEq X]
    (g : Plan N X I J C) (s : Memory N X I J C)

-- Every successful finite search returns the entire state at its
-- budget. Once a fixed point has been reached that state is constant.
theorem success (ok : valid g s) (budget : Nat) (result : Memory N X I J C)
    (found : search (fun t => wave g t) (fun t => stable g t) s budget = some result) :
    result = run g s budget ∧ wave g result = result := by
  have suffix (t : Memory N X I J C) (m : Nat) : run g (wave g t) m = run g t (m+1) := by
    induction m with
    | zero => rfl
    | succ m ih => exact congrArg (fun a => wave g a) ih
  induction budget generalizing s with
  | zero =>
    rw [search] at found
    split at found
    · rename_i yes
      cases found
      exact ⟨rfl, (test _ _ ok).mp yes⟩
    · contradiction
  | succ b ih =>
    rw [search] at found
    split at found
    · rename_i yes
      cases found
      have fixed := (test _ _ ok).mp yes
      have still := stays (fun i => run g result i) (fun a => wave g a) (fun _ => rfl)
        (n := 0) fixed (b+1)
      rw [Nat.zero_add] at still
      exact ⟨still.symm, fixed⟩
    · obtain ⟨eq, fixed⟩ := ih _ (next_valid _ _) found
      exact ⟨eq.trans (suffix _ _), fixed⟩

-- The same initial object can be replayed with a different finite
-- budget. A smaller limit may fail. Two successes must agree.
theorem budgets (ok : valid g s) (a b : Nat) (x y : Memory N X I J C)
    (first : search (fun t => wave g t) (fun t => stable g t) s a = some x)
    (second : search (fun t => wave g t) (fun t => stable g t) s b = some y) :
    x = y := by
  obtain ⟨rfl, fx⟩ := success g s ok a x first
  obtain ⟨rfl, fy⟩ := success g s ok b y second
  have ex := stays (fun i => run g s i) (fun t => wave g t) (fun _ => rfl) (n := a) fx b
  have ey := stays (fun i => run g s i) (fun t => wave g t) (fun _ => rfl) (n := b) fy a
  rw [Nat.add_comm] at ex
  exact ex.symm.trans ey

-- No extra reset member in a wave. The existing form retains the
-- baseline outside settlement and rebuilds all observations.
theorem replay (input : Fields N) (ops : List (Memory N X I J C → Memory N X I J C)) :
    let build := fun raw => initial g (Value.fields raw)
    let start := Form.beginWith build (some (.object input))
    let fresh := Form.reset build (ops.foldl Form.change start)
    (∀ n, run g fresh.current n = run g start.current n) ∧
    (∀ budget, search (fun t => wave g t) (fun t => stable g t) fresh.current budget =
      search (fun t => wave g t) (fun t => stable g t) start.current budget) := by
  intro build start fresh
  have same : fresh = start := Form.reset_after_changes build _ ops
  rw [same]
  exact ⟨fun _ => rfl, fun _ => rfl⟩

#print axioms success
#print axioms budgets
#print axioms replay

end Wave.StepWave.Integrated
