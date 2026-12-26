import Wave.Schema.ArrayItems.Laws

open Wave.Schema.ArrayItems
open Wave.Algebra

#print axioms schemaAt
#print axioms schemaAt_prefix
#print axioms schemaAt_tail
#print axioms schemaAt_write
#print axioms schemas_push
#print axioms readArray
#print axioms read_assigned
#print axioms read_extra
#print axioms extras_unchanged
#print axioms read_shifted

namespace Checks.Schema.ArrayItems

-- A schema can be present on a vacant position. A prefix alone creates no position.
theorem firstVacancy {S X : Type} (s : S) (rest : List S) (items : Option S) :
    let a := (Array.ofItems [] : Wave.Algebra.Array X)
    let schemas := fun (b : Wave.Algebra.Array X) => List.ofFn (schemaAt (s :: rest) items b)
    schemas a = [] ∧
    (a.push none).items = [none] ∧
    schemas (a.push none) = [some s] ∧
    schemas (a.push none).pop.1 = [] := by
  intro a schemas
  refine ⟨rfl, ?_, ?_, ?_⟩
  · simp [a]
  · unfold schemas
    rw [schemas_push]
    rfl
  · rw [Wave.Algebra.Array.pop_push]
    rfl

-- The same schema can serve several positions, whether filled or vacant.
example :
    let a := Array.ofItems [some 1, none, some 2, none]
    List.ofFn (schemaAt ["number", "string"] (some "boolean") a) =
      [some "number", some "string", some "boolean", some "boolean"] := rfl

-- An omitted keyword is distinct from an explicit boolean schema.
example :
    let a := Array.ofItems [some 1, some 2]
    List.ofFn (schemaAt [true] none a) = [some true, none] ∧
    List.ofFn (schemaAt [true] (some false) a) = [some true, some false] :=
  ⟨rfl, rfl⟩

-- Only the prefix has a number rule. Even a failed reading leaves the
-- remaining string, vacancy and explicit null at their original indices.
theorem parentExtras :
    let num := some (Value.number 123)
    let tail := [some (Value.string "007"), none, some Value.null]
    let source := fun x => Array.ofItems (x :: tail)
    let numbers : Wave.Schema.Interpretation Nat :=
      { allows := fun k => decide (k = .number), fallback := fun _ => none }
    let result := fun x => readArray [numbers] none (source x) (fun _ rule => rule.apply)
    let pair := [num, some (.string "007")]
    (readArray [numbers] none (Array.ofItems pair) (fun _ rule => rule.apply)).items = pair ∧
    (result num).items = num :: tail ∧
    (result (some (.string "abc"))).items = none :: tail :=
  ⟨rfl, rfl, rfl⟩

#print axioms parentExtras

-- A failed reading at the destination leaves the moved string in storage.
theorem extraAfterRemove (numbers : Wave.Schema.Interpretation Nat)
    (h : numbers.apply (.string "abc") = none) :
    let raw := some (Value.string (Number := Nat) "abc")
    let a := Array.ofItems [some (.number 123), raw]
    let b := a.remove 0
    b.items = [raw] ∧
    (readArray [numbers] none b (fun _ rule => rule.apply)).items = [none] := by
  intro raw a b
  refine ⟨rfl, ?_⟩
  have first := read_assigned [numbers] none b (fun _ rule => rule.apply)
    ⟨0, Nat.zero_lt_succ 0⟩ (s := numbers) rfl
  exact congrArg (fun x => [x]) (first.trans h)

-- Removing from the reading would discard a string that becomes readable
-- when it moves from a number position to a string position.
theorem middleRemoval :
    let n := some (Value.number 1)
    let old := some (Value.string (Number := Nat) "ok")
    let moved := some (Value.string (Number := Nat) "abc")
    let a := Array.ofItems [n, old, moved]
    let view := fun (b : Wave.Algebra.Array (Value Nat)) =>
      readArray [Value.Kind.number, .string, .number] none b
        (fun _ kind v => if v.kind = kind then some v else none)
    (view a).items = [n, old, none] ∧
    (a.remove 1).items = [n, moved] ∧
    (view (a.remove 1)).items = [n, moved] ∧
    ((view a).remove 1).items = [n, none] :=
  ⟨rfl, rfl, rfl, rfl⟩

#print axioms middleRemoval
#print axioms extraAfterRemove
#print axioms firstVacancy

end Checks.Schema.ArrayItems
