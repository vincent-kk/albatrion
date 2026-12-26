import Checks.Recurrence.AfterWrite.Laws
import Checks.Scenes.StructureChain

namespace Checks.Scenes.AfterWrite.Price

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity
open Checks.Recurrence.AfterWrite
open Checks.Scenes.StructureChain (rule gates pair)

def mirror : Unary Nat (Option Nat) := ⟨"price", id⟩

variable (hs : List (Inject.Handler Nat))

abbrev form : Schema Nat :=
  ⟨rule, gates, Object.empty.write "copy" (some mirror.asFormula), hs⟩

def priceInput (on n : Nat) : Object String (Input Nat) :=
  ((Object.empty.write "on" (some (.number on))).write
    "mode" (some (.number 1))).write "price" (some (.number n))

def loadWith (x : Flags gates) (on n : Nat) :=
  initialWith (form hs) x (priceInput on n)

def load (x : Flags gates) (n : Nat) := loadWith hs x 1 n

def close (x : Flags gates) (n : Nat) :=
  setValue (form hs) (run (form hs) (load hs x n) 2) "on" (.number 0)

def reopen (x : Flags gates) (n : Nat) :=
  setValue (form hs) (run (form hs) (close hs x n) 2) "on" (.number 1)

def cell (s : State (form hs)) := (current (form hs) s).derived.read s.data.core.fields
def request (s : State (form hs)) :=
  Derived.request (current (form hs) s).derived s.data.core "copy"

private theorem keys (k : String) (h : gates.has k = true) : k = "mode" ∨ k = "price" := by
  have atKey : gates.read k = some (gates.value k h) := by simp [Object.read, h]
  by_cases m : k = "mode"
  · exact .inl m
  by_cases p : k = "price"
  · exact .inr p
  simp [gates, Object.read_write_at, m, p] at atKey

theorem pair_ext {x y : Flags gates} (eq : pair x = pair y) : x = y := by
  funext k h
  rcases keys k h with rfl | rfl
  · exact congrArg Prod.fst eq
  · exact congrArg Prod.snd eq

-- These two comparison cases cover all seeds because only mode matters.
def seed (m : Bool) : Flags gates := fun _ _ => m

theorem loadWith_eq (x : Flags gates) (on n : Nat) :
    loadWith hs x on n = loadWith hs (seed (active gates x "mode")) on n := by
  unfold loadWith initialWith finish
  congr 1
  apply pair_ext
  rfl

theorem load_eq (x : Flags gates) (n : Nat) :
    load hs x n = load hs (seed (active gates x "mode")) n :=
  loadWith_eq hs x 1 n

-- The source data are stable across the calculation part of a wave.
-- Write destinations are checked against the actual handler batches.
def PreservesSources : Prop := ∀ (s : State (form hs)) (b : Inject.Ordered.Batch Nat),
    b ∈ Inject.Ordered.batches (current (form hs) s) s.data →
      ∀ k ∈ ["on", "mode", "price"], b.read k = none

variable (safe : PreservesSources hs)
include safe

theorem keep (s : State (form hs)) (k : String) (mem : k ∈ ["on", "mode", "price"]) :
    (step (form hs) s).data.core.fields.read k = s.data.core.fields.read k := by
  have other : k ≠ "copy" := by simp at mem; rcases mem with rfl | rfl | rfl <;> decide
  refine (Inject.Ordered.no_injection (current (form hs) s) s.data k
    (fun b hb => safe s b hb k mem)).trans ?_
  simp [Derived.request, current, form, Object.read_write_at, other]

private theorem keepEvaluation (s : State (form hs)) (y : Flags gates) :
    evaluate rule gates (step (form hs) s).data.core.fields y =
      evaluate rule gates s.data.core.fields y := by
  funext k h
  have mem : (gates.value k h).source ∈ ["on", "mode", "price"] := by
    rcases keys k h with rfl | rfl
    · exact List.Mem.head _
    · exact List.Mem.tail _ (List.Mem.head _)
  simp only [evaluate, Checks.Schema.Activity.read, keep hs safe s _ mem]

theorem stableFlags (x : Flags gates) (d : Inject.Ordered.State Nat) :
    let s := finish (form hs) x d
    (step (form hs) s).flags = Checks.Recurrence.Activity.run rule gates d.core.fields x 2 ∧
    (run (form hs) s 2).flags = (step (form hs) s).flags := by
  intro s
  have first : (step (form hs) s).flags = evaluate rule gates s.data.core.fields s.flags :=
    keepEvaluation hs safe s s.flags
  refine ⟨first, ?_⟩
  change evaluate rule gates (step (form hs) (step (form hs) s)).data.core.fields
    (step (form hs) s).flags = (step (form hs) s).flags
  rw [keepEvaluation hs safe, keepEvaluation hs safe, first]
  exact (Checks.Scenes.StructureChain.afterTwo d.core.fields x).2

-- After the first wave the flags have stabilized. A second wave suffices
-- for the observation of price. The handlers themselves observe only on.
theorem twoWaves (source : ∀ h ∈ hs, h.source = "on")
    (x : Flags gates) (d : Inject.Ordered.State Nat) :
    let s := finish (form hs) x d
    step (form hs) (run (form hs) s 2) = run (form hs) s 2 := by
  intro s
  let t := step (form hs) s
  have stable : (step (form hs) t).flags = t.flags := (stableFlags hs safe x d).2
  change step (form hs) (step (form hs) t) = step (form hs) t
  rw [fixed_iff]
  have same (k : String) (mem : k ∈ ["on", "mode", "price"]) :
      cell hs (step (form hs) t) k = cell hs t k := by
    simp only [cell, current, Derived.Schema.read, stable, keep hs safe t k mem]
  refine ⟨?_, ?_, ?_⟩
  · change evaluate rule gates (step (form hs) t).data.core.fields
      (step (form hs) t).flags = (step (form hs) t).flags
    rw [← keepEvaluation hs safe (step (form hs) t)]
    exact (stableFlags hs safe s.flags (Inject.Ordered.step (current (form hs) s) s.data)).2
  · apply Object.ext
    intro k
    change _ = (Derived.watch (current (form hs) t).derived t.data.core.fields).read k
    rw [Derived.read_watch, Derived.read_watch]
    by_cases hc : k = "copy"
    · subst k
      exact congrArg (fun v => some [v]) (same "price" (by simp))
    · simp [current, form, Object.read_write_at, hc]
  · change hs.map (fun h => cell hs t h.source) =
      hs.map (fun h => cell hs (step (form hs) t) h.source)
    apply List.map_congr_left
    intro h mem
    exact (same _ (by simp [source h mem])).symm

#print axioms load_eq
#print axioms loadWith_eq
#print axioms stableFlags
#print axioms twoWaves

end Checks.Scenes.AfterWrite.Price
