import Checks.Recurrence.Integrated.Settlement
import Checks.Schema.Graph.Frontier

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema.Graph

-- The structure is an extensional path map, without decidable
-- equality on functions. The sibling fields still use a
-- fixed finite domain in this integrated wave.
theorem tree_test {N A I J U V : Type} {C : Channel N}
    [DecidableEq C.Input] [DecidableEq A] [DecidableEq I] [DecidableEq J]
    (g : Plan N (List Step → Option A) I J C) (s : Memory N (List Step → Option A) I J C)
    (ok : valid g s)
    (left : U → Object Step U) (x : U) (a : U → A)
    (right : V → Object Step V) (y : V) (b : V → A)
    (old : ∀ p, s.shape p = (follow left x p).map a)
    (now : ∀ p, g.resolve (read g s.shape s.raw) p = (follow right y p).map b)
    (ls : U → List Step) (rs : V → List Step)
    (lkeys : ∀ u k, k ∈ ls u ↔ (left u).has k = true)
    (rkeys : ∀ v k, k ∈ rs v ↔ (right v).has k = true)
    (paths : List (List Step)) (cover : ∀ p, follow left x p ≠ none → p ∈ paths) :
    (paths.all (compareAt left x a right y b ls rs) &&
      g.keys.all fun k => decide (seenF g s k = s.lastF k ∧ seenH g s k = s.lastH k)) = true
      ↔ wave g s = s := by
  apply fixed_on _ _ g.keys (fun _ h => h) ok.1 ok.2
  rw [scan_iff _ _ _ _ _ _ _ _ lkeys rkeys _ cover]
  exact ⟨fun eq => funext fun p => (now p).trans ((eq p).symm.trans (old p).symm),
    fun eq p => (old p).symm.trans ((congrFun eq.symm p).trans (now p))⟩

#print axioms tree_test

end Wave.StepWave.Integrated
