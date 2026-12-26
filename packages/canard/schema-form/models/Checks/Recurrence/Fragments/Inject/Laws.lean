import Checks.Recurrence.Fragments.Inject.Basic
import Checks.Recurrence.Fragments.Derived.Laws

namespace Wave.Recurrence.Inject

open Wave.Algebra Wave.Schema.Controls

variable {N : Type} [DecidableEq N] (g : Schema N) (s : State N)

/-- Even a handler that chooses its destination at run time sees only
    the active readings. Its call and all returned keys are determined. -/
theorem writes_eq_of_active_eq (t : State N) (prior : s.previous = t.previous)
    (same : ∀ k, g.derived.active k = true → s.core.fields.read k = t.core.fields.read k) :
    fires g s = fires g t ∧ writes g s = writes g t := by
  have eq : rootValue g s = rootValue g t := Derived.read_eq_of_active_eq _ _ _ same
  have call : fires g s = fires g t := by
    unfold fires reading
    rw [eq, prior]
  refine ⟨call, ?_⟩
  unfold writes reading
  rw [call, eq]

theorem first_observation (fresh : s.previous = none) :
    fires g s = true ∧ writes g s = g.handler.eval (reading g s) (rootValue g s) := by
  simp [writes, fires, fresh]

theorem fires_after_step_iff :
    fires g (step g s) = true ↔ reading g s ≠ reading g (step g s) := by
  simp only [fires, decide_eq_true_eq, ne_eq, step, Option.some.injEq]

theorem skip_unchanged (same : s.previous = some (reading g s)) :
    writes g s = Object.empty := by
  simp [writes, fires, same]

theorem fire_changed (changed : s.previous ≠ some (reading g s)) :
    writes g s = g.handler.eval (reading g s) (rootValue g s) := by
  simp [writes, fires, changed]

/-- Reversing the order is valid precisely when both requests agree at
    every shared key. The schema need not predict any handler's targets. -/
theorem overlay_comm_iff :
    (step g s).core.fields =
      (s.core.fields.overlay (writes g s)).overlay (Derived.writes g.derived s.core) ↔
    ∀ k x y, (Derived.writes g.derived s.core).read k = some x →
      (writes g s).read k = some y → x = y :=
  Object.overlay_comm_iff s.core.fields (Derived.writes g.derived s.core) (writes g s)

/-- A handler that omits a key leaves this wave's derived result intact. -/
theorem read_omitted (k : String) (absent : (writes g s).read k = none) :
    (step g s).core.fields.read k =
      (Derived.request g.derived s.core k).getD (s.core.fields.read k) := by
  simp only [step, Object.read_overlay, absent, Option.getD_none, Derived.read_step]

theorem read_injected (k : String) (v : Option (Value N))
    (issued : (writes g s).read k = some v) :
    (step g s).core.fields.read k = v := by
  simp [step, issued]

/-- An injected change to a subscribed reading triggers its observer
    in the next wave, using all the new arguments together. -/
theorem triggers_derived (key target : String) (v : Option (Value N)) (expr : Formula N)
    (issued : (writes g s).read key = some v)
    (changed : observedNumber g.derived.rule (g.derived.active key) (s.core.fields.read key) ≠
      observedNumber g.derived.rule (g.derived.active key) v)
    (atKey : g.derived.formulas.read target = some expr) (uses : key ∈ expr.sources) :
    Derived.request g.derived (step g s).core target =
      some ((expr.eval (expr.readings (g.derived.read (step g s).core.fields))).map Value.number) := by
  apply Derived.fire_changed g.derived _ target expr s.core.fields atKey
  · change (Derived.watch g.derived s.core.fields).read target = _
    rw [Derived.read_watch, atKey]
    rfl
  · refine ⟨key, uses, ?_⟩
    unfold Derived.Schema.read
    rw [read_injected g s key v issued]
    exact changed

theorem no_writes (empty : writes g s = Object.empty) :
    step g s = ⟨Derived.step g.derived s.core, some (reading g s)⟩ := by
  simp [step, empty]

theorem fixed_iff :
    step g s = s ↔ Derived.step g.derived s.core = s.core ∧ s.previous = some (reading g s) := by
  constructor
  · intro h
    have same : s.previous = some (reading g s) := (congrArg State.previous h).symm
    rw [no_writes g s (skip_unchanged g s same)] at h
    exact ⟨congrArg State.core h, same⟩
  · rintro ⟨fixed, same⟩
    rw [no_writes g s (skip_unchanged g s same), fixed, ← same]

/-- An external edit keeps the prior observation. Only the handler's own
    field can trigger it, even if every other root reading has changed. -/
theorem fires_after_edit_iff (t : State N) (fixed : step g s = s)
    (prior : t.previous = s.previous) :
    fires g t = true ↔ reading g s ≠ reading g t := by
  simp only [fires, decide_eq_true_eq, prior, ((fixed_iff g s).mp fixed).2, ne_eq, Option.some.injEq]

/-- Evaluation uses the edited object, before any requests from this wave
    are applied. A later change to another key cannot replay the call. -/
theorem writes_after_edit (t : State N) (fixed : step g s = s)
    (prior : t.previous = s.previous) :
    writes g t = if reading g s = reading g t then Object.empty
      else g.handler.eval (reading g t) (rootValue g t) := by
  by_cases eq : reading g s = reading g t
  · have same := prior.trans ((fixed_iff g s).mp fixed).2
    rw [ite_eq_left eq, skip_unchanged g t (same.trans (congrArg some eq))]
  · rw [ite_eq_right eq, writes, ite_eq_left ((fires_after_edit_iff g s t fixed prior).mpr eq)]

/-- The source and all derived subscriptions determine settlement.
    Root keys used solely for evaluation do not appear in this test. -/
theorem settled_after_step_iff :
    step g (step g s) = step g s ↔
      reading g s = reading g (step g s) ∧
      ∀ k expr, g.derived.formulas.read k = some expr →
        ∀ key ∈ expr.sources, rootValue g s key = rootValue g (step g s) key := by
  rw [fixed_iff, Derived.fixed_iff, and_comm]
  apply and_congr
  · exact ⟨Option.some.inj, congrArg some⟩
  · rw [eq_comm]
    exact Derived.watch_eq_iff g.derived s.core.fields (step g s).core.fields

/-- A pending call with an empty response can still consume a wave. -/
theorem settle_empty (fixed : Derived.step g.derived s.core = s.core)
    (empty : writes g s = Object.empty) : step g (step g s) = step g s := by
  apply (fixed_iff _ _).mpr
  rw [no_writes g s empty, fixed]
  exact ⟨fixed, rfl⟩

end Wave.Recurrence.Inject
