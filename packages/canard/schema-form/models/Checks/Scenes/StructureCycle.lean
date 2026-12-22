import Checks.Scenes.ActiveCycle
import Checks.Recurrence.Activity.Laws
import Checks.Recurrence.AfterWrite.Laws
import Wave.Recurrence.Settlement.Laws

namespace Checks.Scenes.StructureCycle

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence
open Checks.Schema.Activity Checks.Recurrence.Activity
open Checks.Scenes.ActiveCycle (gateA gateB conditions one load)

private def rule := Checks.Schema.Field.numeric
private def gates (neg : Bool) : Gates Nat :=
  (Object.empty.write "a" (some gateA)).write "b" (some (gateB neg))

variable {neg : Bool} (f : Fields Nat) (x : Flags (gates neg))

private def pair := (active (gates neg) x "a", active (gates neg) x "b")

-- Equality of these two bits tests the entire variable part of the state.
private theorem pair_ext {x y : Flags (gates neg)} (eq : pair x = pair y) : x = y := by
  funext k h
  by_cases a : k = "a"
  · subst k; exact congrArg Prod.fst eq
  by_cases b : k = "b"
  · subst k; exact congrArg Prod.snd eq
  have atKey : (gates neg).read k = some ((gates neg).value k h) := by simp [Object.read, h]
  simp [gates, Object.read_write_at, a, b] at atKey

-- The outputs of a single evaluation are exactly the earlier truth table.
theorem fromConditions :
    pair (evaluate rule (gates neg) f x) = conditions neg f (pair x).1 (pair x).2 := rfl

private theorem bits (neg a b : Bool) :
    conditions neg f a b =
    (b && one f "b", if neg then !(a && one f "a") else (a && one f "a")) := by
  cases a <;> cases b <;> cases neg <;> rfl

-- If at least one field would not read as 1, the second result is
-- independent of the incoming flags. Reapplying the gates preserves it.
theorem settlesByTwo (other : ¬ (one f "a" = true ∧ one f "b" = true)) :
    let s := run rule (gates neg) f x
    pair (s 2) = (neg && one f "b", neg) ∧ s 3 = s 2 := by
  have two (y : Flags (gates neg)) :
      pair (run rule (gates neg) f y 2) = (neg && one f "b", neg) := by
    simp only [run, fromConditions, bits]
    generalize one f "a" = a at other ⊢
    generalize one f "b" = b at other ⊢
    cases a <;> cases b <;> cases neg <;> simp_all
  exact ⟨two x, pair_ext ((two (evaluate rule (gates neg) f x)).trans (two x).symm)⟩

section Both

variable (both : one f "a" = true ∧ one f "b" = true)
include both

private theorem nextPair :
    pair (evaluate rule (gates neg) f x) =
      ((pair x).2, if neg then !(pair x).1 else (pair x).1) := by
  simp [fromConditions, bits, both.1, both.2]

theorem equalStart (x : Flags (gates false)) :
    evaluate rule (gates false) f x = x ↔ (pair x).1 = (pair x).2 := by
  constructor
  · intro h
    have eq := nextPair f x both
    rw [h] at eq
    exact congrArg Prod.fst eq
  · intro h
    apply pair_ext
    rw [nextPair f x both]
    exact Prod.ext h.symm h

theorem swap (x : Flags (gates false)) (n : Nat) :
    run rule (gates false) f x (n + 2) = run rule (gates false) f x n := by
  apply pair_ext
  rw [run, run, nextPair f _ both, nextPair f _ both]
  rfl

theorem divergesOnSplit (x : Flags (gates false)) (split : (pair x).1 ≠ (pair x).2) :
    Settlement.Diverges (run rule (gates false) f x) :=
  Settlement.oscillation _ (evaluate rule (gates false) f) (fun _ => rfl)
    (start := 0) (period := 2) (by decide) (fun n => swap f both x (0 + n))
    (mt (equalStart f both x).mp split)

theorem complement (x : Flags (gates true)) (n : Nat) :
    let s := run rule (gates true) f x
    pair (s (n + 2)) = (!(pair (s n)).1, !(pair (s n)).2) := by
  simp only [run, nextPair f _ both, ↓reduceIte]

theorem returns (x : Flags (gates true)) (n : Nat) :
    run rule (gates true) f x (n + 4) = run rule (gates true) f x n := by
  apply pair_ext
  rw [complement f both x (n + 2), complement f both x n]
  simp

theorem alwaysDiverges (x : Flags (gates true)) :
    Settlement.Diverges (run rule (gates true) f x) := by
  intro n eq
  have changed := nextPair f (run rule (gates true) f x n) both
  rw [run] at eq
  rw [eq] at changed
  generalize pair (run rule (gates true) f x n) = p at changed
  obtain ⟨a, b⟩ := p
  cases a <;> cases b <;> contradiction

end Both

#print axioms fromConditions
#print axioms settlesByTwo
#print axioms equalStart
#print axioms swap
#print axioms divergesOnSplit
#print axioms complement
#print axioms returns
#print axioms alwaysDiverges

private def seed (neg a b : Bool) : Flags (gates neg) :=
  fun k _ => if k = "a" then a else b

-- All four input configurations are realized, and the table includes
-- witnesses for both branches of the classification.
theorem inputs (neg a b : Bool) :
    pair (seed neg a b) = (a, b) ∧
    (one (load 1) "a" = true ∧ one (load 1) "b" = true) ∧
    one (load 0) "a" = false := ⟨rfl, ⟨rfl, rfl⟩, rfl⟩

#print axioms inputs

-- The same loaded object diverges in the composed wave, even though
-- no expression can request a write. This holds for every input seed.
private def inverted : Checks.Recurrence.AfterWrite.Schema Nat :=
  ⟨rule, gates true, Object.empty, []⟩

open Checks.Recurrence.AfterWrite in
theorem divergesWithoutWrites (x : Flags (gates true)) :
    let input := (Object.empty.write "a" (some (Input.number 1))).write "b" (some (.number 1))
    Settlement.Diverges (Checks.Recurrence.AfterWrite.run inverted (initialWith inverted x input)) :=
  (divergence_iff inverted rfl rfl x _).mpr (alwaysDiverges (load 1) ⟨rfl, rfl⟩ x)

#print axioms divergesWithoutWrites

private def bitsText (p : Bool × Bool) :=
  let bit := fun v : Bool => if v then "1" else "0"
  bit p.1 ++ bit p.2

-- Print a finite prefix even if a fixed point or a repeat occurs earlier.
private def row (a : Nat) (start : Bool × Bool) :=
  let trace := fun neg =>
    let s := run rule (gates neg) (load a) (seed neg start.1 start.2)
    String.intercalate " → " ([0,1,2,3,4].map fun i => bitsText (pair (s i)))
  "| " ++ String.intercalate " | " ["{a: " ++ toString a ++ ", b: 1}",
    bitsText start, trace false, trace true] ++ " |"

#eval IO.println (String.intercalate "\n" (
  ["| initial | input flags | === (0–4) | !== (0–4) |",
   "| --- | --- | --- | --- |"] ++
  [1, 0].flatMap fun n => [(false, false), (false, true), (true, false), (true, true)].map (row n)))

end Checks.Scenes.StructureCycle
