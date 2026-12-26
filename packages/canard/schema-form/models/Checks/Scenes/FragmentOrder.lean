import Checks.Recurrence.Fragments.Inject.Laws
import Checks.Schema.Field

namespace Checks.Scenes.FragmentOrder

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence

-- Neither source has a slot in the base schema. Fragment a precedes b
-- in the schema but is enabled later. Compare two supplied orders only.
theorem first_appearance :
    let rule := Checks.Schema.Field.numeric
    let g : Derived.Schema Nat := {rule, formulas := Object.empty}
    let active := fun fields => decide (g.read fields "on" = some 1)
    let send := fun key => (⟨g, key, fun v _ =>
      Object.empty.write "result" (some (v.map Value.number))⟩ : Inject.Schema Nat)
    let History := Option (Option Nat) × Option (Option Nat)
    let load := (Derived.initial ((Object.empty.write "on" (some (.number 0))).write
      "b" (some (.number 1))), ((none, none) : History))
    let observe := fun s => (if active s.fields then some (g.read s.fields "a") else none,
      some (g.read s.fields "b"))
    let requests := fun t : Derived.State Nat × History =>
      (if active t.1.fields then Inject.writes (send "a") ⟨t.1, t.2.1⟩ else Object.empty,
       Inject.writes (send "b") ⟨t.1, t.2.2⟩)
    let advance := fun (append : Bool) t =>
      let (a, b) := requests t
      let batches := if append then [b, a] else [a, b]
      ({t.1 with fields := batches.foldl Object.overlay t.1.fields}, observe t.1)
    let ready := advance false load
    let proposed := Derived.mergeObject ready.1
      ((Object.empty.write "on" (some (.number 1))).write "b" (some (.number 2)))
    let fields := reconcile rule "a" active (some (.number 7)) ready.1.fields proposed.fields
    let edit := ({proposed with fields}, ready.2)
    let result := fun t : Derived.State Nat × History => g.read t.1.fields "result"
    let left := advance false edit
    let right := advance true edit
    result ready = some 1 ∧ edit.1.fields.read "a" = some (.number 7) ∧
    (requests edit).1.read "result" = some (some (.number 7)) ∧
    (requests edit).2.read "result" = some (some (.number 2)) ∧
    result left = some 2 ∧ result right = some 7 ∧
    (∀ order t, advance order t = t ↔ observe t.1 = t.2) ∧
    ∀ order, advance order load = ready ∧ ready ≠ load ∧ advance order ready = ready ∧
      advance order edit ≠ edit ∧ advance order (advance order edit) = advance order edit := by
  intro rule g active send History load observe requests advance ready proposed fields edit result left right
  have fixed (order : Bool) (t : Derived.State Nat × History) :
      advance order t = t ↔ observe t.1 = t.2 := by
    constructor
    · exact fun h => congrArg Prod.snd h
    · intro h
      have quiet : requests t = (Object.empty, Object.empty) := by
        unfold requests
        rw [← h]
        apply Prod.ext
        · dsimp only [observe]
          split
          · exact Inject.skip_unchanged _ _ rfl
          · rfl
        · exact Inject.skip_unchanged _ _ rfl
      unfold advance
      rw [quiet]
      cases order <;> simp [h]
  refine ⟨rfl, rfl, rfl, rfl, rfl, rfl, fixed, ?_⟩
  intro order
  refine ⟨?_, ?_, (fixed order ready).mpr rfl, ?_, ?_⟩
  · cases order
    · rfl
    · change ({load.1 with fields := (load.1.fields.overlay (requests load).2).overlay Object.empty}, observe load.1) =
        ({load.1 with fields := (load.1.fields.overlay Object.empty).overlay (requests load).2},
          observe load.1)
      rw [Object.overlay_empty, Object.overlay_empty]
  · intro h
    exact (by decide : some (some 1) ≠ (none : Option (Option Nat)))
      (congrArg (fun t => t.2.2) h)
  · intro h
    exact (by decide : some (some 7) ≠ (none : Option (Option Nat)))
      (congrArg (fun t => t.2.1) h)
  · apply (fixed order _).mpr
    cases order <;> rfl

#print axioms first_appearance

-- Both alternatives have independently proved first fixed points above.
#eval IO.println <| Id.run do
  let rule := Checks.Schema.Field.numeric
  let g : Derived.Schema Nat := {rule, formulas := Object.empty}
  let active := fun fields => decide (g.read fields "on" = some 1)
  let send := fun key => (⟨g, key, fun v _ =>
    Object.empty.write "result" (some (v.map Value.number))⟩ : Inject.Schema Nat)
  let History := Option (Option Nat) × Option (Option Nat)
  let load := (Derived.initial ((Object.empty.write "on" (some (.number 0))).write
    "b" (some (.number 1))), ((none, none) : History))
  let observe := fun s => (if active s.fields then some (g.read s.fields "a") else none,
    some (g.read s.fields "b"))
  let requests := fun t : Derived.State Nat × History =>
    (if active t.1.fields then Inject.writes (send "a") ⟨t.1, t.2.1⟩ else Object.empty,
     Inject.writes (send "b") ⟨t.1, t.2.2⟩)
  let advance := fun (append : Bool) t =>
    let (a, b) := requests t
    let batches := if append then [b, a] else [a, b]
    ({t.1 with fields := batches.foldl Object.overlay t.1.fields}, observe t.1)
  let ready := advance false load
  let proposed := Derived.mergeObject ready.1
    ((Object.empty.write "on" (some (.number 1))).write "b" (some (.number 2)))
  let fields := reconcile rule "a" active (some (.number 7)) ready.1.fields proposed.fields
  let edit := ({proposed with fields}, ready.2)
  let num := fun v => ((numericReading rule v).map toString).getD "undefined"
  let row := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let head := ["input", "wave", "on", "a", "b", "a write", "b write", "A result", "B result", "fixed"]
  let line := fun label n (t u : Derived.State Nat × History) =>
    let read := fun k => num (t.1.fields.read k)
    let write := fun w : Object String (Option (Value Nat)) => ((w.read "result").map num).getD "-"
    row [label, n, read "on", if active t.1.fields then read "a" else "inactive", read "b",
      write (requests t).1, write (requests t).2, read "result", num (u.1.fields.read "result"),
      if t.2 == observe t.1 && u.2 == observe u.1 then "yes" else "no"]
  return String.intercalate "\n" [row head, row (head.map fun _ => "---"),
    line "initial" "0" load load, line "" "1" ready ready,
    line "merge {on: 1, b: 2}" "0" edit edit,
    line "" "1" (advance false edit) (advance true edit)]

end Checks.Scenes.FragmentOrder
