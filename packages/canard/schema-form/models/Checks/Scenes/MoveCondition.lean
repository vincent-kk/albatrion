import Checks.Schema.Lifecycle.ArrayEntry
import Checks.Schema.Field
import Checks.Schema.Activity.Laws

namespace Checks.Scenes.MoveCondition

open Wave.Algebra Wave.Schema

-- Both evaluations use the same post-removal originals. Only the choice
-- of activity for the first condition read differs. The length test
-- activates bonus on both paths. Its default depends on the inner test.
theorem first_read :
    let rule := Checks.Schema.Field.numeric
    let num := fun n => some (Value.number n)
    let rows := Wave.Algebra.Array.ofItems [num 3, num 7]
    let view := fun (xs : Wave.Algebra.Array (Value Nat)) (active : Fin xs.length → Bool) =>
      ArrayItems.readArray [rule] (some rule) xs fun j r v =>
        Lifecycle.observe r (active j) (some v)
    let openRows := view rows (fun _ => true)
    let active := fun (xs : Wave.Algebra.Array (Value Nat)) j =>
      (ArrayItems.schemaAt [rule] ArrayItems.Tail.forbidden.rule? xs j).isSome
    let locked := view rows (active rows)
    let moved := rows.remove 0
    let bySlot := view moved (active moved)
    let byItem := view moved (fun j => active rows ⟨j.val + 1, Nat.succ_lt_succ j.isLt⟩)
    let isSeven := fun (xs : Wave.Algebra.Array (Value Nat)) =>
      match xs.items with
      | [some (.number 7)] => true
      | _ => false
    let fallback := fun (test : Bool) => num (if test then 10 else 0)
    let enabled := fun xs : Wave.Algebra.Array (Value Nat) => decide (xs.length ≤ 1)
    let assess := fun old xs v =>
      let test := isSeven xs
      (test, Lifecycle.update rule (enabled old) (enabled xs) (fallback test) v v)
    let a := assess locked bySlot none
    let b := assess locked byItem none
    let step := fun t : Bool × Option (Value Nat) => assess bySlot bySlot t.2
    let first : Fin moved.length := ⟨0, by decide⟩
    let raw := moved.read first
    openRows.items = [num 3, num 7] ∧ locked.items = [num 3, none] ∧
    locked.length = 2 ∧ bySlot.length = 1 ∧ byItem.length = 1 ∧
    bySlot.items = [num 7] ∧ byItem.items = [none] ∧
    (∀ before after, moved.write first (Lifecycle.update rule before after none raw raw) = moved) ∧
    bySlot.read first ≠ byItem.read first ∧
    (∀ d, Lifecycle.update rule false true d raw raw = raw) ∧
    a = (true, num 10) ∧ b = (false, num 0) ∧
    step a = a ∧ step b ≠ b ∧ step b = (true, num 0) ∧
    ∀ t, assess byItem bySlot t.2 = step t ∧ (step t = t ↔ t.1 = isSeven bySlot) ∧ step (step t) = step t := by
  intro rule num rows view openRows active locked moved bySlot byItem
    isSeven fallback enabled assess a b step first raw
  have boundary := Checks.Schema.Lifecycle.ArrayEntry.first_read_after_remove
    rows 0 1 [rule] (some rule) first rule rfl
  have different := boundary.1.mpr ⟨by decide, rfl, by
    change some (Value.number 7) ≠ none
    exact nofun⟩
  have keep : ∀ d, Lifecycle.update rule false true d raw raw = raw := boundary.2 different
  refine ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl, ?_, different, keep, rfl, rfl, rfl, ?_, rfl, ?_⟩
  · intro before after
    rw [Checks.Schema.Activity.preserves]
    exact moved.write_read first
  · intro eq
    exact Bool.noConfusion (show true = false from congrArg Prod.fst eq)
  · rintro ⟨test, value⟩
    exact ⟨rfl, ⟨fun eq => (congrArg Prod.fst eq).symm,
      fun h => Prod.ext h.symm rfl⟩, rfl⟩

#print axioms first_read

-- After entry, only the selected default and the stored bonus can differ.
-- first_read verifies the fixed-point test and one further step suffices.
#eval IO.println <| Id.run do
  let rule := Checks.Schema.Field.numeric
  let num := fun n => some (Value.number n)
  let rows := Wave.Algebra.Array.ofItems [num 3, num 7]
  let view := fun (xs : Wave.Algebra.Array (Value Nat)) (active : Fin xs.length → Bool) =>
    ArrayItems.readArray [rule] (some rule) xs fun j r v =>
      Lifecycle.observe r (active j) (some v)
  let openRows := view rows (fun _ => true)
  let active := fun (xs : Wave.Algebra.Array (Value Nat)) j =>
    (ArrayItems.schemaAt [rule] ArrayItems.Tail.forbidden.rule? xs j).isSome
  let locked := view rows (active rows)
  let moved := rows.remove 0
  let bySlot := view moved (active moved)
  let byItem := view moved (fun j => active rows ⟨j.val + 1, Nat.succ_lt_succ j.isLt⟩)
  let isSeven := fun (xs : Wave.Algebra.Array (Value Nat)) =>
    match xs.items with
    | [some (.number 7)] => true
    | _ => false
  let fallback := fun (test : Bool) => num (if test then 10 else 0)
  let enabled := fun xs : Wave.Algebra.Array (Value Nat) => decide (xs.length ≤ 1)
  let assess := fun old xs v =>
    let test := isSeven xs
    (test, Lifecycle.update rule (enabled old) (enabled xs) (fallback test) v v)
  let a := assess locked bySlot none
  let b := assess locked byItem none
  let step := fun t : Bool × Option (Value Nat) => assess bySlot bySlot t.2
  let showRows := fun (xs : Wave.Algebra.Array (Value Nat)) =>
    let parts := xs.items.map fun v =>
      match v with
      | some (.number n) => toString n
      | _ => "undefined"
    "[" ++ String.intercalate ", " parts ++ "]"
  let number := fun v => match v with
    | some (Value.number (n : Nat)) => toString n
    | _ => "undefined"
  let cells := fun xs (t : Bool × Option (Value Nat)) =>
    [showRows xs, number (fallback t.1), number t.2, if t.1 == isSeven bySlot then "yes" else "no"]
  let row := fun name wave xs left right =>
    "| " ++ String.intercalate " | " ([name, wave, showRows xs] ++ left ++ right) ++ " |"
  let before := fun name xs =>
    let cols := ["-", "-", "inactive", "yes"]
    row name "0" xs cols cols
  return String.intercalate "\n" [
    "| input | wave | rows | A condition read | A default | A bonus | A fixed | B condition read | B default | B bonus | B fixed |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    before "initial" openRows, before "locked = 1" locked,
    row "remove(0)" "0" bySlot (cells bySlot a) (cells byItem b),
    row "" "1" bySlot (cells bySlot (step a)) (cells bySlot (step b))]

end Checks.Scenes.MoveCondition
