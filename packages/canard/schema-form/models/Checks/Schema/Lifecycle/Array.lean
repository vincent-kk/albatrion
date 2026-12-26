import Wave.Schema.Lifecycle.Array.Laws
import Checks.Schema.Lifecycle.Defaults

open Wave.Algebra Wave.Schema Wave.Schema.Lifecycle

#print axioms Lifecycle.insert
#print axioms Lifecycle.push
#print axioms entered_kept
#print axioms supplied_skips_fallback
#print axioms inserted_object
#print axioms inserted_array
#print axioms vacant_item
#print axioms drop_array_extra_on_entry
#print axioms replacement_at
#print axioms insert_outside
#print axioms insert_full
#print axioms insert_return
#print axioms move_after_insert
#print axioms pop_after_push
#print axioms move_after_remove
#print axioms removed_end

namespace Checks.Schema.Lifecycle.Array

open Checks.Schema.Lifecycle.Defaults

private def objects := Checks.Schema.Field.numeric.select [.object]
private def num (n : Nat) := some (Value.number n)
private def appendRow (a : Wave.Algebra.Array (Value Nat)) :=
  Lifecycle.push [] (.typed objects) (row none) defaults a blank

-- Only index 0 has a schema. The same [3, 7] can be initial data or
-- the result of inserting 3. Moving 7 back to index 0 preserves it.
theorem movingExtra :
    let numbers := Checks.Schema.Field.numeric
    let first := Array.ofItems [num 7]
    let pair := Array.ofItems [num 3, num 7]
    let pushedRight := ArrayItems.insert [numbers] .omitted first 0 (num 3)
    let view := fun a => ArrayItems.readArray [numbers] none a (fun _ r => r.apply)
    pushedRight = pair ∧ (view pushedRight).items = [num 3, num 7] ∧
    pushedRight.remove 0 = first ∧ (view (pair.remove 0)).items = [num 7] :=
  ⟨rfl, rfl, rfl, rfl⟩

-- No array operation: the new branch extends the prefix to index 1.
-- The original 7 is readable, but belongs to the old extra position.
theorem stationaryExtra :
    let numbers := Checks.Schema.Field.numeric
    let pair := Array.ofItems [num 3, num 7]
    let j : Fin pair.length := ⟨1, by decide⟩
    let view := fun a => ArrayItems.readArray [numbers, numbers] none a (fun _ r => r.apply)
    let enter := fun own =>
      let cleared := pair.write j none
      let child := fun (_ : Nat) => terminal numbers own
      cleared.write j (atIndex child (Array.ofItems []) j.val (cleared.read j))
    ArrayItems.schemaAt [numbers] none pair j = none ∧
    ArrayItems.schemaAt [numbers, numbers] none pair j = some numbers ∧
    (view pair).items = [num 3, num 7] ∧
    (enter none).items = [num 3, none] ∧
    (view (enter none)).items = [num 3, none] ∧
    (view (enter (num 5))).items = [num 3, num 5] :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

theorem successivePush :
    let a := appendRow (Array.ofItems [])
    let b := appendRow a
    let c := appendRow b
    quantities a = [some (num 1)] ∧
    quantities b = [some (num 1), some (num 2)] ∧
    quantities c = [some (num 1), some (num 2), some none] :=
  ⟨rfl, rfl, rfl⟩

-- A read alone cannot populate a vacancy. A new object field runs its entry rule.
theorem vacantObjectEntry :
    let empty := Array.ofItems ([] : List (Option (Value Nat)))
    let readRows := fun a => ArrayItems.readArray [] (some objects) a (fun _ r => r.apply)
    let entered := Lifecycle.push [] (.typed objects) (row (num 5)) empty empty none
    (readRows (empty.push none)).items = [none] ∧
    quantities (readRows entered) = [some (num 5)] ∧
    entered = Lifecycle.push [] (.typed objects) (row (num 5)) empty empty blank :=
  ⟨rfl, rfl, rfl⟩

-- Only insertion supplies an empty object. Replacement preserves a vacancy.
theorem vacantObjectWithoutDefault :
    let empty := Array.ofItems ([] : List (Option (Value Nat)))
    let addRow := Lifecycle.push [] (.typed objects) (row none) empty empty
    let readRows := fun a => ArrayItems.readArray [] (some objects) a (fun _ r => r.apply)
    (startArray (row none) empty (some (empty.push none))).items = [none] ∧
    (readRows (addRow none)).items = [blank] ∧
    (readRows (addRow blank)).items = [blank] :=
  ⟨rfl, rfl, rfl⟩

-- Delete qty in the original row while the field stays active.
private def cleared := Value.Path.write (item 1) [.key "qty"] none

theorem cleared_empty : cleared = blank := by
  change some (Value.object ((Object.empty.write "qty" (num 1)).write "qty" none)) = blank
  rw [Object.write_write, show (Object.empty : Object String (Value Nat)).write "qty" none =
    Object.empty from Object.write_read Object.empty "qty"]
  rfl

private def before := Array.ofItems [cleared]
private def add (i : Nat) :=
  Lifecycle.insert [] (.typed objects) (row none) defaults before i blank

-- The same cleared value, its copy, and duplicate entries all start afresh.
theorem replacement :
    let replace := fun a => startArray (row (num 5)) (Array.ofItems []) (some a)
    quantities before = [some none] ∧
    quantities (replace before) = [some (num 5)] ∧
    replace before = replace (Array.ofItems [blank]) ∧
    quantities (replace (Array.ofItems [cleared, cleared])) =
      [some (num 5), some (num 5)] := by
  refine ⟨rfl, rfl, ?_, rfl⟩
  rw [before, cleared_empty]

-- With the same raw input shape, insertion moves a cleared field while
-- replacement starts both rows under the positional defaults.
theorem replaceVsInsert :
    let supplied := before.insert 0 blank
    quantities (startArray (row none) defaults (some supplied)) =
      [some (num 1), some (num 2)] ∧
    quantities (add 0) = [some (num 1), some none] :=
  ⟨rfl, rfl⟩

theorem movedCleared :
    quantities (add 0) = [some (num 1), some none] ∧
    quantities (appendRow before) = [some none, some (num 2)] ∧
    (add 0).remove 0 = before ∧ (add 0).items[2]? = none :=
  ⟨rfl, rfl, Wave.Algebra.Array.remove_insert _ _ _, rfl⟩

-- Before and after raw arrays alone cannot determine which field appeared.
theorem snapshots_insufficient :
    ¬ ∃ f : Wave.Algebra.Array (Value Nat) → Wave.Algebra.Array (Value Nat) →
        Wave.Algebra.Array (Value Nat),
      ∀ i ≤ before.length, f before (before.insert i blank) = add i := by
  rintro ⟨f, h⟩
  have same : before.insert 0 blank = before.insert 1 blank := by
    unfold before
    rw [cleared_empty]
    rfl
  have eq := (h 0 (by decide)).symm.trans
    ((congrArg (f before) same).trans (h 1 (by decide)))
  have witness := congrArg quantities eq
  change [some (num 1), some none] = [some none, some (num 2)] at witness
  cases witness

-- Each row compares the quantities before and after applying entry defaults.
-- These objects contain only an optional numeric qty.
private def readQty (a : Wave.Algebra.Array (Value Nat)) :=
  a.items.map fun x => match (Value.fields x).read "qty" with
  | some (.number n) => some n
  | _ => none

/-- info: [([none, none], [some 1, none]), ([none, none], [none, some 2])] -/
#guard_msgs in
#eval [(readQty (before.insert 0 blank), readQty (add 0)),
       (readQty (before.push blank), readQty (appendRow before))]

#print axioms movingExtra
#print axioms stationaryExtra
#print axioms successivePush
#print axioms vacantObjectEntry
#print axioms vacantObjectWithoutDefault
#print axioms cleared_empty
#print axioms replacement
#print axioms replaceVsInsert
#print axioms movedCleared
#print axioms snapshots_insufficient

end Checks.Schema.Lifecycle.Array
