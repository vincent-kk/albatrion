import Checks.Recurrence.Fragments.Inject.Laws
import Checks.Schema.Field

namespace Checks.Scenes.InjectSwitch

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Wave.Recurrence.Inject

-- No handler writes the source or the selector. A fixed single handler
-- retains its observation across changes to the selector. In the other
-- arm, changing the selector replaces the declaration at the same field.
theorem round_trip :
    let graph : Derived.Schema Nat := { rule := Checks.Schema.Field.numeric, formulas := Object.empty }
    let on := fun s : State Nat => decide (graph.read s.core.fields "on" = some 1)
    let schema := fun (inside : Bool) (s : State Nat) =>
      let part := on s
      let send := fun (v : Option Nat) (root : RootValue Nat) =>
        let toY := if inside then decide (root "on" = some 1) else part
        Object.empty.write (if toY then "y" else "x") (some (v.map Value.number))
      (⟨graph, "source", send⟩ : Schema Nat)
    let put := fun inside (s : State Nat) (k : String) (n : Nat) =>
      let t := {s with core := Derived.setValue s.core k (.number n)}
      if inside || on s == on t then t else {t with previous := none}
    let load := initial ((Object.empty.write "on" (some (.number 1))).write "source"
      (some (.number 7)))
    let advance := fun inside s => step (schema inside s) s
    let edit := fun inside => put inside (advance inside load) "y" 99
    let off := fun inside => put inside (edit inside) "on" 0
    let back := fun inside => put inside (advance inside (off inside)) "on" 1
    let change := fun inside => put inside (advance inside (back inside)) "source" 8
    let calls := fun inside s => fires (schema inside s) s
    let read := fun (s : State Nat) k => graph.read s.core.fields k
    (∀ inside, calls inside load = true ∧ read (advance inside load) "y" = some 7 ∧
      calls inside (edit inside) = false ∧
      calls inside (change inside) = true ∧ read (advance inside (change inside)) "y" = some 8) ∧
    calls false (off false) = true ∧ calls true (off true) = false ∧
    read (advance false (off false)) "x" = some 7 ∧
    read (advance true (off true)) "x" = none ∧
    calls false (back false) = true ∧ calls true (back true) = false ∧
    read (advance false (back false)) "x" = some 7 ∧
    read (advance false (back false)) "y" = some 7 ∧
    read (advance true (back true)) "y" = some 99 := by
  constructor
  · intro inside
    cases inside <;> repeat' first | rfl | constructor
  · repeat' first | rfl | constructor

-- With no formulas stored or selected, the source observation alone
-- tests equality of full states for a fixed declaration.
theorem idle_iff (g : Schema Nat) (s : State Nat)
    (empty : g.derived.formulas = Object.empty) (prior : s.core.last = Object.empty) :
    step g s = s ↔ fires g s = false := by
  have stable : Derived.step g.derived s.core = s.core := by
    apply (Derived.fixed_iff _ _).mpr
    apply Object.ext
    intro k
    simp [Derived.read_watch, empty, prior]
  rw [fixed_iff, and_iff_right stable]
  simp [fires]

#print axioms round_trip
#print axioms idle_iff

-- Each handler writes x or y only, so one observation suffices per input.
#eval IO.println <| Id.run do
  let graph : Derived.Schema Nat := { rule := Checks.Schema.Field.numeric, formulas := Object.empty }
  let on := fun s : State Nat => decide (graph.read s.core.fields "on" = some 1)
  let schema := fun (inside : Bool) (s : State Nat) =>
    let part := on s
    let send := fun (v : Option Nat) (root : RootValue Nat) =>
      let toY := if inside then decide (root "on" = some 1) else part
      Object.empty.write (if toY then "y" else "x") (some (v.map Value.number))
    (⟨graph, "source", send⟩ : Schema Nat)
  let put := fun inside (s : State Nat) (k : String) (n : Nat) =>
    let t := {s with core := Derived.setValue s.core k (.number n)}
    if inside || on s == on t then t else {t with previous := none}
  let load := initial ((Object.empty.write "on" (some (.number 1))).write "source"
    (some (.number 7)))
  let advance := fun inside s => step (schema inside s) s
  let edit := fun inside => put inside (advance inside load) "y" 99
  let off := fun inside => put inside (edit inside) "on" 0
  let back := fun inside => put inside (advance inside (off inside)) "on" 1
  let change := fun inside => put inside (advance inside (back inside)) "source" 8
  let showNumber := fun v => ((numericReading graph.rule v).map toString).getD "undefined"
  let row := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let cells := fun inside s =>
    let g := schema inside s
    let write := fun k => (((writes g s).read k).map showNumber).getD "-"
    let dest := if fires g s then (if on s then "y" else "x") else "-"
    [showNumber (s.core.fields.read "x"), showNumber (s.core.fields.read "y"),
     dest, write "x", write "y", if fires g s then "no" else "yes"]
  let line := fun label wave s a b =>
    row ([label, wave, showNumber (s.core.fields.read "on"), showNumber (s.core.fields.read "source")]
      ++ a ++ b)
  let input := fun label (start : Bool → State Nat) =>
    let a := start false
    let b := start true
    let more := fun inside s => if fires (schema inside s) s then cells inside (advance inside s)
      else List.replicate 6 ""
    let first := line label "0" a (cells false a) (cells true b)
    if fires (schema false a) a || fires (schema true b) b then
      [first, line "" "1" (advance false a) (more false a) (more true b)]
    else [first]
  let arm := fun name => ["x", "y", "send", "write x", "write y", "fixed"].map (fun x => name ++ " " ++ x)
  let head := ["input", "wave", "on", "source"] ++ arm "A" ++ arm "B"
  return String.intercalate "\n" ([row head, row (head.map fun _ => "---")] ++
    input "initial" (fun _ => load) ++ input "y ← 99" edit ++ input "on ← 0" off ++
    input "on ← 1" back ++ input "source ← 8" change)

end Checks.Scenes.InjectSwitch
