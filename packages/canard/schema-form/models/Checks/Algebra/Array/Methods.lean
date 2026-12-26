import Wave.Algebra.Array.Methods.Laws

open Wave.Algebra.Array

#print axioms ofItems
#print axioms length_items
#print axioms getElem?_items
#print axioms read_ofItems
#print axioms items_ofItems
#print axioms ofItems_items
#print axioms length_insert
#print axioms insert_outside
#print axioms getElem?_insert
#print axioms length_remove
#print axioms remove_outside
#print axioms getElem?_remove
#print axioms remove_insert
#print axioms length_push
#print axioms items_push
#print axioms items_write
#print axioms read_push_last
#print axioms write_push_last
#print axioms length_pop
#print axioms pop_last
#print axioms pop_push
#print axioms push_pop
#print axioms length_clear
#print axioms clear_idempotent
#print axioms clear_eq_self
#print axioms pop_empty

namespace Checks.Algebra.Array.Methods

-- Projecting each occupied row to its value commutes with moving positions.
-- The projection need not distinguish equal values or retain observations.
theorem project_moves {X Y : Type} (f : X → Y) (a : Wave.Algebra.Array X)
    (i : Nat) :
    let project := fun rows : Wave.Algebra.Array X => ofItems (rows.items.map (Option.map f))
    project (a.remove i) = (project a).remove i ∧
    ∀ x, project (a.insert i x) = (project a).insert i (x.map f) := by
  intro project
  constructor
  · simp only [project, remove, items_ofItems]
    apply congrArg ofItems
    apply List.ext_getElem?
    intro j
    simp only [List.getElem?_map, List.getElem?_eraseIdx]
    split <;> rfl
  · intro x
    simp only [project, Wave.Algebra.Array.insert, items_ofItems]
    apply congrArg ofItems
    apply List.ext_getElem?
    intro j
    simp only [List.getElem?_map, List.getElem?_insertIdx, List.length_map]
    repeat' first | rfl | split

#print axioms project_moves

private def sample := ofItems [some 1, none, some 3]

-- Removing a vacant position changes the length. Writing none there does not.
theorem writeAndRemoveDiffer :
    (sample.write (1 : Fin 3) none).items = [some 1, none, some 3] ∧
    (sample.remove 1).items = [some 1, some 3] := ⟨rfl, rfl⟩

-- The displaced suffix includes both a vacant and an occupied position.
example : (sample.insert 1 (some 2)).items = [some 1, some 2, none, some 3] := rfl
example : (sample.remove 0).items = [none, some 3] := rfl
example : (sample.insert 3 none).items = [some 1, none, some 3, none] := rfl
example : sample.insert 4 none = sample := insert_outside sample 4 none (by decide)
example : sample.remove 3 = sample := remove_outside sample 3 (by decide)
example : sample.clear.items = [] := rfl

-- Popping a vacancy removes one position. Popping an empty array removes none.
theorem popVacancy :
    (sample.clear.push none).pop = (sample.clear, some none) ∧
    sample.clear.pop = (sample.clear, none) :=
  ⟨pop_push _ _, pop_empty _ rfl⟩

example : sample.pop.1.push (some 3) = sample := push_pop _ _ rfl

#print axioms writeAndRemoveDiffer
#print axioms popVacancy

end Checks.Algebra.Array.Methods
