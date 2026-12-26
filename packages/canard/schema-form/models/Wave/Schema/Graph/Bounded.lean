import Wave.Schema.Graph.Occurrence

namespace Wave.Schema.Graph.Bounded

open Wave.Algebra Wave.Algebra.Value.Path

variable {X : Type} (next : X → List X)

-- Inspect at most fuel occurrences. Success returns the unused budget.
-- The enumerator of immediate children must itself terminate.
def inspect : Nat → List X → Option Nat
  | fuel, [] => some fuel
  | 0, _ :: _ => none
  | fuel + 1, x :: pending => inspect fuel (next x ++ pending)

theorem append (fuel : Nat) (xs ys : List X) :
    inspect next fuel (xs ++ ys) =
      (inspect next fuel xs).bind (fun left => inspect next left ys) := by
  induction fuel generalizing xs with
  | zero => cases xs <;> rfl
  | succ fuel ih =>
    cases xs with
    | nil => rfl
    | cons x xs =>
      simp only [List.cons_append, inspect]
      rw [← List.append_assoc, ih]

theorem more (fuel extra : Nat) (xs : List X) {left : Nat}
    (done : inspect next fuel xs = some left) :
    inspect next (fuel + extra) xs = some (left + extra) := by
  induction fuel generalizing xs with
  | zero =>
    cases xs with
    | nil => cases done; rw [inspect]
    | cons => contradiction
  | succ fuel ih =>
    cases xs with
    | nil => cases done; rw [inspect]
    | cons x xs =>
      rw [Nat.succ_add, inspect]
      exact ih _ done

theorem forest (xs : List X)
    (each : ∀ x ∈ xs, ∃ fuel, inspect next fuel [x] = some 0) :
    ∃ fuel, inspect next fuel xs = some 0 := by
  induction xs with
  | nil => exact ⟨0, rfl⟩
  | cons x xs ih =>
    obtain ⟨f, head⟩ := each x (by simp)
    obtain ⟨g, rest⟩ := ih fun y h => each y (List.mem_cons_of_mem _ h)
    refine ⟨f + g, ?_⟩
    rw [show x :: xs = [x] ++ xs from rfl, append, more next f g _ head, Nat.zero_add]
    exact rest

-- An exact cost determines the outcome for *all* finite budgets.
theorem threshold (xs : List X) (cost budget : Nat)
    (exactCost : inspect next cost xs = some 0) :
    inspect next budget xs = if cost ≤ budget then some (budget - cost) else none := by
  by_cases ok : cost ≤ budget
  · rw [ite_eq_left ok]
    obtain ⟨d, rfl⟩ := Nat.exists_eq_add_of_le ok
    simpa using more next cost d xs exactCost
  rw [ite_eq_right ok]
  cases h : inspect next budget xs with
  | none => rfl
  | some left =>
    have large := more next budget (cost - budget) xs h
    rw [show budget + (cost - budget) = cost by omega, exactCost] at large
    have := Option.some.inj large
    omega

-- No promise about order or unique enumeration is needed for
-- finiteness. Repeated enumeration can of course cost more fuel.
variable (children : X → Object Step X)
  (covers : ∀ x y, y ∈ next x ↔ ∃ k, (children x).read k = some y)
include covers

theorem sound (fuel : Nat) (xs : List X) {left : Nat}
    (done : inspect next fuel xs = some left) :
    ∀ x ∈ xs, FiniteBelow children x := by
  induction fuel generalizing xs with
  | zero =>
    cases xs with
    | nil => simp
    | cons => contradiction
  | succ fuel ih =>
    cases xs with
    | nil => simp
    | cons x xs =>
      have sub := ih (next x ++ xs) done
      intro y mem
      rcases List.mem_cons.mp mem with rfl | h
      · apply (finite_iff_children children _).mpr
        intro k z edge
        exact sub z (List.mem_append.mpr (.inl ((covers _ z).mpr ⟨k, edge⟩)))
      · exact sub y (List.mem_append.mpr (.inr h))

theorem complete (root : X) (finite : FiniteBelow children root) :
    ∃ fuel, inspect next fuel [root] = some 0 := by
  obtain ⟨n, bound⟩ := (finite_iff_bounded _ _).mp finite
  clear finite
  induction n generalizing root with
  | zero => have := bound [] (Nat.zero_le _); simp [follow] at this
  | succ n ih =>
    have sub : ∀ y ∈ next root, ∃ fuel, inspect next fuel [y] = some 0 := by
      intro y mem
      obtain ⟨k, edge⟩ := (covers root y).mp mem
      apply ih
      intro p hp
      simpa [follow, edge] using bound (k :: p) (Nat.succ_le_succ hp)
    obtain ⟨f, ok⟩ := forest next _ sub
    exact ⟨f + 1, by simpa [inspect] using ok⟩

theorem all_budgets (root : X) :
    (∀ fuel, inspect next fuel [root] = none) ↔ ¬ FiniteBelow children root := by
  constructor
  · intro exhausted finite
    obtain ⟨f, done⟩ := complete next children covers root finite
    rw [exhausted] at done
    contradiction
  · intro infinite fuel
    cases eq : inspect next fuel [root] with
    | none => rfl
    | some n => exact False.elim (infinite (sound next children covers fuel [root] eq root (by simp)))

#print axioms threshold
#print axioms append
#print axioms more
#print axioms forest
#print axioms sound
#print axioms complete
#print axioms all_budgets

end Wave.Schema.Graph.Bounded
