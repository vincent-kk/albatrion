import Checks.Schema.Activity.Basic
import Wave.Schema.Lifecycle.Laws

namespace Checks.Schema.Activity

open Wave.Schema Wave.Schema.Controls Wave.Algebra

variable {N : Type} (rule : Interpretation N) (g : Gates N)

-- Check the existing lifecycle independently of evaluate. No fallback,
-- no proposed change, no removal of a field's storage location.
theorem preserves (raw : Option (Value N)) (before after : Bool) :
    Lifecycle.update rule before after none raw raw = raw := by
  cases before <;> cases after <;>
    simp [Lifecycle.update, Lifecycle.start_no_default]

theorem roundTrip (raw : Option (Value N)) :
    let frozen := Lifecycle.update rule true false none raw raw
    let back := Lifecycle.update rule false true none frozen frozen
    Lifecycle.observe rule false frozen = none ∧ back = raw ∧
    Lifecycle.observe rule true back = Lifecycle.observe rule true raw := by
  simp [preserves, Lifecycle.frozen_hidden]

theorem active_at (x : Flags g) (key : String) (h : g.has key = true) :
    active g x key = x key h := by simp [active, h]

theorem ext {x y : Flags g} (same : ∀ k, active g x k = active g y k) : x = y := by
  funext k h
  simpa only [active_at g _ k h] using same k

theorem evaluate_at (f : Fields N) (x : Flags g) (key : String)
    (gate : Unary N Bool) (atKey : g.read key = some gate) :
    active g (evaluate rule g f x) key = gate.eval (read rule g f x gate.source) := by
  cases h : g.has key <;> simp [Object.read, h] at atKey
  subst gate
  rw [active_at g _ _ h]
  rfl

#print axioms preserves
#print axioms roundTrip
#print axioms evaluate_at

end Checks.Schema.Activity
