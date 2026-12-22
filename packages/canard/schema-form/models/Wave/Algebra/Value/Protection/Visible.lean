import Wave.Algebra.Value.Protection.Laws

namespace Wave.Algebra.Value.Protection

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Observation
variable {N : Type} (x view y : Raw N)

-- Only positions present in both the original and its reading
-- can supply protected labels. The labels come from the original.
def original := mix (support view) x none

theorem projection (p : List Step) :
    probe (original x view) p = if support view p then probe x p else none := by
  unfold original
  induction p generalizing x view with
  | nil =>
    cases h : support view [] with
    | false => rw [unmarked _ _ _ h]; rfl
    | true =>
      rw [top _ _ _ h]
      cases probe x [] <;> rfl
  | cons k p ih =>
    cases view with
    | none =>
      rw [unmarked _ _ _ rfl]
      simp [probe, support, empty]
    | some v =>
      have shiftAt : support (some v) (k :: p) = support (child (some v) k) p :=
        congrFun (shift _ _) p
      rw [tail, tail x, down _ _ _ _ rfl, shift, shiftAt]
      have zero : child (none : Raw N) k = none := empty [k]
      rw [zero]
      cases a : admits x k with
      | true => exact ih _ _
      | false =>
        rw [blocked x k a]
        simp [probe, empty]

theorem locations (p : List Step) :
    support (original x view) p = (support x p && support view p) := by
  have atProbe (w : Raw N) : support w p = (probe w p).isSome := by
    simp [support, probe]
  rw [atProbe, projection, atProbe x]
  cases support view p <;> simp

theorem raw_keeps : Keeps (original x view) x := by
  intro p h
  rw [locations, Bool.and_eq_true] at h
  rw [projection, ite_eq_left h.2]

theorem roundtrip :
    mix (support (original x view)) x none = original x view := by
  rw [recover _ _ _ (raw_keeps _ _), none_right]

-- Apply one pure calculation repeatedly without capturing new data.
-- The function may inspect the iteration number and the entire result.
def iterate (f : Nat → Raw N → Raw N) : Nat → Raw N
  | 0 => x
  | i+1 =>
    let current := iterate f i
    mix (support (original x view)) current (f i current)

theorem lifetime (f : Nat → Raw N → Raw N) (n : Nat) :
    Keeps (original x view) (iterate x view f n) ∧
    iterate x view f (n+1) = fill (original x view) (f n (iterate x view f n)) := by
  have kept (i : Nat) : Keeps (original x view) (iterate x view f i) := by
    induction i with
    | zero => exact raw_keeps _ _
    | succ i ih =>
      rw [iterate]
      dsimp only
      rw [recover _ _ _ ih]
      exact retains _ _
  exact ⟨kept n, recover _ _ _ (kept n)⟩

#print axioms projection
#print axioms locations
#print axioms raw_keeps
#print axioms roundtrip
#print axioms lifetime

end Wave.Algebra.Value.Protection
