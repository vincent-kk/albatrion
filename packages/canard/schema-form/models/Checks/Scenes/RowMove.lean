import Checks.Recurrence.Inject.RowMove
import Checks.Algebra.Array.Methods
import Checks.Schema.Field

namespace Checks.Scenes.RowMove

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence

-- Both histories come from settling the same two rows, then editing only copy.
theorem removal :
    let g : Inject.Schema Nat := ⟨{rule := Checks.Schema.Field.numeric, formulas := Object.empty},
      "qty", fun v _ => Object.empty.write "copy" (some (v.map Value.number))⟩
    let start := fun n => Inject.initial (Object.empty.write "qty" (some (.number n)))
    let step := Inject.step g
    let a := step (start 1)
    let b := step (start 2)
    let edit := {b with core := Derived.setValue b.core "copy" (.number 9)}
    let rows := Wave.Algebra.Array.ofItems [some a, some edit]
    let kept := (rows.remove 0).items[0]?.join.get (by rfl)
    let index := {a with core := {a.core with fields := kept.core.fields}}
    let copy := fun s => Inject.rootValue g s "copy"
    let project := fun xs : Wave.Algebra.Array (Inject.State Nat) =>
      Wave.Algebra.Array.ofItems (xs.items.map (Option.map fun t => Value.object t.core.fields))
    step a = a ∧ step b = b ∧ copy a = some 1 ∧ copy b = some 2 ∧
    step edit = edit ∧ kept = edit ∧ copy kept = some 9 ∧
    Inject.fires g kept = false ∧ Inject.fires g index = true ∧
    copy index = some 9 ∧ copy (step index) = some 2 ∧ step (step index) = step index ∧
    project (rows.remove 0) = (project rows).remove 0 := by
  intro g start step a b edit rows kept index copy project
  have settled (s : Inject.State Nat) : step (step s) = step s := by
    apply (Inject.settled_after_step_iff g s).mpr
    constructor
    · unfold Inject.reading Inject.rootValue Derived.Schema.read
      have skip : (Inject.writes g s).read "qty" = none := by
        unfold Inject.writes
        split
        · simp [g, Object.read_write_at]
        · rfl
      rw [show g.handler.source = "qty" from rfl, Inject.read_omitted _ _ _ skip]
      rfl
    · intro k expr h
      simp [g] at h
  have quiet : step edit = edit := by
    apply (Inject.fixed_iff g edit).mpr
    refine ⟨(Derived.fixed_iff _ _).mpr ?_, rfl⟩
    apply Object.ext
    intro k
    rfl
  exact ⟨settled _, settled _, rfl, rfl, quiet, rfl, rfl, rfl, rfl, rfl, rfl, settled _,
    (Checks.Algebra.Array.Methods.project_moves (fun t => Value.object t.core.fields) rows 0).1⟩

#print axioms removal

-- Both arms contain the same surviving row. Only the record differs.
#eval IO.println <| Id.run do
  let g : Inject.Schema Nat := ⟨{rule := Checks.Schema.Field.numeric, formulas := Object.empty},
    "qty", fun v _ => Object.empty.write "copy" (some (v.map Value.number))⟩
  let start := fun n => Inject.initial (Object.empty.write "qty" (some (.number n)))
  let step := Inject.step g
  let a := step (start 1)
  let b := step (start 2)
  let edit := {b with core := Derived.setValue b.core "copy" (.number 9)}
  let rows := Wave.Algebra.Array.ofItems [some a, some edit]
  let kept := (rows.remove 0).items[0]?.join.get (by rfl)
  let index := {a with core := {a.core with fields := kept.core.fields}}
  let copy := fun s => Inject.rootValue g s "copy"
  let showN := fun n : Option Nat => (n.map toString).getD "undefined"
  let cells := fun s =>
    [showN (Inject.reading g s), showN (copy s), (s.previous.map showN).getD "-",
     if Inject.fires g s then "yes" else "no", if Inject.fires g s then "no" else "yes"]
  let row := fun name w left right =>
    "| " ++ String.intercalate " | " ([name, w] ++ cells left ++ cells right) ++ " |"
  return String.intercalate "\n" [
    "| input | wave | A qty | A copy | A prior | A fires | A fixed | B qty | B copy | B prior | B fires | B fixed |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    row "initial row 0" "0" (start 1) (start 1), row "" "1" a a,
    row "initial row 1" "0" (start 2) (start 2), row "" "1" b b,
    row "row 1 copy = 9" "0" edit edit,
    row "remove(0)" "0" kept index, row "" "1" (step kept) (step index)]

end Checks.Scenes.RowMove
