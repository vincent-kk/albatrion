import Checks.Recurrence.Integrated.Basic

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.AfterWrite

variable {N X I J : Type} {C : Channel N} (g : Plan N X I J C) (s : Memory N X I J C)

theorem external_at (before : String → Bool) (old proposed : Fields N) (next : X)
    (lastF : String → Option (I × List (Option C.Input))) (lastH : String → Option (J × Option C.Input))
    (k : String) (mem : k ∈ g.keys) :
    (external g before old proposed next lastF lastH).raw.read k =
      Lifecycle.update (g.rule next k) (before k) (active g next k)
        (g.fallback next k) (old.read k) (proposed.read k) := by
  rw [external, replace_at, ite_eq_left mem]

-- An initial hidden original is retained. With no previous activity,
-- only start can change a supplied key.
theorem initial_at (input : Fields N) (k : String) :
    let x := (initial g input).shape
    (initial g input).raw.read k =
      Lifecycle.start (g.rule x k) (active g x k) (g.fallback x k) (input.read k) := by
  intro x
  change (external g (fun _ => false) input input x _ _).raw.read k = _
  by_cases hit : k ∈ g.keys
  · rw [external_at _ _ _ _ _ _ _ _ hit]
    cases active g x k <;> rfl
  · simp [external, replace_at, active, hit, Lifecycle.start]

-- Completion can change the proposal at a previously hidden field
-- only. Every source seen by the incoming structure is unchanged.
theorem continuing (proposed : Fields N) (k : String) (on : active g s.shape k = true) :
    (finish g s proposed).raw.read k = (restore s.raw s.held proposed).read k := by
  simp [finish, replace_at, member g _ k on, on, grant, Lifecycle.update_active]

theorem frozen (proposed : Fields N) (k : String) (was : active g s.shape k = false)
    (now : active g (finish g s proposed).shape k = false) :
    (finish g s proposed).raw.read k = s.raw.read k := by
  simp only [finish] at now ⊢
  rw [replace_at, was, now, Lifecycle.update_frozen, ite_self]

theorem entering (proposed : Fields N) (k : String) (was : active g s.shape k = false)
    (now : active g (finish g s proposed).shape k = true) :
    (finish g s proposed).raw.read k =
      (grant g s (finish g s proposed).shape k <|> (restore s.raw s.held proposed).read k) := by
  have hit := member g _ k now
  simp only [finish] at now ⊢
  rw [replace_at, ite_eq_left hit, was, now, Lifecycle.update_appearing, Lifecycle.start_no_default]

theorem evaluated (proposed : Fields N) :
    g.resolve (read g s.shape (finish g s proposed).raw) = (finish g s proposed).shape := by
  have same : read g s.shape (finish g s proposed).raw =
      read g s.shape (restore s.raw s.held proposed) := by
    funext k
    cases h : active g s.shape k with
    | false => rw [off g _ _ _ h, off g _ _ _ h]
    | true => rw [read, read, continuing g s proposed k h]
  rw [same]
  rfl

theorem support (proposed : Fields N) (k : String)
    (hidden : active g (finish g s proposed).shape k = false) :
    (finish g s proposed).held k = false := by
  simp only [finish] at hidden ⊢
  rw [hidden, Bool.false_and]

theorem holds (proposed : Fields N) (k : String) (on : active g s.shape k = true)
    (marked : s.held k = true) (v : Value N) (raw : s.raw.read k = some v) :
    (finish g s proposed).raw.read k = some v := by
  rw [continuing g s proposed k on, Mask.read, marked, raw]
  rfl

#print axioms external_at
#print axioms initial_at
#print axioms continuing
#print axioms frozen
#print axioms entering
#print axioms evaluated
#print axioms support
#print axioms holds

end Wave.StepWave.Integrated
