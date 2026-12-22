import Checks.Recurrence.AfterWrite.Basic
import Checks.Recurrence.Activity.Basic
import Checks.Recurrence.Fragments.Inject.Ordered.Laws
import Wave.Recurrence.Settlement.Basic

namespace Checks.Recurrence.AfterWrite

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

variable {N : Type} [DecidableEq N] (g : Schema N) (s : State g)

theorem finish_fixed_iff (c : Inject.Ordered.Schema N) :
    finish g s.flags (Inject.Ordered.step c s.data) = s ↔
      evaluate g.rule g.gates s.data.core.fields s.flags = s.flags ∧
      Derived.watch c.derived s.data.core.fields = s.data.core.last ∧
      s.data.previous = Inject.Ordered.observations c s.data := by
  rw [← Derived.fixed_iff, ← Inject.Ordered.fixed_iff]
  constructor
  · intro eq
    have same : Inject.Ordered.step c s.data = s.data := congrArg State.data eq
    have flags := congrArg State.flags eq
    simp only [finish, same] at flags
    exact ⟨flags, same⟩
  · rintro ⟨stable, idle⟩
    rw [idle, finish, stable]

theorem fixed_iff :
    step g s = s ↔
      evaluate g.rule g.gates s.data.core.fields s.flags = s.flags ∧
      Derived.watch (current g s).derived s.data.core.fields = s.data.core.last ∧
      s.data.previous = Inject.Ordered.observations (current g s) s.data :=
  finish_fixed_iff g s (current g s)

-- Remove both kinds of calculation and compare with the independent
-- activity experiment. State zero has already consumed one evaluation.
variable (noFormulas : g.formulas = Object.empty) (noHandlers : g.handlers = [])
include noFormulas noHandlers

private theorem idle (data : Inject.Ordered.State N) (x : Flags g.gates)
    (last : data.core.last = Object.empty) (previous : data.previous = []) :
    Inject.Ordered.step (current g ⟨data, x⟩) data = data := by
  rw [Inject.Ordered.fixed_iff, Derived.fixed_iff]
  refine ⟨?_, ?_⟩
  · rw [last]
    apply Object.ext
    intro k
    simp [Derived.read_watch, current, noFormulas]
  · simp [current, previous, Inject.Ordered.observations, noHandlers]

theorem withoutCalculations (seed : Flags g.gates) (input : Object String (Input N)) (n : Nat) :
    let data := Inject.Ordered.initial input
    run g (initialWith g seed input) n =
      ⟨data, Activity.run g.rule g.gates data.core.fields seed (n + 1)⟩ := by
  induction n with
  | zero => rfl
  | succ n ih =>
    dsimp only at ih ⊢
    rw [run, ih, step, idle g noFormulas noHandlers _ _ rfl rfl]
    rfl

theorem divergence_iff (seed : Flags g.gates) (input : Object String (Input N)) :
    Settlement.Diverges (run g (initialWith g seed input)) ↔
      Settlement.Diverges (Activity.run g.rule g.gates
        (Inject.Ordered.initial input).core.fields seed) := by
  let flags := Activity.run g.rule g.gates (Inject.Ordered.initial input).core.fields seed
  have eq (n : Nat) : run g (initialWith g seed input) (n + 1) = run g (initialWith g seed input) n ↔
      flags (n + 2) = flags (n + 1) := by
    rw [withoutCalculations g noFormulas noHandlers, withoutCalculations g noFormulas noHandlers]
    simp [flags]
  constructor
  · intro h n
    cases n with
    | zero => exact fun early => h 0 ((eq 0).mpr (congrArg
        (evaluate g.rule g.gates (Inject.Ordered.initial input).core.fields) early))
    | succ n => exact mt (eq n).mpr (h n)
  · exact fun h n => mt (eq n).mp (h (n + 1))

#print axioms finish_fixed_iff
#print axioms fixed_iff
#print axioms withoutCalculations
#print axioms divergence_iff

end Checks.Recurrence.AfterWrite
