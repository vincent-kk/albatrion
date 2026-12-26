import Checks.Recurrence.Integrated.Settlement

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence

variable {N X I J : Type} {C : Channel N} [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (g : Plan N X I J C) (s : Memory N X I J C)

theorem untouched (k : String) (out : k ∉ g.keys) (n : Nat) :
    (run g s n).raw.read k = s.raw.read k := by
  induction n with
  | zero => rfl
  | succ n ih =>
    rw [run, wave, finish, replace_at, ite_eq_right out]
    exact ih

-- The finite projection is sufficient inside one settlement, even
-- when the input has extra stored keys. Across edits this need not hold.
def snapshot :=
  (s.shape, g.keys.map fun k => (s.raw.read k, s.held k, s.lastF k, s.lastH k))

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem same_iff (t : Memory N X I J C) (va : valid g s) (vb : valid g t)
    (out : ∀ k, k ∉ g.keys → s.raw.read k = t.raw.read k) :
    s = t ↔ snapshot g s = snapshot g t := by
  refine ⟨congrArg (snapshot g), ?_⟩
  simp only [snapshot, Prod.mk.injEq, List.map_eq_map_iff]
  rintro ⟨shape, hit⟩
  have each (k : String) :
      s.raw.read k = t.raw.read k ∧
      s.held k = t.held k ∧
      s.lastF k = t.lastF k ∧
      s.lastH k = t.lastH k := by
    by_cases mem : k ∈ g.keys
    · exact hit k mem
    have off (x : X) : active g x k = false := by simp [active, mem]
    rw [out k mem, va.1 k (off _), vb.1 k (off _),
      (va.2 k mem).1, (vb.2 k mem).1, (va.2 k mem).2, (vb.2 k mem).2]
    exact ⟨rfl, rfl, rfl, rfl⟩
  have raw := Object.ext (fun k => (each k).1)
  have mask := funext fun k => (each k).2.1
  have f := funext fun k => (each k).2.2.1
  have h := funext fun k => (each k).2.2.2
  change Memory.mk s.raw s.shape s.held
    s.lastF s.lastH = _
  rw [raw, shape, mask, f, h]

theorem same_run_iff (ok : valid g s) (a b : Nat) :
    run g s a = run g s b ↔ snapshot g (run g s a) = snapshot g (run g s b) := by
  apply same_iff _ _ _ (valid_run _ _ ok a) (valid_run _ _ ok b)
  intro k mem
  rw [untouched _ _ _ mem, untouched _ _ _ mem]

-- A repeated full state propagates. Adjacent inequality at the
-- beginning of a repeating segment excludes every fixed point.
theorem cycle (ok : valid g s) (a p : Nat) (positive : 0 < p)
    (repeatAt : snapshot g (run g s (a+p)) = snapshot g (run g s a))
    (moves : snapshot g (run g s (a+1)) ≠ snapshot g (run g s a)) :
    Settlement.Diverges (fun i => run g s i) ∧
      ∀ n, run g s (a+n+p) = run g s (a+n) := by
  have periodic (n : Nat) : run g s (a+n+p) = run g s (a+n) := by
    induction n with
    | zero => exact (same_run_iff g s ok _ _).mpr repeatAt
    | succ n ih =>
      rw [Nat.add_succ, Nat.succ_add]
      exact congrArg (fun t => wave g t) ih
  refine ⟨?_, periodic⟩
  exact Settlement.oscillation (fun i => run g s i) (fun t => wave g t)
    (fun _ => rfl) positive periodic (fun eq => moves (congrArg (snapshot g) eq))

#print axioms cycle
#print axioms same_iff
#print axioms untouched
#print axioms same_run_iff

end Wave.StepWave.Integrated
