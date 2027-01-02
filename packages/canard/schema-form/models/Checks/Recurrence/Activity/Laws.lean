import Checks.Recurrence.Activity.Basic
import Checks.Schema.Activity.Laws

namespace Checks.Recurrence.Activity

open Wave.Schema Wave.Schema.Controls Checks.Schema.Activity

variable {N : Type} (rule : Interpretation N) (g : Gates N) (f : Fields N)

-- Depth is used only in proofs. It does not select an evaluation order.
def Ranked (depth : String → Nat) : Prop :=
  ∀ k (h : g.has k = true), depth (g.value k h).source < depth k

variable {depth : String → Nat} (up : Ranked g depth)
include up

theorem agree_at (x y : Flags g) (n : Nat) (key : String) (bound : depth key ≤ n) :
    active g (run rule g f x n) key = active g (run rule g f y n) key := by
  induction n generalizing key with
  | zero =>
    cases h : g.has key with
    | false => simp [active, h]
    | true => exact False.elim (Nat.not_lt_zero _ (Nat.lt_of_lt_of_le (up key h) bound))
  | succ n ih =>
    cases h : g.has key with
    | false => simp [active, h]
    | true =>
      have smaller := Nat.le_of_lt_succ (Nat.lt_of_lt_of_le (up key h) bound)
      rw [active_at g _ key h, active_at g _ key h]
      simp only [run, evaluate, Checks.Schema.Activity.read, ih _ smaller]

variable (d : Nat) (bound : ∀ k, g.has k = true → depth k ≤ d)
include bound

theorem agree (x y : Flags g) : run rule g f x d = run rule g f y d := by
  funext k h
  simpa only [active_at g _ k h] using agree_at rule g f up x y d k (bound k h)

theorem fixed (x : Flags g) : run rule g f x (d + 1) = run rule g f x d := by
  have shift (n : Nat) : run rule g f x (n + 1) = run rule g f (evaluate rule g f x) n := by
    induction n with
    | zero => rfl
    | succ n ih => exact congrArg (evaluate rule g f) ih
  exact (shift d).trans (agree rule g f up d bound _ x)

theorem unique (x y : Flags g) (stable : evaluate rule g f y = y) :
    run rule g f x d = y := by
  have same : ∀ n, run rule g f y n = y := by
    intro n
    induction n with
    | zero => rfl
    | succ n ih => rw [run, ih, stable]
  exact (agree rule g f up d bound x y).trans (same d)

#print axioms agree_at
#print axioms agree
#print axioms fixed
#print axioms unique

end Checks.Recurrence.Activity
