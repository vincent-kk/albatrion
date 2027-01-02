import Wave.Algebra.Value.Protection.Basic

namespace Wave.Algebra.Value.Protection

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Observation

variable {N : Type} (x y z : Raw N)

-- A supplied label records the scalar or the shape at that location.
-- No constraint is imposed on a missing binding or vacant slot.
def Keeps : Prop := ∀ p, support x p = true → probe y p = probe x p

theorem tail (k : Step) (p : List Step) :
    probe x (k :: p) = probe (child x k) p := by
  unfold probe child
  rw [show k :: p = [k] ++ p from rfl, read_join_append]

theorem shift (k : Step) :
    (fun p => support x (k :: p)) = support (child x k) := by
  funext p
  unfold support child
  rw [show k :: p = [k] ++ p from rfl, read_join_append]

theorem below (ok : Keeps x y) (k : Step) : Keeps (child x k) (child y k) := by
  intro p h
  rw [← tail, ← tail]
  apply ok
  rw [← shift] at h
  exact h

theorem blocked (k : Step) (off : admits x k = false) : child x k = none := by
  cases x with
  | none => contradiction
  | some v =>
    cases v <;> cases k <;> try rfl
    · contradiction
    · simp [admits] at off
      rw [child, read?_outside _ _ _ off]
      rfl

theorem present (p : List Step) (h : support x p = true) : x.isSome = true := by
  cases x with
  | none => simp [support, empty] at h
  | some => rfl

theorem self (m : Mask) : mix m x x = x := by
  apply complete
  intro p
  induction p generalizing x m with
  | nil =>
    cases h : m [] with
    | false => rw [unmarked _ _ _ h]
    | true => rw [top _ _ _ h]; cases probe x [] <;> rfl
  | cons k p ih =>
    cases h : m [] with
    | false => rw [unmarked _ _ _ h]
    | true =>
      rw [tail, tail x, down _ _ _ _ h]
      cases a : admits x k with
      | false => rw [blocked x k a]; rfl
      | true => exact ih _ _

theorem retains : Keeps x (fill x y) := by
  intro p
  induction p generalizing x y with
  | nil =>
    intro h
    rw [fill, top _ _ _ rfl]
    cases x with
    | none => contradiction
    | some => rfl
  | cons k p ih =>
    intro h
    have kept : support (child x k) p = true := by rw [← shift]; exact h
    rw [tail, tail x, fill, down _ _ _ _ rfl]
    cases a : admits x k with
    | false => rw [blocked x k a]; rfl
    | true => exact ih _ _ kept

-- A single comparison of labels suffices to identify the next
-- admissible key kind and, for an array, the upper bound.
theorem routes (k : Step) (same : probe x [] = probe z []) : admits x k = admits z k := by
  cases x with
  | none => cases z <;> first | rfl | contradiction
  | some v =>
    cases z with
    | none => contradiction
    | some w =>
      cases v <;> cases w <;> simp [probe, read?, label] at same <;> cases k <;>
        simp [admits, same]

theorem recover (ok : Keeps x z) : mix (support x) z y = fill x y := by
  apply complete
  intro p
  induction p generalizing x y z with
  | nil =>
    cases x with
    | none => rw [unmarked _ _ _ rfl]; rfl
    | some v =>
      rw [top _ _ _ rfl, fill, top _ _ _ rfl, ok [] rfl]
  | cons k p ih =>
    cases x with
    | none => rw [unmarked _ _ _ rfl]; rfl
    | some v =>
      rw [tail, tail (fill _ _), fill, down _ _ _ _ rfl, down _ _ _ _ rfl,
        routes z (some v) k (ok [] rfl), shift]
      cases admits (some v) k with
      | false => rfl
      | true => exact ih _ _ _ (below _ _ ok k)

theorem exact_iff : fill x y = y ↔ Keeps x y := by
  constructor
  · intro h
    exact h ▸ retains x y
  · intro ok
    exact (recover x y y ok).symm.trans (self y _)

theorem none_right : fill x none = x := by
  apply complete
  intro p
  induction p generalizing x with
  | nil =>
    rw [fill, top _ _ _ rfl]
    cases probe x [] <;> rfl
  | cons k p ih =>
    rw [tail, tail x, fill, down _ _ _ _ rfl]
    have nilChild : child (none : Raw N) k = none := empty [k]
    rw [nilChild]
    cases a : admits x k with
    | false => rw [blocked x k a]; rfl
    | true => exact ih _

theorem idempotent : fill x (fill x y) = fill x y :=
  (exact_iff _ _).mpr (retains _ _)

-- For two possible histories leading to the same current tree,
-- equality of all subsequent protected proposals is equivalent
-- to equality of the sets of original value positions.
theorem distinguish (hx : Keeps x z) (hy : Keeps y z) :
    (∀ candidate, fill x candidate = fill y candidate) ↔ support x = support y := by
  constructor
  · intro all
    have equal := all none
    rw [none_right, none_right] at equal
    rw [equal]
  · intro eq candidate
    rw [← recover x candidate z hx, ← recover y candidate z hy, eq]

theorem finite_mask : ∃ ps : List (List Step), ∀ p, support x p = true → p ∈ ps := by
  obtain ⟨ps, cover⟩ := finite x
  refine ⟨ps, fun p hit => Classical.byContradiction fun out => ?_⟩
  simp [support, cover p out] at hit

#print axioms tail
#print axioms shift
#print axioms below
#print axioms blocked
#print axioms present
#print axioms self
#print axioms retains
#print axioms routes
#print axioms recover
#print axioms exact_iff
#print axioms none_right
#print axioms idempotent
#print axioms distinguish
#print axioms finite_mask

end Wave.Algebra.Value.Protection
