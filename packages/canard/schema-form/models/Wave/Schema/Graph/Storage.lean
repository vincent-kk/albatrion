import Wave.Schema.Graph.Occurrence

namespace Wave.Schema.Graph

open Wave.Algebra Wave.Algebra.Value.Path

variable {N X : Type}

-- A principle for the existing Value type. Only present direct children
-- require an induction hypothesis. A vacant array slot is not a Value.
theorem stored_induction (P : Value N → Prop)
    (step : ∀ v, (∀ k w, read? (some v) [k] = some (some w) → P w) → P v)
    (v : Value N) : P v := by
  refine Value.rec (motive_1 := P)
    (motive_2 := fun o => ∀ k h, P (o.value k h))
    (motive_3 := fun a => ∀ k h, P (a.value k h))
    ?_ ?_ ?_ ?_ ?_ ?_ (fun _ _ ih => ih) (fun _ _ _ ih => ih) v
  all_goals
    intros
    apply step
    rintro (_ | _) w
  all_goals
    simp [read?, Value.fields, positions, Array.ofObject, Array.read, Array.fields,
      Object.read, Object.empty]
  · rename_i o ih k
    by_cases hk : o.has k = true
    · simp [hk]
      rintro rfl
      exact ih k hk
    · simp [hk]
  · rename_i a ih i
    by_cases hi : i < a.length
    · by_cases hv : a.domain.has ⟨i, hi⟩ = true
      · simp [hi, hv]
        rintro rfl
        exact ih _ hv
      · simp [hi, hv]
    · simp [hi]

variable (children : X → Object Step X) (root : X)
  (raw : X → Option (Value N))
  (descend : ∀ x k y, (children x).read k = some y → read? (raw x) [k] = some (raw y))

include descend

theorem stored_path (p : List Step) (x : X) (atPath : follow children root p = some x) :
    read? (raw root) p = some (raw x) := by
  induction p generalizing root with
  | nil => simp [follow] at atPath; subst x; rfl
  | cons k p ih =>
    cases edge : (children root).read k with
    | none => simp [follow, edge] at atPath
    | some y =>
      rw [show k :: p = [k] ++ p from rfl, read?_append, descend root k y edge]
      exact ih y (by simpa [follow, edge] using atPath)

-- No default, write or other operation replenishes the tree during
-- descent. A new expansion after a write has a different premise.
theorem finite_iff_absent :
    FiniteBelow children root ↔
      ∀ p x, follow children root p = some x → raw x = none → FiniteBelow children x := by
  constructor
  · intro finite p x reach
    induction p generalizing root with
    | nil => simp [follow] at reach; exact fun _ => reach ▸ finite
    | cons k p ih =>
      cases h : (children root).read k with
      | none => simp [follow, h] at reach
      | some y =>
        exact ih y ((finite_iff_children children root).mp finite k y h)
          (by simpa [follow, h] using reach)
  intro covered
  let P := fun v : Value N => ∀ x, raw x = some v →
    (∀ p y, follow children x p = some y → raw y = none → FiniteBelow children y) →
      FiniteBelow children x
  cases h : raw root with
  | none => exact covered [] root rfl h
  | some v =>
    refine stored_induction P ?_ v root h covered
    intro w ih x hx sub
    apply (finite_iff_children children x).mpr
    intro k y edge
    have down : ∀ p z, follow children y p = some z → raw z = none → FiniteBelow children z :=
      fun p z hp => sub (k :: p) z (by simpa [follow, edge] using hp)
    cases hy : raw y with
    | none => exact down [] y rfl hy
    | some u =>
      exact ih k u (by rw [← hx, ← hy]; exact descend x k y edge) y hy down

theorem absent_child {x y : X} {k : Step} (empty : raw x = none)
    (child : (children x).read k = some y) :
    raw y = none ∧ ∃ name, k = .key name := by
  have h := descend x k y child
  rw [empty] at h
  cases k with
  | index i => rw [read?_outside none [] i (Nat.zero_le _)] at h; contradiction
  | key name => exact ⟨(Option.some.inj h).symm, name, rfl⟩

theorem infinite_iff_absent_keys :
    ¬ FiniteBelow children root ↔
      ∃ (p : List Step) (xs : Nat → X) (names : Nat → String),
        follow children root p = some (xs 0) ∧ ∀ i, raw (xs i) = none ∧
          (children (xs i)).read (.key (names i)) = some (xs (i + 1)) := by
  rw [finite_iff_absent children root raw descend]
  constructor
  · intro h
    obtain ⟨p, h⟩ := Classical.not_forall.mp h
    obtain ⟨x, h⟩ := Classical.not_forall.mp h
    obtain ⟨reach, h⟩ := Classical.not_imp.mp h
    obtain ⟨empty, inf⟩ := Classical.not_imp.mp h
    obtain ⟨xs, ks, start, edge⟩ := (infinite_iff_chain children x).mp inf
    have absent : ∀ i, raw (xs i) = none := by
      intro i
      induction i with
      | zero => rw [start, empty]
      | succ i ih => exact (absent_child children raw descend ih (edge i)).1
    have key := fun i => (absent_child children raw descend (absent i) (edge i)).2
    refine ⟨p, xs, fun i => Classical.choose (key i), by rw [start, reach], ?_⟩
    exact fun i => ⟨absent i, by rw [← Classical.choose_spec (key i)]; exact edge i⟩
  rintro ⟨p, xs, names, reach, chain⟩ sub
  exact (infinite_iff_chain children (xs 0)).mpr
    ⟨xs, fun i => .key (names i), rfl, fun i => (chain i).2⟩
    (sub p (xs 0) reach (chain 0).1)

#print axioms absent_child
#print axioms infinite_iff_absent_keys
#print axioms stored_induction
#print axioms stored_path
#print axioms finite_iff_absent

end Wave.Schema.Graph
