import Checks.Schema.Lifecycle.ArrayEntry
import Checks.Schema.Field

namespace Checks.Scenes.MoveAndSwitch

open Wave.Algebra Wave.Schema

-- Compare two existing entry inputs. No rule for selecting one is assumed.
-- Only the length determines the branch. The first position keeps its schema.
theorem entry_inputs :
    let rule := Checks.Schema.Field.numeric
    let num := fun n => some (Value.number n)
    let initial := Wave.Algebra.Array.ofItems [num 3, num 7, num 9]
    let short := fun (a : Wave.Algebra.Array (Value Nat)) => decide (a.length ≤ 2)
    let schemas := fun (two : Bool) => if two then [rule, rule] else [rule]
    let read := fun a two => ArrayItems.readArray (schemas two) none a (fun _ r => r.apply)
    let before := short initial
    let moved := initial.remove 0
    let after := short moved
    let sites := (List.finRange moved.length).filter fun j =>
      (ArrayItems.schemaAt (schemas before) none moved j).isNone &&
      (ArrayItems.schemaAt (schemas after) none moved j).isSome
    let enter := fun (supply : Fin moved.length → Option (Value Nat)) =>
      Wave.Algebra.Array.ofObject moved.length (sites.foldl (fun fields j =>
        fields.write j (Lifecycle.terminal rule (num 5) none (supply j))) moved.fields)
    let a := enter (fun _ => none)
    let b := enter moved.read
    let j : Fin moved.length := ⟨1, by decide⟩
    sites = [j] ∧ before = false ∧ after = true ∧
    (read initial before).items = [num 3, num 7, num 9] ∧
    (read moved before).items = [num 7, num 9] ∧
    ArrayItems.schemaAt (schemas before) none moved j = none ∧
    ArrayItems.schemaAt (schemas after) none moved j = some rule ∧
    (read a after).items = [num 7, num 5] ∧ (read b after).items = [num 7, num 9] ∧
    (∀ supply (k : Fin moved.length),
      (enter supply).read k = if (schemas before).length ≤ k.val ∧ k.val < (schemas after).length then
        Lifecycle.terminal rule (num 5) none (supply k) else moved.read k) ∧
    (∀ supply, short (enter supply) = after) ∧
    (∀ supply, enter supply = a ↔ Lifecycle.terminal rule (num 5) none (supply j) = num 5) := by
  intro rule num initial short schemas read before moved after sites enter a b j
  refine ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, ?_, fun _ => rfl, ?_⟩
  · intro supply k
    exact Checks.Schema.Lifecycle.ArrayEntry.read_at_switch moved (schemas before) (schemas after)
      (fun p => Lifecycle.terminal rule (num 5) none (supply p)) k
  intro supply
  have one : enter supply = moved.write j (Lifecycle.terminal rule (num 5) none (supply j)) := by
    rfl
  rw [one, show a = moved.write j (num 5) from rfl]
  constructor
  · intro eq
    have same := congrArg (fun xs => xs.items[j.val]?) eq
    simpa [Wave.Algebra.Array.items_write, j.isLt] using same
  · intro eq
    rw [eq]

#print axioms entry_inputs

-- No formulas. The length is unchanged by entry, so the selected branch
-- is stable on the next structural check and there is no further entry.
#eval IO.println <| Id.run do
  let rule := Checks.Schema.Field.numeric
  let num := fun n => some (Value.number n)
  let initial := Wave.Algebra.Array.ofItems [num 3, num 7, num 9]
  let short := fun (a : Wave.Algebra.Array (Value Nat)) => decide (a.length ≤ 2)
  let schemas := fun (two : Bool) => if two then [rule, rule] else [rule]
  let read := fun a two => ArrayItems.readArray (schemas two) none a (fun _ r => r.apply)
  let before := short initial
  let moved := initial.remove 0
  let after := short moved
  let sites := (List.finRange moved.length).filter fun j =>
    (ArrayItems.schemaAt (schemas before) none moved j).isNone &&
    (ArrayItems.schemaAt (schemas after) none moved j).isSome
  let enter := fun (supply : Fin moved.length → Option (Value Nat)) =>
    Wave.Algebra.Array.ofObject moved.length (sites.foldl (fun fields j =>
      fields.write j (Lifecycle.terminal rule (num 5) none (supply j))) moved.fields)
  let a := enter (fun _ => none)
  let b := enter moved.read
  let cells := fun xs two =>
    let values := (read xs two).items.map fun v =>
      match v with
      | some (.number n) => toString n
      | _ => "undefined"
    [toString (schemas two).length, "[" ++ String.intercalate ", " values ++ "]",
      if short xs == two then "yes" else "no"]
  let row := fun state left right two =>
    "| " ++ String.intercalate " | " ([state] ++ cells left two ++ cells right two) ++ " |"
  return String.intercalate "\n" [
    "| state | A prefix | A read | A fixed | B prefix | B read | B fixed |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    row "initial 0" initial initial before,
    row "remove(0) before structure" moved moved before,
    row "remove(0) wave 0" a b after]

end Checks.Scenes.MoveAndSwitch
