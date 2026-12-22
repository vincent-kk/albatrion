import Checks.Schema.ArrayItems.Insertion

namespace Checks.Scenes.PushBranch

open Wave.Algebra Wave.Schema

-- A uses the incoming branch, B the branch of the proposed array.
-- A separate equality asks whether the committed array itself can judge
-- the original request. It is not a wave or an iterative algorithm.
theorem admission :
    let rule := Checks.Schema.Field.numeric
    let num := fun n => some (Value.number n)
    let initial := Wave.Algebra.Array.ofItems [num 3]
    let closed := fun (xs : Wave.Algebra.Array (Value Nat)) => decide (2 ≤ xs.length)
    let tail := fun (lock : Bool) => if lock then ArrayItems.Tail.forbidden else .omitted
    let applyAt := fun xs => ArrayItems.push [rule] (tail (closed xs)) initial (num 7)
    let proposed := initial.push (num 7)
    let a := applyAt initial
    let b := applyAt proposed
    let fits := fun (xs : Wave.Algebra.Array (Value Nat)) =>
      (tail (closed xs)).allowsLength [rule] xs.length
    fits initial = true ∧ closed initial = false ∧ closed proposed = true ∧
    a = proposed ∧ a.items = [num 3, num 7] ∧ fits a = false ∧
    b = initial ∧ b.items = [num 3] ∧ fits b = true ∧
    ¬ ∃ xs, xs = applyAt xs := by
  intro rule num initial closed tail applyAt proposed a b fits
  refine ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, rfl, ?_⟩
  exact (Checks.Schema.ArrayItems.Insertion.self_admission initial (num 7)
    (fun xs => ([rule], tail (closed xs)))).2.2.mpr ⟨rfl, rfl⟩

#print axioms admission

-- Only the selected branch is rechecked after the one external request.
-- Neither arm has a formula, an entry default, or a repeated push.
#eval IO.println <| Id.run do
  let rule := Checks.Schema.Field.numeric
  let num := fun n => some (Value.number n)
  let initial := Wave.Algebra.Array.ofItems [num 3]
  let closed := fun (xs : Wave.Algebra.Array (Value Nat)) => decide (2 ≤ xs.length)
  let tail := fun (lock : Bool) => if lock then ArrayItems.Tail.forbidden else .omitted
  let applyAt := fun xs => ArrayItems.push [rule] (tail (closed xs)) initial (num 7)
  let proposed := initial.push (num 7)
  let a := applyAt initial
  let b := applyAt proposed
  let cells := fun (xs : Wave.Algebra.Array (Value Nat)) =>
    let lock := closed xs
    let view := ArrayItems.readArray [rule] (tail lock).rule? xs (fun _ r => r.apply)
    let values := xs.items.map fun v =>
      match v with
      | some (.number n) => toString n
      | _ => "undefined"
    ["[" ++ String.intercalate ", " values ++ "]", if lock then "false" else "omitted",
      if (tail lock).allowsLength [rule] xs.length then "yes" else "no", if lock == closed view then "yes" else "no"]
  let row := fun name x y =>
    "| " ++ String.intercalate " | " ([name] ++ cells x ++ cells y) ++ " |"
  return String.intercalate "\n" [
    "| state | A stored | A items | A fits | A fixed | B stored | B items | B fits | B fixed |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    row "initial 0" initial initial,
    row "push(7) wave 0" a b]

-- In this length-only scene a read cannot change the branch. The first
-- request can introduce a vacancy or any stored value. Later requests
-- are judged afresh, including after the original extent is restored.
theorem continuation :
    let rule := Checks.Schema.Field.numeric
    let num := fun n => some (Value.number n)
    let initial := Wave.Algebra.Array.ofItems [num 3]
    let closed := fun (xs : Wave.Algebra.Array (Value Nat)) => decide (2 ≤ xs.length)
    let tail := fun (lock : Bool) => if lock then ArrayItems.Tail.forbidden else .omitted
    let read := fun xs lock => ArrayItems.readArray [rule] (tail lock).rule? xs (fun _ r => r.apply)
    let push := fun xs input => ArrayItems.push [rule] (tail (closed xs)) xs input
    let first := fun input => push initial input
    let second := fun input => push (first input) (num 9)
    let back := fun input => (second input).pop.1
    let retry := fun input => push (back input) (num 9)
    (∀ xs lock, closed (read xs lock) = closed xs) ∧
    ∀ input, (first input).items = [num 3, input] ∧ closed (first input) = true ∧
      (read (first input) true).items = [num 3, input] ∧
      second input = first input ∧
      (second input).pop = (initial, some input) ∧ back input = initial ∧
      closed (back input) = false ∧ (retry input).items = [num 3, num 9] := by
  intro rule num initial closed tail read push first second back retry
  refine ⟨fun _ _ => rfl, ?_⟩
  intro input
  have pop : (second input).pop = (initial, some input) :=
    ArrayItems.pop_push [rule] .omitted initial input rfl
  have restore : back input = initial := congrArg Prod.fst pop
  refine ⟨?_, rfl, ?_, rfl, pop, restore, ?_, ?_⟩
  · change (initial.push input).items = _
    rw [Wave.Algebra.Array.items_push]
    rfl
  · cases input <;> rfl
  · rw [restore]; rfl
  · unfold retry
    rw [restore]
    rfl

#print axioms continuation

-- Each request consumes the branch left by the preceding request.
#eval IO.println <| Id.run do
  let rule := Checks.Schema.Field.numeric
  let num := fun n => some (Value.number n)
  let initial := Wave.Algebra.Array.ofItems [num 3]
  let closed := fun (xs : Wave.Algebra.Array (Value Nat)) => decide (2 ≤ xs.length)
  let tail := fun (lock : Bool) => if lock then ArrayItems.Tail.forbidden else .omitted
  let read := fun xs lock => ArrayItems.readArray [rule] (tail lock).rule? xs (fun _ r => r.apply)
  let push := fun xs input => ArrayItems.push [rule] (tail (closed xs)) xs input
  let first := fun input => push initial input
  let second := fun input => push (first input) (num 9)
  let back := fun input => (second input).pop.1
  let retry := fun input => push (back input) (num 9)
  let cells := fun xs =>
    let lock := closed xs
    let view := read xs lock
    let values := view.items.map fun v =>
      match v with
      | some (.number n) => toString n
      | _ => "undefined"
    ["[" ++ String.intercalate ", " values ++ "]", if lock then "false" else "omitted",
      if (tail lock).allowsLength [rule] view.length then "yes" else "no",
      if lock == closed view then "yes" else "no"]
  let row := fun name (stage : Option (Value Nat) → Wave.Algebra.Array (Value Nat)) =>
    "| " ++ String.intercalate " | " ([name] ++ cells (stage (num 7)) ++ cells (stage none)) ++ " |"
  return String.intercalate "\n" [
    "| input | 7 read | items | fits | fixed | undefined read | items | fits | fixed |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    row "initial" (fun _ => initial), row "push(x)" first, row "push(9)" second,
    row "pop()" back, row "push(9)" retry]

end Checks.Scenes.PushBranch
