import Checks.Recurrence.Integrated.Orders

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence

variable {N X I J R : Type} {C : Channel N} [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (g : Plan N X I J C) (s : Memory N X I J C) (rows : List R) (sources : R → List String)

-- Only orders vary. Each wave still calculates from its own snapshot.
def schedule (order : Nat → List R) : Nat → Memory N X I J C
  | 0 => s
  | n + 1 => ordered g (schedule order n) sources (order n)

-- A criterion on one trajectory suffices even when a different
-- permutation may be chosen after every intermediate result.
theorem trajectories (bound : Nat) :
    (∀ order, (∀ i, rows.Perm (order i)) →
      ∀ n ≤ bound, schedule g s sources order n = run g s n) ↔
    ∀ i < bound, ∀ order, rows.Perm order →
      ordered g (run g s i) sources order = wave g (run g s i) := by
  constructor
  · intro all i h order perm
    have one := all (fun _ => order) (fun _ => perm)
    have eq := one (i+1) h
    rw [schedule, one i (Nat.le_of_lt h), run] at eq
    exact eq
  · intro each order perms n h
    induction n with
    | zero => rfl
    | succ n ih =>
      rw [schedule, ih (by omega), run, each n h _ (perms n)]

-- Testing every constant order for the complete prefix is equivalent
-- to testing every varying order. Comparing only endpoints is weaker.
theorem constant_iff (bound : Nat) :
    (∀ perm, rows.Perm perm →
      ∀ n ≤ bound, schedule g s sources (fun _ => perm) n = run g s n) ↔
    (∀ order, (∀ i, rows.Perm (order i)) →
      ∀ n ≤ bound, schedule g s sources order n = run g s n) := by
  constructor
  · intro all
    apply (trajectories _ _ _ _ _).mpr
    intro i h order perm
    have one := all order perm
    have eq := one (i+1) h
    rw [schedule, one i (Nat.le_of_lt h), run] at eq
    exact eq
  · exact fun all perm h => all (fun _ => perm) (fun _ => h)

-- A fixed state is quiet for every permutation. Only the finite
-- prefix before the first fixed point needs an order comparison.
theorem quiet_orders (layout : rows.flatMap sources = g.keys)
    (fixed : wave g s = s) (order : List R) :
    ordered g s sources order = s := by
  have prior : seenH g s = s.lastH := congrArg Memory.lastH fixed
  have skip (k : String) : request g s k = none := by
    rw [request, ← prior, onChange_same]
  have none (r : R) : issued g s sources r = [] := by
    simp [issued, skip]
  have no (ks : List R) : ks.flatMap (issued g s sources) = [] := by simp [none]
  have same : ordered g s sources order = ordered g s sources rows := by
    rw [ordered, ordered, no, no]
  exact same.trans ((reference _ _ _ _ layout).trans fixed)

theorem after_fixed (layout : rows.flatMap sources = g.keys) (n : Nat)
    (fixed : wave g (run g s n) = run g s n)
    (same : ∀ i < n, ∀ order, rows.Perm order →
      ordered g (run g s i) sources order = wave g (run g s i))
    (order : Nat → List R) (allowed : ∀ i, rows.Perm (order i)) (m : Nat) :
    schedule g s sources order m = run g s m := by
  apply (trajectories g s rows sources m).mpr _ order allowed m (Nat.le_refl _)
  intro i _ perm h
  by_cases early : i < n
  · exact same _ early _ h
  obtain ⟨k, rfl⟩ := Nat.exists_eq_add_of_le (Nat.le_of_not_gt early)
  rw [Settlement.stays (fun j => run g s j) (fun t => wave g t) (fun _ => rfl)
    (n := n) fixed k, fixed, quiet_orders _ _ _ _ layout fixed _]

#print axioms trajectories
#print axioms constant_iff
#print axioms quiet_orders
#print axioms after_fixed

end Wave.StepWave.Integrated
