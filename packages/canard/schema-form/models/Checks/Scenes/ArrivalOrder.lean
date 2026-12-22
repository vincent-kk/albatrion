import Checks.Recurrence.Fragments.Inject.Laws
import Checks.Schema.Field

namespace Checks.Scenes.ArrivalOrder

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence

-- Only result and the two observations can change within an input.
-- Both handlers copy their own source and never read the result.
-- Project the two ordered overlays onto their sole target.
theorem histories :
    let rule := Checks.Schema.Field.numeric
    let g : Derived.Schema Nat := {rule, formulas := Object.empty}
    let gate := fun (s : Derived.State Nat) (k : String) =>
      decide (g.read s.fields (if k = "a" then "left" else "right") = some 1)
    let obs := fun (s : Derived.State Nat) k =>
      if gate s k then some (g.read s.fields k) else none
    let seen := fun s => (obs s "a", obs s "b")
    let History := Option (Option Nat) × Option (Option Nat)
    let request := fun (s : Derived.State Nat) (k : String) (p : Option (Option Nat)) =>
      let h : Inject.Handler Nat := ⟨k, fun v _ => Object.empty.write "result" (some (v.map Value.number))⟩
      if gate s k then Inject.writes ⟨g, h⟩ ⟨s, p⟩ else Object.empty
    let advance := fun s (t : Option (Value Nat) × History) =>
      let batches := [request s "a" t.2.1, request s "b" t.2.2]
      let base := Object.empty.write "result" t.1
      ((batches.foldl Object.overlay base).read "result", seen s)
    let load := fun (left : Bool) (x : Nat) =>
      let flags := (Object.empty.write "left" (some (.number (if left then 1 else 0)))).write
        "right" (some (.number (if left then 0 else 1)))
      Derived.initial (flags.write (if left then "a" else "b") (some (.number x)))
    let patch := (((((Object.empty.write "left" (some (.number 1))).write "right"
      (some (.number 1))).write "a" (some (.number 7))).write "b" (some (.number 2))).write
      "result" (some (.number 1)) : Object String (Input Nat))
    let current := Derived.initial patch
    let prior := fun left x => (advance (load left x) (none, (none, none))).2
    let edit := fun left x => (current.fields.read "result", prior left x)
    let a := edit true 1
    let b := edit false 1
    let c := edit false 2
    let next := advance current
    a.2 ≠ b.2 ∧ b.2 ≠ c.2 ∧
    next a = next b ∧ (next a).1 = some (.number 2) ∧ (next c).1 = some (.number 7) ∧
    (request current "b" b.2.2).read "result" = some (some (.number 2)) ∧
    (request current "b" c.2.2).read "result" = none ∧
    (∀ (s : Derived.State Nat) (p : History),
      (s.fields.overlay (request s "a" p.1)).overlay (request s "b" p.2) =
        s.fields.write "result" (advance s (s.fields.read "result", p)).1) ∧
    ∀ s t, (advance s t = t ↔ t.2 = seen s) ∧ advance s (advance s t) = advance s t := by
  intro rule g gate obs seen History request advance load patch current prior edit a b c next
  refine ⟨?_, ?_, rfl, rfl, rfl, rfl, rfl, ?_, ?_⟩
  · intro h
    exact Option.some_ne_none (some 1) (congrArg Prod.fst h)
  · intro h
    exact (by decide : some (some 1) ≠ some (some 2)) (congrArg Prod.snd h)
  · intro s p
    apply Object.ext
    intro j
    rw [Object.read_overlay, Object.read_overlay, Object.read_write_at]
    by_cases target : j = "result"
    · subst j
      simp only [advance, List.foldl_cons, List.foldl_nil, Object.read_write,
        Object.read_overlay, ↓reduceIte]
    · have absent (k : String) (prev : Option (Option Nat)) :
          (request s k prev).read j = none := by
        dsimp only [request, Inject.writes]
        split
        · split
          · simp [Object.read_write_at, target]
          · rfl
        · rfl
      simp only [target, ↓reduceIte, absent, Option.getD_none]
  intro s t
  have quiet (k : String) : request s k (obs s k) = Object.empty := by
    unfold request obs
    cases active : gate s k
    · rfl
    · apply Inject.skip_unchanged
      rfl
  have fixed (u : Option (Value Nat) × History) (same : u.2 = seen s) : advance s u = u := by
    apply Prod.ext
    · simp only [advance, same, seen, quiet, List.foldl_cons, List.foldl_nil,
        Object.overlay_empty, Object.read_write]
    · exact same.symm
  exact ⟨⟨fun h => (congrArg Prod.snd h).symm, fixed t⟩, fixed _ rfl⟩

#print axioms histories

-- The fixed-point test and the one-step bound follow from histories.
#eval IO.println <| Id.run do
  let rule := Checks.Schema.Field.numeric
  let g : Derived.Schema Nat := {rule, formulas := Object.empty}
  let gate := fun (s : Derived.State Nat) (k : String) =>
    decide (g.read s.fields (if k = "a" then "left" else "right") = some 1)
  let obs := fun (s : Derived.State Nat) k =>
    if gate s k then some (g.read s.fields k) else none
  let seen := fun s => (obs s "a", obs s "b")
  let History := Option (Option Nat) × Option (Option Nat)
  let request := fun (s : Derived.State Nat) (k : String) (p : Option (Option Nat)) =>
    let h : Inject.Handler Nat := ⟨k, fun v _ => Object.empty.write "result" (some (v.map Value.number))⟩
    if gate s k then Inject.writes ⟨g, h⟩ ⟨s, p⟩ else Object.empty
  let advance := fun s (t : Option (Value Nat) × History) =>
    let batches := [request s "a" t.2.1, request s "b" t.2.2]
    let base := Object.empty.write "result" t.1
    ((batches.foldl Object.overlay base).read "result", seen s)
  let load := fun (left : Bool) (x : Nat) =>
    let flags := (Object.empty.write "left" (some (.number (if left then 1 else 0)))).write
      "right" (some (.number (if left then 0 else 1)))
    Derived.initial (flags.write (if left then "a" else "b") (some (.number x)))
  let patch := (((((Object.empty.write "left" (some (.number 1))).write "right"
    (some (.number 1))).write "a" (some (.number 7))).write "b" (some (.number 2))).write
    "result" (some (.number 1)) : Object String (Input Nat))
  let current := Derived.initial patch
  let prior := fun left x => (advance (load left x) (none, (none, none))).2
  let edit := fun left x => (current.fields.read "result", prior left x)
  let num := fun v => ((numericReading rule v).map toString).getD "undefined"
  let row := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let cells := fun (s : Derived.State Nat) (t : Option (Value Nat) × History) =>
    let read := fun k => if gate s k then num (s.fields.read k) else "inactive"
    let write := fun k p => (((request s k p).read "result").map num).getD "-"
    [read "a", read "b", num t.1, write "a" t.2.1, write "b" t.2.2,
      if t.2 == seen s then "yes" else "no"]
  let arm := fun name => ["a","b","result","a write","b write","fixed"].map (fun c => name ++ " " ++ c)
  let head := ["input","wave"] ++ arm "A" ++ arm "B" ++ arm "C"
  let group := fun (overwrite : Bool) (wave : Nat) =>
    let one := fun left x =>
      let s := if overwrite then current else load left x
      let t := if overwrite then edit left x else (none, (none, none))
      cells s (if wave = 0 then t else advance s t)
    row ([if wave = 1 then "" else if overwrite then "overwrite" else "initial", toString wave] ++
      one true 1 ++ one false 1 ++ one false 2)
  return String.intercalate "\n" [row head, row (head.map fun _ => "---"),
    group false 0, group false 1, group true 0, group true 1]

end Checks.Scenes.ArrivalOrder
