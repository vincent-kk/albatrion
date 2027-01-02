import Checks.Schema.Lifecycle.ArrayEntry
import Checks.Schema.Field

namespace Checks.Scenes.InsertAndSwitch

open Wave.Algebra Wave.Schema

-- One newly declared position. At the insertion site the input is direct.
-- At any other extra position the old additional value is discarded.
theorem same_arrays :
    let rule := Checks.Schema.Field.numeric
    let num := fun n => some (Value.number n)
    let initial := Wave.Algebra.Array.ofItems [num 3, num 7]
    let full := fun (xs : Wave.Algebra.Array (Value Nat)) => decide (3 ≤ xs.length)
    let schemas := fun (two : Bool) => if two then [rule, rule] else [rule]
    let read := fun xs two => ArrayItems.readArray (schemas two) none xs (fun _ r => r.apply)
    let before := full initial
    let insert := fun i => ArrayItems.insert (schemas before) .omitted initial i (num 7)
    let left := insert 1
    let right := insert initial.length
    let sites := fun xs : Wave.Algebra.Array (Value Nat) =>
      (List.finRange xs.length).filter fun j =>
        (ArrayItems.schemaAt (schemas before) none xs j).isNone &&
        (ArrayItems.schemaAt (schemas (full xs)) none xs j).isSome
    let enter := fun i =>
      let xs := insert i
      Wave.Algebra.Array.ofObject xs.length ((sites xs).foldl (fun fields j =>
        let raw := if j.val = i then xs.read j else none
        fields.write j (Lifecycle.terminal rule (num 5) none raw)) xs.fields)
    let a := enter 1
    let b := enter initial.length
    let j : Fin left.length := ⟨1, by decide⟩
    sites left = [j] ∧ sites right = [j] ∧
    before = false ∧ full left = true ∧ full right = true ∧
    right = ArrayItems.push (schemas before) .omitted initial (num 7) ∧
    left = right ∧ (read left before).items = [num 3, num 7, num 7] ∧
    ArrayItems.schemaAt (schemas before) none left j = none ∧
    ArrayItems.schemaAt (schemas (full left)) none left j = some rule ∧
    full a = true ∧ full b = true ∧
    (read a (full a)).items = [num 3, num 7, num 7] ∧
    (read b (full b)).items = [num 3, num 5, num 7] ∧
    (∀ i (k : Fin (insert i).length),
      (enter i).read k = if (schemas before).length ≤ k.val ∧
          k.val < (schemas (full (insert i))).length then
        Lifecycle.terminal rule (num 5) none (if k.val = i then (insert i).read k else none)
      else (insert i).read k) ∧
    ¬ ∃ f : Wave.Algebra.Array (Value Nat) → Wave.Algebra.Array (Value Nat) →
        Wave.Algebra.Array (Value Nat),
      f initial left = a ∧ f initial right = b := by
  intro rule num initial full schemas read before insert left right sites enter a b j
  refine ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, ?_, ?_⟩
  · intro i k
    exact Checks.Schema.Lifecycle.ArrayEntry.read_at_switch (insert i)
      (schemas before) (schemas (full (insert i))) (fun p =>
        Lifecycle.terminal rule (num 5) none (if p.val = i then (insert i).read p else none)) k
  rintro ⟨f, h₁, h₂⟩
  have eq : a = b := h₁.symm.trans h₂
  have atOne := congrArg (fun xs => (read xs (full xs)).items[1]?) eq
  change some (some (Value.number (7 : Nat))) = some (some (Value.number 5)) at atOne
  cases atOne

#print axioms same_arrays

-- No calculations. Entry leaves the length condition unchanged.
#eval IO.println <| Id.run do
  let rule := Checks.Schema.Field.numeric
  let num := fun n => some (Value.number n)
  let initial := Wave.Algebra.Array.ofItems [num 3, num 7]
  let full := fun (xs : Wave.Algebra.Array (Value Nat)) => decide (3 ≤ xs.length)
  let schemas := fun (two : Bool) => if two then [rule, rule] else [rule]
  let read := fun xs two => ArrayItems.readArray (schemas two) none xs (fun _ r => r.apply)
  let before := full initial
  let insert := fun i => ArrayItems.insert (schemas before) .omitted initial i (num 7)
  let left := insert 1
  let right := insert initial.length
  let sites := fun xs : Wave.Algebra.Array (Value Nat) =>
    (List.finRange xs.length).filter fun j =>
      (ArrayItems.schemaAt (schemas before) none xs j).isNone &&
      (ArrayItems.schemaAt (schemas (full xs)) none xs j).isSome
  let enter := fun i =>
    let xs := insert i
    Wave.Algebra.Array.ofObject xs.length ((sites xs).foldl (fun fields j =>
      let raw := if j.val = i then xs.read j else none
      fields.write j (Lifecycle.terminal rule (num 5) none raw)) xs.fields)
  let a := enter 1
  let b := enter initial.length
  let cells := fun xs two =>
    let values := (read xs two).items.map fun v =>
      match v with
      | some (.number n) => toString n
      | _ => "undefined"
    [toString (schemas two).length, "[" ++ String.intercalate ", " values ++ "]",
      if full xs == two then "yes" else "no"]
  let row := fun state first second x y =>
    "| " ++ String.intercalate " | " ([state] ++ cells first x ++ cells second y) ++ " |"
  return String.intercalate "\n" [
    "| state | insert prefix | insert read | insert fixed | push prefix | push read | push fixed |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    row "initial 0" initial initial before before,
    row "before structure" left right before before,
    row "wave 0" a b (full left) (full right)]

end Checks.Scenes.InsertAndSwitch
