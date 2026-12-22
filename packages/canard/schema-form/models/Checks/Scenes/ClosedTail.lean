import Checks.Schema.Lifecycle.ArrayEntry
import Checks.Recurrence.Fragments.Derived.Basic
import Checks.Schema.Field

namespace Checks.Scenes.ClosedTail

open Wave.Algebra Wave.Schema Wave.Recurrence

-- Compare hiding a previously declared field with passing all original
-- bindings straight to the parent reader for the new branch.
theorem agree_iff_vacant {N : Type} (rules : List (Interpretation N))
    (old : Interpretation N) (a : Wave.Algebra.Array (Value N))
    (j : Fin a.length) (outside : rules.length ≤ j.val) :
    let hidden := ArrayItems.readArray rules (some old) a fun k r v =>
      Lifecycle.observe r (ArrayItems.schemaAt rules none a k).isSome (some v)
    let direct := ArrayItems.readArray rules (ArrayItems.Tail.forbidden (N := N)).rule?
      a (fun _ r => r.apply)
    hidden.length = direct.length ∧ hidden.read j = none ∧ direct.read j = a.read j ∧
      (hidden.read j = direct.read j ↔ a.read j = none) := by
  intro hidden direct
  have h : hidden.read j = none := by
    unfold hidden
    rw [ArrayItems.read_assigned _ _ _ _ _ (ArrayItems.schemaAt_tail _ _ _ _ outside)]
    cases a.read j <;> simp [Checks.Schema.Lifecycle.ArrayEntry.assigned,
      Nat.not_lt_of_le outside, Lifecycle.observe]
  have d : direct.read j = a.read j :=
    ArrayItems.read_extra rules a (fun _ r => r.apply) j outside
  exact ⟨rfl, h, d, by rw [h, d, eq_comm]⟩

-- The selector only reads locked. No edits to the array, no defaults,
-- and no calculations. Both arms retain the same stored original.
theorem round_trip :
    let rule := Checks.Schema.Field.numeric
    let g : Derived.Schema Nat := {rule, formulas := Object.empty}
    let num := fun n => some (Value.number n)
    let initial := Wave.Algebra.Array.ofItems [num 3, num 7]
    let start := Derived.initial ((Object.empty.write "locked" (some (.number 0))).write
      "rows" (some (.array initial)))
    let lock := Derived.setValue start "locked" (.number 1)
    let back := Derived.setValue lock "locked" (.number 0)
    let closed := fun s : Derived.State Nat => decide (g.read s.fields "locked" = some 1)
    let rows := fun s : Derived.State Nat => Value.Path.positions (s.fields.read "rows")
    let tail := fun s => if closed s then ArrayItems.Tail.forbidden else .typed rule
    let hidden := fun s => ArrayItems.readArray [rule] (some rule) (rows s) fun j r v =>
      Lifecycle.observe r (ArrayItems.schemaAt [rule] (tail s).rule? (rows s) j).isSome (some v)
    let direct := fun s => ArrayItems.readArray [rule] (tail s).rule? (rows s) (fun _ r => r.apply)
    closed start = false ∧ closed lock = true ∧ closed back = false ∧
    rows start = initial ∧ rows lock = initial ∧ rows back = initial ∧
    (hidden start).items = initial.items ∧ (direct start).items = initial.items ∧
    (hidden lock).items = [num 3, none] ∧ (direct lock).items = initial.items ∧
    (tail lock).allowsLength [rule] (hidden lock).length = false ∧
    (tail lock).allowsLength [rule] (direct lock).length = false ∧
    (hidden back).items = initial.items ∧ (direct back).items = initial.items :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

#print axioms agree_iff_vacant
#print axioms round_trip

-- Each line is wave zero after the one structural check.
#eval IO.println <| Id.run do
  let rule := Checks.Schema.Field.numeric
  let g : Derived.Schema Nat := {rule, formulas := Object.empty}
  let num := fun n => some (Value.number n)
  let initial := Wave.Algebra.Array.ofItems [num 3, num 7]
  let start := Derived.initial ((Object.empty.write "locked" (some (.number 0))).write
    "rows" (some (.array initial)))
  let lock := Derived.setValue start "locked" (.number 1)
  let back := Derived.setValue lock "locked" (.number 0)
  let closed := fun s : Derived.State Nat => decide (g.read s.fields "locked" = some 1)
  let rows := fun s : Derived.State Nat => Value.Path.positions (s.fields.read "rows")
  let tail := fun s => if closed s then ArrayItems.Tail.forbidden else .typed rule
  let hidden := fun s => ArrayItems.readArray [rule] (some rule) (rows s) fun j r v =>
    Lifecycle.observe r (ArrayItems.schemaAt [rule] (tail s).rule? (rows s) j).isSome (some v)
  let direct := fun s => ArrayItems.readArray [rule] (tail s).rule? (rows s) (fun _ r => r.apply)
  let showArray := fun (a : Wave.Algebra.Array (Value Nat)) =>
    let parts := a.items.map fun v =>
      match v with
      | some (.number n) => toString n
      | _ => "undefined"
    "[" ++ String.intercalate ", " parts ++ "]"
  let row := fun name s selected =>
    let fits := fun (a : Wave.Algebra.Array (Value Nat)) =>
      if (tail s).allowsLength [rule] a.length then "yes" else "no"
    "| " ++ String.intercalate " | " [name, showArray (rows s),
      showArray (hidden s), fits (hidden s), showArray (direct s), fits (direct s),
      if closed s == selected then "yes" else "no"] ++ " |"
  return String.intercalate "\n" [
    "| input | stored | A read | A fits | B read | B fits | fixed |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    row "initial" start false, row "locked = 1" lock true, row "locked = 0" back false]

end Checks.Scenes.ClosedTail
