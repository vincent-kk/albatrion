import Wave.Schema.Lifecycle.Array.Laws
import Checks.Schema.Field

namespace Checks.Scenes.MoveHidden

open Wave.Algebra Wave.Schema

-- The two candidate readings differ exactly on a missing interpretation
-- with a readable default. This statement is about readings, not storage.
theorem difference_iff {N : Type} (rule : Interpretation N)
    (raw fallback : Option (Value N)) :
    Field.read rule (Lifecycle.update rule false true fallback raw raw) ≠ Field.read rule raw ↔
    Field.read rule raw = none ∧ Field.read rule fallback ≠ none := by
  rw [Lifecycle.update_appearing]
  cases h : Field.read rule raw with
  | none => simp [Lifecycle.start_unreadable_iff, h]
  | some v => simp [Lifecycle.start_readable rule fallback raw h, h]

-- The branch is already locked before removal. The retained slot moves
-- from a hidden position to the still declared first position.
theorem shift :
    let rule := Checks.Schema.Field.numeric
    let num := fun n => some (Value.number n)
    let initial := Wave.Algebra.Array.ofItems [num 3]
    let own := fun i : Nat => [num 5][i]?.join
    let child := fun i => Lifecycle.terminal rule (own i)
    let tail := fun (locked : Bool) => if locked then ArrayItems.Tail.forbidden else .typed rule
    let active := fun locked (xs : Wave.Algebra.Array (Value Nat)) =>
      fun j => (ArrayItems.schemaAt [rule] (tail locked).rule? xs j).isSome
    let add := fun raw => Lifecycle.push [rule] (tail false) child
      (Wave.Algebra.Array.ofItems []) initial raw
    let view := fun xs (locked : Bool) =>
      ArrayItems.readArray [rule] (some rule) xs fun j r v =>
        Lifecycle.observe r (active locked xs j) (some v)
    let moved := fun raw => (add raw).remove 0
    let enter := fun raw =>
      let xs := moved raw
      let first : Fin xs.length := ⟨0, by change 0 < 1; decide⟩
      let was := active true (add raw) ⟨first.val + 1, Nat.succ_lt_succ first.isLt⟩
      let now := active true xs first
      xs.write first (Lifecycle.update rule was now (own first.val) (xs.read first) (xs.read first))
    (add none).items = [num 3, none] ∧
    (view (add none) true).items = [num 3, none] ∧
    (view (add (num 7)) true).items = [num 3, none] ∧
    (moved none).items = [none] ∧ (moved (num 7)).items = [num 7] ∧
    (view (enter none) true).items = [num 5] ∧
    (view (moved none) true).items = [none] ∧
    (view (enter (num 7)) true).items = [num 7] ∧
    (view (moved (num 7)) true).items = [num 7] :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

#print axioms difference_iff
#print axioms shift

-- The external flag alone selects the branch. Each input is settled
-- after structural evaluation. No formula writes to the flag or the array.
#eval IO.println <| Id.run do
  let rule := Checks.Schema.Field.numeric
  let num := fun n => some (Value.number n)
  let initial := Wave.Algebra.Array.ofItems [num 3]
  let own := fun i : Nat => [num 5][i]?.join
  let child := fun i => Lifecycle.terminal rule (own i)
  let tail := fun (locked : Bool) => if locked then ArrayItems.Tail.forbidden else .typed rule
  let active := fun locked (xs : Wave.Algebra.Array (Value Nat)) =>
    fun j => (ArrayItems.schemaAt [rule] (tail locked).rule? xs j).isSome
  let add := fun raw => Lifecycle.push [rule] (tail false) child
    (Wave.Algebra.Array.ofItems []) initial raw
  let view := fun xs (locked : Bool) =>
    ArrayItems.readArray [rule] (some rule) xs fun j r v =>
      Lifecycle.observe r (active locked xs j) (some v)
  let moved := fun raw => (add raw).remove 0
  let enter := fun raw =>
    let xs := moved raw
    let first : Fin xs.length := ⟨0, by change 0 < 1; decide⟩
    let was := active true (add raw) ⟨first.val + 1, Nat.succ_lt_succ first.isLt⟩
    let now := active true xs first
    xs.write first (Lifecycle.update rule was now (own first.val) (xs.read first) (xs.read first))
  let showArray := fun (xs : Wave.Algebra.Array (Value Nat)) =>
    let values := xs.items.map fun v =>
      match v with
      | some (.number n) => toString n
      | _ => "undefined"
    "[" ++ String.intercalate ", " values ++ "]"
  let pair := fun lock xs ys => [showArray (view xs lock), showArray (view ys lock)]
  let row := fun name lock left right =>
    let one := fun raw => pair lock (left raw) (right raw)
    "| " ++ String.intercalate " | "
      ([name, "0", if lock then "1" else "0"] ++ one none ++ one (num 7)) ++ " |"
  return String.intercalate "\n" [
    "| input | wave | locked | undefined A | undefined B | 7 A | 7 B |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    row "initial" false (fun _ => initial) (fun _ => initial),
    row "push(x)" false add add, row "locked = 1" true add add,
    row "remove(0)" true enter moved]

end Checks.Scenes.MoveHidden
