import Wave.Schema.Lifecycle.Array.Laws
import Checks.Schema.Field

namespace Checks.Scenes.TailOrigin

open Wave.Algebra Wave.Schema

-- Keep only the original owned by a field. Freezing leaves it intact and
-- clearing an extra supplies no original, even if the two values coincide.
theorem entry_source {N : Type} (xs : Wave.Algebra.Array (Value N)) (j : Fin xs.length)
    (prior : Option (Interpretation N)) :
    (match prior with
     | none => (xs.write j none).read j
     | some r => Lifecycle.update r true false none (xs.read j) (xs.read j)) =
    prior.bind (fun _ => xs.read j) := by
  cases prior
  · exact Wave.Algebra.Array.read_write xs j none
  · exact Lifecycle.update_active _ _ _ _ _

#print axioms entry_source

-- Both paths arrive at mode 2 in the same schema. They have the same
-- stored values and length. Only the owner of the second value differs.
theorem same_snapshot :
    let rule := Checks.Schema.Field.numeric
    let num := fun n => some (Value.number n)
    let initial := Wave.Algebra.Array.ofItems [num 3]
    let tail := fun (mode : Nat) =>
      if mode = 2 then ArrayItems.Tail.forbidden
      else if mode = 1 then .typed rule else .omitted
    let prior := fun (mode : Nat) => (tail mode).rule?
    let inserted := fun mode => ArrayItems.push [rule] (tail mode) initial (num 7)
    let read := fun mode xs => ArrayItems.readArray [rule] (prior mode) xs (fun _ r => r.apply)
    let locked := fun mode => ArrayItems.readArray [rule] (prior mode) (inserted mode)
      fun j r v => Lifecycle.observe r (ArrayItems.schemaAt [rule] (prior 2) (inserted mode) j).isSome (some v)
    let enter := fun mode (j : Fin (inserted mode).length) =>
      let xs := inserted mode
      let raw := (ArrayItems.schemaAt [rule] (prior mode) xs j).bind fun _ => xs.read j
      xs.write j (Lifecycle.terminal rule (num 5) none raw)
    let field := enter 1 ⟨1, by decide⟩
    let extra := enter 0 ⟨1, by decide⟩
    inserted 1 = inserted 0 ∧ (inserted 1).items = [num 3, num 7] ∧
    (read 1 (inserted 1)).items = (read 0 (inserted 0)).items ∧
    (locked 1).items = [num 3, none] ∧ (locked 0).items = [num 3, num 7] ∧
    (tail 2).allowsLength [rule] (locked 1).length = false ∧
    (tail 2).allowsLength [rule] (locked 0).length = false ∧
    (read 1 field).items = [num 3, num 7] ∧ (read 1 extra).items = [num 3, num 5] ∧
    ¬ ∃ f : Nat → Wave.Algebra.Array (Value Nat) → Wave.Algebra.Array (Value Nat),
      f 2 (inserted 1) = locked 1 ∧ f 2 (inserted 0) = locked 0 := by
  intro rule num initial tail prior inserted read locked enter field extra
  refine ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, ?_⟩
  rintro ⟨f, left, right⟩
  have eq : locked 1 = locked 0 := left.symm.trans right
  have slot := congrArg (fun a => a.items[1]?) eq
  change some (none : Option (Value Nat)) = some (num 7) at slot
  cases slot

#print axioms same_snapshot

-- Only mode selects the branch. No calculation or entry writes to mode.
#eval IO.println <| Id.run do
  let rule := Checks.Schema.Field.numeric
  let num := fun n => some (Value.number n)
  let initial := Wave.Algebra.Array.ofItems [num 3]
  let tail := fun (mode : Nat) =>
    if mode = 2 then ArrayItems.Tail.forbidden
    else if mode = 1 then .typed rule else .omitted
  let prior := fun (mode : Nat) => (tail mode).rule?
  let inserted := fun mode => ArrayItems.push [rule] (tail mode) initial (num 7)
  let read := fun mode xs => ArrayItems.readArray [rule] (prior mode) xs (fun _ r => r.apply)
  let locked := fun mode => ArrayItems.readArray [rule] (prior mode) (inserted mode)
    fun j r v => Lifecycle.observe r (ArrayItems.schemaAt [rule] (prior 2) (inserted mode) j).isSome (some v)
  let enter := fun mode (j : Fin (inserted mode).length) =>
    let xs := inserted mode
    let raw := (ArrayItems.schemaAt [rule] (prior mode) xs j).bind fun _ => xs.read j
    xs.write j (Lifecycle.terminal rule (num 5) none raw)
  let field := enter 1 ⟨1, by decide⟩
  let extra := enter 0 ⟨1, by decide⟩
  let showArray := fun (xs : Wave.Algebra.Array (Value Nat)) =>
    let values := xs.items.map fun v =>
      match v with
      | some (.number n) => toString n
      | _ => "undefined"
    "[" ++ String.intercalate ", " values ++ "]"
  let cells := fun mode stored (view : Wave.Algebra.Array (Value Nat)) =>
    [toString mode, showArray stored, showArray view,
      if (tail mode).allowsLength [rule] view.length then "yes" else "no"]
  let row := fun name a b =>
    "| " ++ String.intercalate " | " ([name, "0"] ++ a ++ b) ++ " |"
  let start := fun m => cells m initial (read m initial)
  let pushed := fun m => cells m (inserted m) (read m (inserted m))
  let shut := fun m => cells 2 (inserted m) (locked m)
  let opened := fun xs => cells 1 xs (read 1 xs)
  return String.intercalate "\n" [
    "| input | wave | A mode | A stored | A read | A fits | B mode | B stored | B read | B fits |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    row "initial" (start 1) (start 0), row "push(7)" (pushed 1) (pushed 0),
    row "mode = 2" (shut 1) (shut 0), row "mode = 1" (opened field) (opened extra)]

end Checks.Scenes.TailOrigin
