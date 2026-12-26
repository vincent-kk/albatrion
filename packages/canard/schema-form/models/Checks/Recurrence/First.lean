import Checks.Recurrence.Fragments.First.Laws
import Checks.Schema.Lifecycle.Array
import Checks.Scenes.InjectEntry

namespace Checks.Recurrence.First

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Wave.Recurrence.Inject.Ordered (State)
open Checks.Schema.Lifecycle.Defaults (item blank row quantities)

#print axioms First.select
#print axioms First.view
#print axioms First.read_select
#print axioms First.read_view
#print axioms First.read_on_entry
#print axioms First.view_select_self
#print axioms First.view_idempotent
#print axioms First.step
#print axioms First.run_succ
#print axioms First.step_empty
#print axioms First.read_run
#print axioms First.protected_read
#print axioms First.fixed_iff
#print axioms First.settled_after_step_iff

private def num (n : Nat) := some (Value.number n)
private def rule := Checks.Schema.Field.numeric
private def graph : Inject.Ordered.Schema Nat :=
  ⟨Checks.Scenes.InjectEntry.graph.derived, [Checks.Scenes.InjectEntry.graph.handler]⟩

-- The source is established. Only result is entering in this comparison.
private def candidates (raw d : Option (Value Nat)) :=
  let fields := (Object.empty.write "source" (num 2)).write "result"
    (Lifecycle.start rule true d raw)
  First.select graph.derived (· == "result") fields

theorem priority :
    (candidates (num 99) (num 3)).read "result" = num 99 ∧
    (candidates (num 99) (num 3)).read "source" = none ∧
    (candidates none (num 3)).read "result" = num 3 ∧
    (candidates (some (.string "abc")) (num 3)).read "result" = num 3 ∧
    (candidates (some (.string "abc")) none).read "result" = none ∧
    (candidates (some (.string "007")) (num 3)).read "result" = some (.string "007") :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

-- The unprotected handler overwrites the supplied value on its first call.
private def load : State Nat :=
  Inject.Ordered.initial ((Object.empty.write "source" (some (.number 2))).write
    "result" (some (.number 99)))

theorem firstInjection :
    let keep := First.select graph.derived (fun _ => true) load.core.fields
    (Inject.Ordered.step graph load).core.fields.read "result" = num 2 ∧
    (First.step graph keep load).core.fields.read "result" = num 99 ∧
    (First.step graph keep load).previous = [some 2] :=
  ⟨rfl, rfl, rfl⟩

theorem injectedOnEntry :
    let s := Inject.Ordered.initial (Object.empty.write "source" (some (.number 2)))
    let next := fun raw d => First.step graph (candidates raw d) s
    (next (num 9) (num 3)).core.fields.read "result" = num 9 ∧
    (next none (num 3)).core.fields.read "result" = num 3 ∧
    (next none none).core.fields.read "result" = num 2 :=
  ⟨rfl, rfl, rfl⟩

-- A later handler can choose a target using the protected root. Even
-- a competing request for deletion cannot change that root reading.
private def writers : Inject.Ordered.Schema Nat :=
  ⟨graph.derived, graph.handlers ++ [
    ⟨"source", fun _ root =>
      (Object.empty.write "result" (some none)).write
        (if root "result" = some 99 then "seen" else "other") (some (num 1))⟩]⟩

theorem dynamicTarget :
    let s := First.step writers (candidates (num 99) none)
      (Inject.Ordered.initial (Object.empty.write "source" (some (.number 2))))
    s.core.fields.read "result" = num 99 ∧ s.core.fields.read "seen" = num 1 ∧
    s.core.fields.read "other" = none :=
  ⟨rfl, rfl, rfl⟩

-- A replacement at index zero takes its own current input and schema
-- default. The popped initial row belongs only to the reset baseline.
theorem popThenPush :
    let defaults := Array.ofItems ([] : List (Option (Value Nat)))
    let original := Array.ofItems [item 7]
    let push := fun d v => Lifecycle.push [] (.typed (rule.select [.object]))
      (row d) defaults original.pop.1 v
    quantities (push (num 3) blank) = [some (num 3)] ∧
    quantities (push (num 3) none) = [some (num 3)] ∧
    quantities (push (num 3) (item 9)) = [some (num 9)] ∧
    quantities (push none (item 9)) = [some (num 9)] ∧
    (push none blank).items = [blank] ∧
    (push none none).items = [blank] ∧
    quantities (Lifecycle.startArray (row (num 3)) defaults (some original)) = [some (num 7)] :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

#print axioms priority
#print axioms firstInjection
#print axioms injectedOnEntry
#print axioms dynamicTarget
#print axioms popThenPush

end Checks.Recurrence.First
