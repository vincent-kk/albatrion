import Checks.Recurrence.Fragments.Inject.Ordered.Laws
import Checks.Schema.Field

namespace Checks.Scenes.InjectOverlap

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Wave.Recurrence.Inject.Ordered

-- With the same incoming fields and requests, only the keys omitted by
-- the later handler can distinguish two calls from just the later call.
-- This compares stored fields only, not the observation histories.
theorem same_fields_iff {N : Type} (fields : Fields N) (base part : Batch N) :
    (fields.overlay base).overlay part = fields.overlay part ↔
      ∀ k, part.read k = none → (fields.overlay base).read k = fields.read k := by
  constructor
  · intro eq k omitted
    have same := congrArg (fun f => Object.read f k) eq
    rw [Object.read_overlay, Object.read_overlay fields part, omitted] at same
    exact same
  · intro agree
    apply Object.ext
    intro k
    rw [Object.read_overlay, Object.read_overlay fields part]
    cases h : part.read k with
    | none => exact agree k h
    | some => rfl

private theorem fixed (start : State Nat) (g : Schema Nat) (empty : g.derived.formulas = Object.empty)
    (stable : observations g (step g start) = observations g start) :
    step g (step g start) = step g start := by
  apply (fixed_iff g _).mpr
  refine ⟨(Derived.fixed_iff _ _).mpr ?_, stable.symm⟩
  apply Object.ext
  intro k
  change (Derived.watch g.derived _).read k = (Derived.watch g.derived _).read k
  simp [Derived.read_watch, empty]

-- Only the selected list differs. The gate is already on at the first
-- observation, so there is no ambiguity about transporting earlier records.
theorem alternatives :
    let send := fun key : String => (⟨"source", fun v _ =>
      Object.empty.write key (some (v.map Value.number))⟩ : Inject.Handler Nat)
    let graph := fun hs => (⟨{rule := Checks.Schema.Field.numeric, formulas := Object.empty}, hs⟩ :
      Schema Nat)
    let a := graph [send "y"]
    let b := graph [send "x", send "y"]
    let start := initial ((Object.empty.write "on" (some (.number 1))).write "source"
      (some (.number 7)))
    let out := fun g k => (step g start).core.fields.read k
    step a start ≠ start ∧ step a (step a start) = step a start ∧
    step b start ≠ start ∧ step b (step b start) = step b start ∧
    out a "x" = none ∧ out a "y" = some (.number 7) ∧
    out b "x" = some (.number 7) ∧ out b "y" = some (.number 7) := by
  intro send graph a b start out
  refine ⟨fun eq => ?_, fixed start a rfl rfl, fun eq => ?_, fixed start b rfl rfl, rfl, rfl, rfl, rfl⟩
  · exact (by decide : ([] : List (Option Nat)) ≠ [some 7]) ((fixed_iff a start).mp eq).2
  · exact (by decide : ([] : List (Option Nat)) ≠ [some 7, some 7]) ((fixed_iff b start).mp eq).2

#print axioms fixed
#print axioms same_fields_iff
#print axioms alternatives

#eval IO.println <| Id.run do
  let send := fun key : String => (⟨"source", fun v _ =>
    Object.empty.write key (some (v.map Value.number))⟩ : Inject.Handler Nat)
  let graph := fun hs => (⟨{rule := Checks.Schema.Field.numeric, formulas := Object.empty}, hs⟩ :
    Schema Nat)
  let a := graph [send "y"]
  let b := graph [send "x", send "y"]
  let start := initial ((Object.empty.write "on" (some (.number 1))).write "source"
    (some (.number 7)))
  let row := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let head := ["wave", "on", "source", "A x", "A y", "A write x", "A write y", "A fixed",
    "B x", "B y", "B write x", "B write y", "B fixed"]
  let showValue := fun v => ((numericReading Checks.Schema.Field.numeric v).map toString).getD "undefined"
  let read := fun s : State Nat => fun k => showValue (s.core.fields.read k)
  let cells := fun g s =>
    let req := fun k => (((batches g s).filterMap fun w => w.read k).getLast?.map showValue).getD "-"
    [read s "x", read s "y", req "x", req "y",
     if s.previous == observations g s then "yes" else "no"]
  let line := fun n sa sb => row ([n, read sa "on", read sa "source"] ++ cells a sa ++ cells b sb)
  return String.intercalate "\n" [row head, row (head.map fun _ => "---"),
    line "0" start start, line "1" (step a start) (step b start)]

-- Hold the chosen declarations fixed and compare the two distinct
-- orders. Empty initial observations make both lists admissible.
theorem conflicting_order :
    let send := fun (key : String) (offset : Nat) =>
      (⟨key, fun v _ => Object.empty.write "result"
        (some (v.map fun n => Value.number (n + offset)))⟩ : Inject.Handler Nat)
    let graph := fun hs => (⟨{rule := Checks.Schema.Field.numeric, formulas := Object.empty}, hs⟩ :
      Schema Nat)
    let load := fun on => initial (((Object.empty.write "on" (some (.number on))).write
      "a" (some (.number 1))).write "b" (some (.number 2)))
    let select := fun (byField : Bool) (s : State Nat) =>
      if numericReading Checks.Schema.Field.numeric (s.core.fields.read "on") = some 1 then
        if byField then graph [send "a" 10, send "b" 0] else graph [send "b" 0, send "a" 10]
      else graph [send "a" 0, send "b" 0]
    let result := fun byField s => (step (select byField s) s).core.fields.read "result"
    result false (load 0) = some (.number 2) ∧ result true (load 0) = some (.number 2) ∧
    result false (load 1) = some (.number 11) ∧ result true (load 1) = some (.number 2) ∧
    ∀ byField on, on = 0 ∨ on = 1 →
      let s := load on
      let g := select byField s
      step g s ≠ s ∧ step g (step g s) = step g s := by
  intro send graph load select result
  refine ⟨rfl, rfl, rfl, rfl, ?_⟩
  intro byField on h
  rcases h with rfl | rfl <;> cases byField <;>
    refine ⟨fun eq => ?_, fixed _ _ rfl rfl⟩ <;>
    exact (List.cons_ne_nil _ _) ((congrArg State.previous eq) : _ = [])

#print axioms conflicting_order

#eval IO.println <| Id.run do
  let send := fun (key : String) (offset : Nat) =>
    (⟨key, fun v _ => Object.empty.write "result"
      (some (v.map fun n => Value.number (n + offset)))⟩ : Inject.Handler Nat)
  let graph := fun hs => (⟨{rule := Checks.Schema.Field.numeric, formulas := Object.empty}, hs⟩ :
    Schema Nat)
  let load := fun on => initial (((Object.empty.write "on" (some (.number on))).write
    "a" (some (.number 1))).write "b" (some (.number 2)))
  let select := fun (byField : Bool) (s : State Nat) =>
    if numericReading Checks.Schema.Field.numeric (s.core.fields.read "on") = some 1 then
      if byField then graph [send "a" 10, send "b" 0] else graph [send "b" 0, send "a" 10]
    else graph [send "a" 0, send "b" 0]
  let row := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let head := ["on", "wave", "a", "b", "A result", "A requests", "A fixed",
    "B result", "B requests", "B fixed"]
  let num := fun v => ((numericReading Checks.Schema.Field.numeric v).map toString).getD "undefined"
  let cells := fun byField s =>
    let g := select byField s
    let req := (batches g s).filterMap fun b => (b.read "result").map num
    [num (s.core.fields.read "result"), if req.isEmpty then "-" else String.intercalate ", " req,
      if s.previous == observations g s then "yes" else "no"]
  let lines := fun on =>
    let s := load on
    let line := fun wave a b => row ([toString on, wave, num (a.core.fields.read "a"),
      num (a.core.fields.read "b")] ++ cells false a ++ cells true b)
    [line "0" s s, line "1" (step (select false s) s) (step (select true s) s)]
  return String.intercalate "\n" ([row head, row (head.map fun _ => "---")] ++ lines 0 ++ lines 1)

end Checks.Scenes.InjectOverlap
