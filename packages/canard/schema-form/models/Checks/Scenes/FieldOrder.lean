import Checks.Recurrence.Inject.FieldOrder
import Checks.Schema.Field

namespace Checks.Scenes.FieldOrder

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence

-- With the fixed source order a, b, every input to this scene has a
-- one-wave bound. The only possible destination is "result".
theorem settlement :
    let g : Derived.Schema Nat := {rule := Checks.Schema.Field.numeric, formulas := Object.empty}
    let obs := fun (s : Derived.State Nat) (k : String) =>
      (k == "a" && g.read s.fields "on" == some 1, g.read s.fields k)
    let issue := fun (s : Derived.State Nat) (k : String) (old : Option (Bool × Option Nat)) =>
      let part := (obs s k).1
      let prev := old.bind fun p => if p.1 = part then some p.2 else none
      let h : Inject.Handler Nat := ⟨k, fun v _ => Object.empty.write "result"
        (some (v.map fun n => Value.number (if part then n + 10 else n)))⟩
      Inject.writes ⟨g, h⟩ ⟨s, prev⟩
    let History := Option (Bool × Option Nat) × Option (Bool × Option Nat)
    let remember := fun s => (some (obs s "a"), some (obs s "b"))
    let advance := fun t : Derived.State Nat × History =>
      let a := issue t.1 "a" t.2.1
      let b := issue t.1 "b" t.2.2
      ({t.1 with fields := (t.1.fields.overlay a).overlay b}, remember t.1)
    ∀ t, (advance t = t ↔ t.2 = remember t.1) ∧ advance (advance t) = advance t := by
  intro g obs issue History remember advance
  have quiet (s : Derived.State Nat) (k : String) :
      issue s k (some (obs s k)) = Object.empty := by
    unfold issue
    apply Inject.skip_unchanged
    simp [obs, Inject.reading, Inject.rootValue]
  have idle (t : Derived.State Nat × History) (h : t.2 = remember t.1) : advance t = t := by
    unfold advance
    rw [h]
    simp only [remember, quiet, Object.overlay_empty]
    exact Prod.ext rfl h.symm
  have omitted (s : Derived.State Nat) (src : String) (old : Option (Bool × Option Nat))
      (k : String) (ne : k ≠ "result") : (issue s src old).read k = none := by
    have outside (fire : Bool) (v : Option (Value Nat)) :
        (if fire then Object.empty.write "result" (some v) else Object.empty).read k = none := by
      cases fire
      · rfl
      · exact Object.read_write_of_ne _ _ _ ne
    dsimp only [issue, Inject.writes]
    exact outside _ _
  intro t
  refine ⟨⟨fun eq => (congrArg Prod.snd eq).symm, idle t⟩, idle _ ?_⟩
  have stable (k : String) (ne : k ≠ "result") :
      g.read (advance t).1.fields k = g.read t.1.fields k := by
    unfold Derived.Schema.read
    simp only [advance, Object.read_overlay, omitted _ _ _ k ne, Option.getD_none]
  change remember t.1 = remember (advance t).1
  simp only [remember, obs, stable "a" (by decide), stable "b" (by decide),
    stable "on" (by decide)]

#print axioms settlement

-- Compare three edits at the same settled starting point.
theorem requests :
    let g : Derived.Schema Nat := {rule := Checks.Schema.Field.numeric, formulas := Object.empty}
    let obs := fun (s : Derived.State Nat) (k : String) =>
      (k == "a" && g.read s.fields "on" == some 1, g.read s.fields k)
    let issue := fun (s : Derived.State Nat) (k : String) (old : Option (Bool × Option Nat)) =>
      let part := (obs s k).1
      let prev := old.bind fun p => if p.1 = part then some p.2 else none
      let h : Inject.Handler Nat := ⟨k, fun v _ => Object.empty.write "result"
        (some (v.map fun n => Value.number (if part then n + 10 else n)))⟩
      Inject.writes ⟨g, h⟩ ⟨s, prev⟩
    let History := Option (Bool × Option Nat) × Option (Bool × Option Nat)
    let remember := fun s => (some (obs s "a"), some (obs s "b"))
    let advance := fun t : Derived.State Nat × History =>
      let a := issue t.1 "a" t.2.1
      let b := issue t.1 "b" t.2.2
      ({t.1 with fields := (t.1.fields.overlay a).overlay b}, remember t.1)
    let load := (Derived.initial (((Object.empty.write "on" (some (.number 0))).write
      "a" (some (.number 1))).write "b" (some (.number 2))), ((none, none) : History))
    let toggle := fun (t : Derived.State Nat × History) (n : Nat) =>
      (Derived.setValue t.1 "on" (.number n), t.2)
    let merge := fun (t : Derived.State Nat × History) (n : Nat) (b : Input Nat) =>
      (Derived.mergeObject t.1 ((Object.empty.write "on" (some (.number n))).write "b" (some b)), t.2)
    let single := toggle (advance load) 1
    let both := merge (advance load) 1 (.number 4)
    let clear := merge (advance load) 1 .undefined
    let result := fun t => g.read (advance t).1.fields "result"
    result load = some 2 ∧ result single = some 11 ∧ result both = some 4 ∧ result clear = none ∧
    (issue single.1 "b" single.2.2).read "result" = none ∧
    (issue both.1 "a" both.2.1).read "result" = some (some (.number 11)) ∧
    (issue clear.1 "b" clear.2.2).read "result" = some none := by
  repeat' first | rfl | constructor

#print axioms requests

-- The first arm toggles the fragment in both directions. The next two
-- arms start again immediately after initialization.
#eval IO.println <| Id.run do
  let g : Derived.Schema Nat := {rule := Checks.Schema.Field.numeric, formulas := Object.empty}
  let obs := fun (s : Derived.State Nat) (k : String) =>
    (k == "a" && g.read s.fields "on" == some 1, g.read s.fields k)
  let issue := fun (s : Derived.State Nat) (k : String) (old : Option (Bool × Option Nat)) =>
    let part := (obs s k).1
    let prev := old.bind fun p => if p.1 = part then some p.2 else none
    let h : Inject.Handler Nat := ⟨k, fun v _ => Object.empty.write "result"
      (some (v.map fun n => Value.number (if part then n + 10 else n)))⟩
    Inject.writes ⟨g, h⟩ ⟨s, prev⟩
  let History := Option (Bool × Option Nat) × Option (Bool × Option Nat)
  let remember := fun s => (some (obs s "a"), some (obs s "b"))
  let advance := fun t : Derived.State Nat × History =>
    let a := issue t.1 "a" t.2.1
    let b := issue t.1 "b" t.2.2
    ({t.1 with fields := (t.1.fields.overlay a).overlay b}, remember t.1)
  let load := (Derived.initial (((Object.empty.write "on" (some (.number 0))).write
    "a" (some (.number 1))).write "b" (some (.number 2))), ((none, none) : History))
  let toggle := fun (t : Derived.State Nat × History) (n : Nat) =>
    (Derived.setValue t.1 "on" (.number n), t.2)
  let merge := fun (t : Derived.State Nat × History) (n : Nat) (b : Input Nat) =>
    (Derived.mergeObject t.1 ((Object.empty.write "on" (some (.number n))).write "b" (some b)), t.2)
  let single := toggle (advance load) 1
  let back := toggle (advance single) 0
  let both := merge (advance load) 1 (.number 4)
  let clear := merge (advance load) 1 .undefined
  let finalOff := toggle (advance clear) 0
  let num := fun v : Option Nat => (v.map toString).getD "undefined"
  let row := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let head := ["input", "wave", "on", "a", "b", "a inject", "result", "a write", "b write", "fixed"]
  let line := fun label wave (t : Derived.State Nat × History) =>
    let read := fun k => num (g.read t.1.fields k)
    let write := fun k prior => (((issue t.1 k prior).read "result").map
      fun v => num (numericReading g.rule v)).getD "-"
    row [label, wave, read "on", read "a", read "b", if (obs t.1 "a").1 then "part" else "base",
      read "result", write "a" t.2.1, write "b" t.2.2, if t.2 == remember t.1 then "yes" else "no"]
  let rows := fun name t => [line name "0" t, line "" "1" (advance t)]
  return String.intercalate "\n" ([row head, row (head.map fun _ => "---")] ++
    rows "initial" load ++ rows "A. on ← 1" single ++ rows "A. on ← 0" back ++
    rows "B. merge {on: 1, b: 4}" both ++ rows "C. merge {on: 1, b: undefined}" clear ++
    rows "C. on ← 0" finalOff)

end Checks.Scenes.FieldOrder
