import Checks.Recurrence.Fragments.First.Basic
import Checks.Recurrence.Fragments.Inject.Ordered.Laws
import Wave.Schema.Branch.Laws

namespace Wave.Recurrence.First

open Wave.Algebra Wave.Schema Wave.Schema.Controls
open Wave.Recurrence.Inject.Ordered (State)

variable {N : Type}

theorem read_select (g : Derived.Schema N) (entering : String → Bool)
    (supplied : Fields N) (k : String) :
    (select g entering supplied).read k =
      if entering k && (g.read supplied k).isSome then supplied.read k else none := by
  rw [select, Branch.read_bindings]
  cases supplied.read k <;> split <;> rfl

variable (chosen : Fields N) (s : State N)

theorem read_view (k : String) :
    (view chosen s).core.fields.read k = (chosen.read k <|> s.core.fields.read k) := by
  simp only [view, Object.read_overlay]
  cases h : chosen.has k <;> simp [Object.read, h]

/-- The proposal may already contain a write to the newly active key.
    Resolve the original independently of that proposal. -/
theorem read_on_entry (g : Derived.Schema N) (entering : String → Bool)
    (supplied : Fields N) (k : String) (appears : entering k = true)
    (active : g.active k = true) (fallback raw : Option (Value N))
    (entry : supplied.read k = Lifecycle.start g.rule true fallback raw) :
    g.read (view (select g entering supplied) s).core.fields k =
      (numericReading g.rule (Lifecycle.start g.rule true fallback raw) <|>
        g.read s.core.fields k) := by
  simp only [Derived.Schema.read, read_view, read_select, appears, active, entry,
    Bool.true_and, numericReading]
  cases Lifecycle.start g.rule true fallback raw with
  | none => rfl
  | some v =>
    cases h : observedNumber g.rule true (some v) with
    | none => rfl
    | some x => exact h

/-- Selecting from the current state changes no field or observation. -/
theorem view_select_self (g : Derived.Schema N) (entering : String → Bool) :
    view (select g entering s.core.fields) s = s := by
  have same : (view (select g entering s.core.fields) s).core.fields = s.core.fields := by
    apply Object.ext
    intro k
    rw [read_view, read_select]
    split <;> cases s.core.fields.read k <;> rfl
  exact congrArg (fun x => State.mk ⟨x, s.core.last⟩ s.previous) same

theorem view_idempotent : view chosen (view chosen s) = view chosen s := by
  have fields : (view chosen (view chosen s)).core.fields = (view chosen s).core.fields := by
    apply Object.ext
    intro k
    rw [read_view, read_view]
    cases chosen.read k <;> rfl
  exact congrArg (fun x => State.mk ⟨x, s.core.last⟩ s.previous) fields

theorem view_empty : view Object.empty s = s := by
  have fields : (view Object.empty s).core.fields = s.core.fields := by
    apply Object.ext
    intro k
    rw [read_view]
    rfl
  exact congrArg (fun x => State.mk ⟨x, s.core.last⟩ s.previous) fields

variable [DecidableEq N] (g : Inject.Ordered.Schema N)

theorem step_empty : step g Object.empty s = Inject.Ordered.step g s := by
  rw [step, view_empty, view_empty]

-- The initial view and each output are already protected. The recurrence
-- omits one overlay but agrees with a standalone step at every index.
theorem run_succ (n : Nat) :
    run g chosen s (n + 1) = step g chosen (run g chosen s n) := by
  have ready : view chosen (run g chosen s n) = run g chosen s n := by
    cases n <;> exact view_idempotent _ _
  rw [run, step, ready]

/-- The selected reading survives every wave, even if a writer issued
    a different value or a deletion. No assumption of termination. -/
theorem read_run (k : String) (v : Value N) (held : chosen.read k = some v) (n : Nat) :
    g.derived.read (run g chosen s n).core.fields k =
      observedNumber g.derived.rule (g.derived.active k) (some v) := by
  cases n <;> simp only [run, Derived.Schema.read, read_view, held] <;> rfl

theorem protected_read (entering : String → Bool) (supplied : Fields N) (k : String)
    (appears : entering k = true) {x : N} (readable : g.derived.read supplied k = some x)
    (n : Nat) :
    g.derived.read (run g (select g.derived entering supplied) s n).core.fields k = some x := by
  have held := read_select g.derived entering supplied k
  simp only [appears, readable, Option.isSome_some, Bool.true_and, ite_true] at held
  unfold Derived.Schema.read at readable
  cases raw : supplied.read k with
  | none =>
    have empty (on : Bool) : observedNumber g.derived.rule on none = none := by
      cases on <;> rfl
    rw [raw, empty] at readable
    cases readable
  | some v =>
    rw [raw] at held readable
    exact (read_run _ s g k v held n).trans readable

/-- The ordinary wave is already fixed when the protection expires.
    In particular, no delayed write needs to be replayed on release. -/
theorem fixed_iff :
    step g chosen s = s ↔ view chosen s = s ∧ Inject.Ordered.step g s = s := by
  constructor
  · intro fixed
    have stable : view chosen s = s := by
      calc
        _ = view chosen (step g chosen s) := congrArg (view chosen) fixed.symm
        _ = step g chosen s := view_idempotent _ _
        _ = s := fixed
    rw [step, stable] at fixed
    refine ⟨stable, (Inject.Ordered.fixed_iff _ _).mpr ⟨(Derived.fixed_iff _ _).mpr ?_, ?_⟩⟩
    · exact congrArg (fun t => t.core.last) fixed
    · exact (congrArg State.previous fixed).symm
  · rintro ⟨same, ordinary⟩
    rw [step, same, ordinary, same]

/-- Once the first wave has recorded its observations, compare ordinary
    subscriptions and injection sources across two successive views. -/
theorem settled_after_step_iff :
    step g chosen (step g chosen s) = step g chosen s ↔
    Derived.watch g.derived (step g chosen s).core.fields =
      Derived.watch g.derived (view chosen s).core.fields ∧
    Inject.Ordered.observations g (view chosen s) =
      Inject.Ordered.observations g (step g chosen s) := by
  have stable : view chosen (step g chosen s) = step g chosen s := view_idempotent _ _
  rw [fixed_iff, and_iff_right stable, Inject.Ordered.fixed_iff, Derived.fixed_iff]
  rfl

end Wave.Recurrence.First
