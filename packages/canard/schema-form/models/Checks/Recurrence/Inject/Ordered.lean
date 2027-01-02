import Checks.Recurrence.Fragments.Inject.Ordered.Laws
import Checks.Schema.Field

namespace Checks.Recurrence.Inject.Ordered

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Wave.Recurrence.Inject.Ordered

#print axioms step
#print axioms batches_eq_of_active_eq
#print axioms last_write
#print axioms no_injection
#print axioms Wave.Recurrence.Inject.Ordered.singleton
#print axioms fixed_iff

-- The first handler changes q and result. The second reads the original q.
-- The formula sees that change only in the following wave.
private def rate : Unary Nat (Option Nat) := ⟨"q", fun n => n.map (· * 10)⟩

private def first : Inject.Handler Nat :=
  ⟨"a", fun n _ =>
    let v := some (n.map Value.number)
    (Object.empty.write "q" v).write "result" v⟩

private def second : Inject.Handler Nat :=
  ⟨"b", fun _ root => Object.empty.write "result" (some ((root "q").map Value.number))⟩

private def graph : Schema Nat :=
  ⟨{ rule := Checks.Schema.Field.numeric, formulas := Object.empty.write "result" (some rate.asFormula) },
    [first, second]⟩

private def input := initial (((Object.empty.write "a" (some (.number 1))).write
  "b" (some (.number 7))).write "q" (some (.number 2)))
private def next := step graph input
private def finalState := step graph next

theorem simultaneous :
    Derived.request graph.derived input.core "result" = some (some (.number 20)) ∧
    next.core.fields.read "q" = some (.number 1) ∧
    next.core.fields.read "result" = some (.number 2) := by
  let a := Inject.writes ⟨graph.derived, first⟩ ⟨input.core, none⟩
  let b := Inject.writes ⟨graph.derived, second⟩ ⟨input.core, none⟩
  exact ⟨rfl, last_write graph input "q" _ [] [b] a rfl rfl
    (by intro c mem; obtain rfl := List.mem_singleton.mp mem; rfl),
    last_write graph input "result" _ [a] [] b rfl rfl (by simp)⟩

theorem laterWave :
    Derived.request graph.derived next.core "result" = some (some (.number 10)) ∧
    finalState.core.fields.read "result" = some (.number 10) := by
  have silent : batches graph next = [Object.empty, Object.empty] := rfl
  refine ⟨rfl, ?_⟩
  change (step graph next).core.fields.read "result" = _
  rw [no_injection graph next _ (by simp [silent])]
  rfl

#print axioms simultaneous
#print axioms laterWave

end Checks.Recurrence.Inject.Ordered
