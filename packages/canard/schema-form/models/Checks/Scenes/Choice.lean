import Checks.Recurrence.AfterWrite.Choice
import Checks.Schema.Field

namespace Checks.Scenes.Choice

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Wave.Recurrence.Settlement
open Checks.Recurrence.AfterWrite.Choice

-- A required numeric field equal to 8 selects "then". This covers the
-- entire raw domain of the scenes, including absence at initialization.
theorem condition (x : Option Nat) :
    decide (numericReading Checks.Schema.Field.numeric (x.map Value.number) = some 8) =
      decide (x = some 8) := by
  cases x <;> rfl

-- Both declarations return 8 in B. In C only the "then" result changes.
-- The general classification applies to both with no trace cutoff.
theorem feedback (yes : Nat) :
    let pick := fun x : Option Nat => decide (x = some 8)
    let value := fun b : Bool => some (if b then yes else 8)
    let advance := fun s : Option Nat × Option Bool =>
      let b := pick s.1
      let request := answer value s.2 b (s.1.map Value.number)
      (request.getD s.1, some b)
    let states := fun n : Nat => Nat.rec (motive := fun _ => Option Nat × Option Bool)
      (none, none) (fun _ => advance) n
    states 1 = (some 8, some false) ∧ states 2 = (some yes, some true) ∧
    (states 3 = states 2 ↔ yes = 8) ∧
    (Diverges states ↔ yes ≠ 8) ∧
    (yes ≠ 8 → ∀ n, states (1 + n + 2) = states (1 + n)) := by
  intro pick value advance states
  obtain ⟨_, _, _, bound, cycle, period⟩ := from_empty pick value
  have iffCycle : Diverges states ↔ yes ≠ 8 := by
    rw [cycle]
    simp [pick, value]
  refine ⟨rfl, rfl, ?_, iffCycle, fun h => period (iffCycle.mpr h)⟩
  rw [bound]
  simp [pick, value]

#print axioms condition
#print axioms feedback

-- Print only the displayed prefix. The fixed column compares both the
-- value and the last declaration. Mode never changes within one input.
#eval IO.println <| Id.run do
  let pick := fun x : Option Nat =>
    decide (numericReading Checks.Schema.Field.numeric (x.map Value.number) = some 8)
  let check := fun (key : Option Nat → Option Nat) (yes : Nat)
      (s : Option Nat × Option Bool) =>
    let b := pick (key s.1)
    let req := answer (fun i => some (if i then yes else 8)) s.2 b (s.1.map Value.number)
    let next := (req.getD s.1, some b)
    let label := fun i : Bool => if i then "then" else "else"
    let cells := [(s.1.map toString).getD "undefined", (s.2.map label).getD "-",
      label b, ((req.join).map toString).getD "-", if next == s then "yes" else "no"]
    (next, cells)
  let row := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let head := ["total", "last", "choice", "write", "fixed"]
  let table := fun cols => [row cols, row (cols.map fun _ => "---")]
  let mode := fun n => check (fun _ => some n) 7
  let initial := (none, none)
  let first := (mode 0 initial).1
  let edited := (some 99, first.2)
  let kept := (mode 1 edited).1
  let changed := (mode 8 kept).1
  let back := (mode 0 changed).1
  let line := fun input wave n s =>
    row ([input, toString (wave : Nat), toString n] ++ (mode n s).2)
  let a := table (["A input", "wave", "mode"] ++ head) ++
    [line "initial" 0 0 initial, line "" 1 0 first,
     line "total.setValue(99)" 0 0 edited, line "mode.setValue(1)" 0 1 edited,
     line "mode.setValue(8)" 0 8 kept, line "" 1 8 changed,
     line "mode.setValue(0)" 0 0 changed, line "" 1 0 back]
  let series := fun (yes : Nat) (x : Option Nat) (n : Nat) =>
    let s := Nat.rec (motive := fun _ => Option Nat × Option Bool)
      (x, none) (fun _ prior => (check id yes prior).1) n
    (check id yes s).2
  let arm := fun name => head.map fun col => name ++ " " ++ col
  let bcd := table (["wave"] ++ arm "B" ++ arm "C" ++ arm "D") ++
    (List.range 5).map fun n =>
      row ([toString n] ++ (if n ≤ 2 then series 8 none n else List.replicate 5 "") ++
        series 7 none n ++ (if n ≤ 1 then series 7 (some 7) n else List.replicate 5 ""))
  return String.intercalate "\n" (a ++ [""] ++ bcd)

end Checks.Scenes.Choice
