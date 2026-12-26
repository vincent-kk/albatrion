import Checks.Schema.Activity.Laws

namespace Checks.Schema.Activity

open Wave.Schema Wave.Schema.Controls Wave.Algebra

variable {N : Type} (rule : Interpretation N) (g : Gates N) (f : Fields N)

private theorem distinguishes (test : Option N → Bool) (raw : Option (Value N)) (a b : Bool) :
    test (observedNumber rule a raw) = test (observedNumber rule b raw) ↔
    (test (numericReading rule raw) ≠ test none → a = b) := by
  have hidden : observedNumber rule false raw = none := rfl
  cases a <;> cases b <;> simp [numericReading, hidden, eq_comm]

-- For fixed originals a gate can distinguish its two source flags
-- exactly when it distinguishes the visible reading from absence.
theorem sameNext (x y : Flags g) :
    evaluate rule g f x = evaluate rule g f y ↔
      ∀ k (h : g.has k = true),
        let e := g.value k h
        e.eval (numericReading rule (f.read e.source)) ≠ e.eval none →
          active g x e.source = active g y e.source := by
  constructor
  · intro eq k h
    exact (distinguishes rule (g.value k h).eval _ _ _).mp
      (congrArg (fun z : Flags g => z k h) eq)
  · intro agree
    funext k h
    exact (distinguishes rule (g.value k h).eval _ _ _).mpr (agree k h)

-- Quantifying over all input configurations is stronger than quantifying
-- over the configurations reachable under a particular loading policy.
theorem independent_iff :
    (∀ x y : Flags g, evaluate rule g f x = evaluate rule g f y) ↔
      ∀ k (h : g.has k = true),
        let e := g.value k h
        g.has e.source = true →
          e.eval (numericReading rule (f.read e.source)) = e.eval none := by
  constructor
  · intro same k h
    dsimp only
    intro controlled
    apply Decidable.byContradiction
    intro ne
    have eq := (sameNext rule g f _ _).mp
      (same (fun _ _ => true) (fun _ _ => false)) k h ne
    simp [active, controlled] at eq
  · intro insensitive x y
    apply (sameNext rule g f x y).mpr
    intro k h
    dsimp only
    intro ne
    have free := mt (insensitive k h) ne
    simp [active, free]

#print axioms sameNext
#print axioms independent_iff

end Checks.Schema.Activity
