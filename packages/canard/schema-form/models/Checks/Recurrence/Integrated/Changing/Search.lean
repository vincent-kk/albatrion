import Checks.Recurrence.Integrated.Changing.Settlement

namespace Wave.StepWave.Integrated.Changing

open Wave.Recurrence.Settlement Wave.StepWave.Bounded

variable {N X I J : Type} {C : Channel N} [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] [DecidableEq X]
    (g : X → Plan N X I J C)

-- Only the first component is mathematical state. A list covering
-- the old observations is carried as a finite enumeration witness.
-- Its order, duplicates and unused keys cannot affect the answer.
def check (pair : Memory N X I J C × List String) : Bool :=
  let s := pair.1
  let frame := g s.shape
  decide (frame.resolve (read frame s.shape s.raw) = s.shape) &&
    (frame.keys ++ pair.2).all fun k =>
      decide (seenF frame s k = s.lastF k ∧ seenH frame s k = s.lastH k)

def searchFrom (s : Memory N X I J C) (ks : List String) (budget : Nat) :=
  (search (fun p => (step g p.1, (g p.1.shape).keys)) (check g) (s, ks) budget).map Prod.fst

theorem exact_check (s : Memory N X I J C) (ks : List String) (ok : covered g s ks) :
    check g (s, ks) = true ↔ step g s = s :=
  test _ _ _ ok _ decide_eq_true_iff

-- The successful result is the first full fixed state. The
-- enumeration witness itself need never reach a fixed point.
theorem outcome (s : Memory N X I J C) (ks : List String) (ok : covered g s ks) (budget : Nat) :
    (searchFrom g s ks budget = none ∧
      ∀ i ≤ budget, trace g s (i+1) ≠ trace g s i) ∨
    (∃ i ≤ budget, searchFrom g s ks budget = some (trace g s i) ∧
      trace g s (i+1) = trace g s i ∧ ∀ j < i, trace g s (j+1) ≠ trace g s j) := by
  have tail (t : Memory N X I J C) (i : Nat) : trace g (step g t) i = trace g t (i+1) := by
    induction i with
    | zero => rfl
    | succ i ih => exact congrArg (fun u => step g u) ih
  induction budget generalizing s ks with
  | zero =>
    by_cases yes : check g (s, ks) = true
    · right
      exact ⟨0, Nat.le_refl _, by simp [searchFrom, search, yes, trace],
        (exact_check _ _ _ ok).mp yes, fun _ lt => False.elim (by omega)⟩
    · left
      refine ⟨by simp [searchFrom, search, yes], ?_⟩
      intro i le
      have h : i = 0 := by omega
      subst i
      exact mt (exact_check _ _ _ ok).mpr yes
  | succ b ih =>
    by_cases yes : check g (s, ks) = true
    · right
      refine ⟨0, Nat.zero_le _, ?_, (exact_check _ _ _ ok).mp yes, ?_⟩
      · rw [searchFrom, search, ite_eq_left yes]; rfl
      · intro j lt
        omega
    have move : trace g s 1 ≠ trace g s 0 := mt (exact_check _ _ _ ok).mpr yes
    have shift : searchFrom g s ks (b+1) = searchFrom g (step g s) (g s.shape).keys b := by
      rw [searchFrom, search, ite_eq_right yes]
      rfl
    rw [shift]
    rcases ih _ _ (next_covered g s) with ⟨miss, early⟩ | ⟨i, le, hit, eq, early⟩
    · left
      refine ⟨miss, ?_⟩
      rintro (_ | j) bound
      · exact move
      · rw [← tail s, ← tail s]
        exact early j (by omega)
    · right
      refine ⟨i+1, by omega, hit.trans (congrArg some (tail s i)), ?_, ?_⟩
      · rw [← tail s, ← tail s]
        exact eq
      · rintro (_ | j) bound
        · exact move
        · rw [← tail s, ← tail s]
          exact early j (by omega)

theorem exhausted (s : Memory N X I J C) (ks : List String) (ok : covered g s ks) (budget : Nat) :
    searchFrom g s ks budget = none ↔ ∀ i ≤ budget, trace g s (i+1) ≠ trace g s i := by
  rcases outcome g s ks ok budget with ⟨h, early⟩ | ⟨i, le, hit, eq, _⟩
  · exact iff_of_true h early
  · rw [hit]
    exact iff_of_false (by simp) (fun early => early i le eq)

theorem all_budgets (s : Memory N X I J C) (ks : List String) (ok : covered g s ks) :
    (∀ budget, searchFrom g s ks budget = none) ↔ Diverges (trace g s) := by
  simp only [exhausted g s ks ok]
  exact ⟨fun h i => h i i (Nat.le_refl i), fun h _ i _ => h i⟩

theorem cover_irrelevant (s : Memory N X I J C) (ks ls : List String)
    (a : covered g s ks) (b : covered g s ls) (budget : Nat) :
    searchFrom g s ks budget = searchFrom g s ls budget := by
  rcases outcome g s ks a budget with ⟨miss, early⟩ | ⟨i, le, hit, eq, first⟩
  · rw [miss, (exhausted _ _ _ b _).mpr early]
  rcases outcome g s ls b budget with ⟨_, early⟩ | ⟨j, _, hit', eq', first'⟩
  · exact False.elim (early i le eq)
  have same : i = j := by
    have h : ¬ i < j := fun lt => first' i lt eq
    have h' : ¬ j < i := fun lt => first j lt eq'
    omega
  rw [hit, hit', same]

#print axioms cover_irrelevant
#print axioms exhausted
#print axioms all_budgets
#print axioms exact_check
#print axioms outcome

end Wave.StepWave.Integrated.Changing
