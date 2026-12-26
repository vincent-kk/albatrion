import Checks.Recurrence.AfterWrite.Transition
import Checks.Scenes.DoubleGift

namespace Checks.Scenes.AfterWrite.GiftComparison

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity
open Checks.Recurrence.AfterWrite
open Gift (count)

section
variable {N : Type} [DecidableEq N] {g : Schema N} (defaults : Fields N) (s : State g)

-- This compares full states, not just the reading at the entering key.
theorem oneEntry (k : String)
    (off : active g.gates s.flags k = false)
    (on : active g.gates (step g s).flags k = true)
    (others : ∀ j, j ≠ k → active g.gates s.flags j = true) :
    Transition.wave defaults (s, Object.empty) =
      (Protection.onEntry k (defaults.read k) s (step g s),
       Protection.selected k (defaults.read k) s (step g s)) := by
  let t := step g s
  simp only [Transition.wave, Protection.advance_empty]
  apply Prod.ext
  · suffices fields : (Transition.complete defaults s t).data.core.fields =
        (Protection.onEntry k (defaults.read k) s t).data.core.fields from
      congrArg (fun f => {t with data.core.fields := f}) fields
    apply Object.ext
    intro j
    by_cases hj : j = k
    · subst j
      exact Transition.entering _ _ _ _ off on
    · exact (Transition.continuing _ _ _ _ (others j hj)).trans
        (Protection.outside _ _ _ _ _ hj).symm
  · apply Object.ext
    intro j
    change (Transition.carry defaults s t Object.empty).read j =
      (Protection.selected k (defaults.read k) s t).read j
    rw [Transition.read_carry]
    by_cases hj : j = k
    · subst j
      simp [t, on, off]
    · simp [others j hj, Protection.selected, First.read_select]

theorem allActive (p : Fields N)
    (before : ∀ j, active g.gates s.flags j = true)
    (after : ∀ j, active g.gates (Protection.advance p s).flags j = true) :
    Transition.wave defaults (s, p) = (Protection.advance p s, p) := by
  have same := Checks.Schema.Activity.ext g.gates
    (fun j => (after j).trans (before j).symm)
  exact Prod.ext (Transition.unchanged _ _ _ same (by simp [before]))
    (Transition.carry_same _ _ _ _ same (by simp [before]))

end

private theorem outside (x : Flags GiftAfterWrite.g.gates) (j : String) (ne : j ≠ count) :
    active GiftAfterWrite.g.gates x j = true := by
  have missing : GiftAfterWrite.g.gates.read j = none := by
    simp [GiftAfterWrite.g, Object.read_write_at, ne]
  simp [active, ← Object.isSome_read, missing]

variable (d seed : Option Nat)

open GiftAfterWrite in
theorem giftEntry :
    let defaults := Object.empty.write count (d.map Value.number)
    Transition.wave defaults (start seed, Object.empty) =
      (opened d seed, Protection.selected count (d.map Value.number) (start seed) (offered seed)) := by
  dsimp only
  rw [oneEntry _ _ count (activation seed).1 (activation seed).2.1 (outside _),
    Object.read_write]
  rfl

open DoubleGift in
theorem doubleEntry :
    Transition.wave Object.empty (start seed, Object.empty) = (opened seed, held seed) :=
  oneEntry _ _ count (opening seed).1 (entered seed) (outside _)

open DoubleGift in
theorem doubleFollowUp :
    Transition.wave Object.empty (opened seed, held seed) = (second seed, held seed) := by
  apply allActive
  · intro j
    by_cases h : j = count
    · subst j; exact entered seed
    · exact outside _ j h
  · intro j
    by_cases h : j = count
    · subst j; rfl
    · exact outside _ j h

open GiftAfterWrite in
theorem giftFixed :
    let next := Transition.wave (g := g) (Object.empty.write count (d.map Value.number))
    let x := (start seed, Object.empty)
    next x ≠ x ∧ next (next x) = next x := by
  dsimp only
  constructor
  · rw [giftEntry]
    exact fun eq => (firstFixed d seed).1 (congrArg Prod.fst eq)
  · apply (Transition.after_wave _ _).mpr
    rw [giftEntry]
    exact release d seed

open DoubleGift in
theorem doubleFixed :
    let next := Transition.wave (g := g) Object.empty
    let x := (start seed, Object.empty)
    next x ≠ x ∧ next (next x) ≠ next x ∧ next (next (next x)) = next (next x) := by
  dsimp only
  rw [doubleEntry]
  refine ⟨fun eq => (firstFixed seed).1 (congrArg Prod.fst eq), ?_, ?_⟩
  · rw [doubleFollowUp]
    exact fun eq => (firstFixed seed).2.1 (congrArg Prod.fst eq)
  · apply (Transition.after_wave _ _).mpr
    rw [doubleFollowUp]
    exact release seed

-- The same first-wave state cannot determine the second wave without
-- information about the protected keys, even with all gate flags available.
open DoubleGift in
theorem needsProtection :
    let first := fun x => Transition.wave Object.empty (start x, Object.empty)
    ¬ ∃ next : S → Option Nat, ∀ x,
      next (first x).1 = cell (Transition.wave Object.empty (first x)).1 count := by
  dsimp only
  rintro ⟨next, all⟩
  apply insufficient
  refine ⟨next, fun x => ?_⟩
  have h := all x
  rw [doubleEntry, doubleFollowUp] at h
  exact h

#print axioms oneEntry
#print axioms allActive
#print axioms giftEntry
#print axioms doubleEntry
#print axioms doubleFollowUp
#print axioms giftFixed
#print axioms doubleFixed
#print axioms needsProtection

private def display (v : Option Nat) := (v.map toString).getD "undefined"

private def row (name : String) (initial fallback : Option Nat)
    (entries : List (Option Nat × Option Nat)) :=
  entries.zipIdx.map fun ((prior, current), i) =>
    "| " ++ String.intercalate " | " [name, display initial, display fallback, toString i,
      display prior, display current] ++ " |"

open GiftAfterWrite in
private def singleRows (fallback initial : Option Nat) :=
  let defaults := Object.empty.write count (fallback.map Value.number)
  let x := start initial
  let y := Transition.wave defaults (x, Object.empty)
  row "Gift" initial fallback [(cell x count, cell x count),
    (cell (opened fallback initial) count, cell y.1 count)]

open DoubleGift in
private def doubleRows (initial : Option Nat) :=
  let x := start initial
  let y := Transition.wave Object.empty (x, Object.empty)
  let z := Transition.wave Object.empty y
  row "DoubleGift" initial none [(cell x count, cell x count),
    (cell (opened initial) count, cell y.1 count), (cell (second initial) count, cell z.1 count)]

#eval IO.println (String.intercalate "\n" (
  ["| schema | initial | default | wave | prior count | common count |",
   "| --- | --- | --- | --- | --- | --- |"] ++
  singleRows (some 3) none ++ singleRows (some 3) (some 2) ++ singleRows (some 3) (some 7) ++
  singleRows none none ++ singleRows none (some 7) ++
  doubleRows (some 7) ++ doubleRows (some 2) ++ doubleRows none))

-- Compare the two proposals at the same boundary, before completing entries.
open DoubleGift in
theorem timing :
    let s := initial g ((Gift.input none).write Gift.wrap (some (.number 0)))
    let p := First.select (current g s).derived (fun _ => true) s.data.core.fields
    let before := Protection.advance p s
    let after : S := {step g s with data := First.view p (step g s).data}
    First.view p s.data = s.data ∧
    request s 0 Gift.wrap = some (some (.number 1)) ∧
    before.data = after.data ∧ cell before Gift.wrap = some 0 ∧
    DoubleGift.enabled before = false ∧ DoubleGift.enabled after = true ∧
    cell before count = none ∧ cell after count = some 2 := by
  intro s p before after
  have ready : First.view p s.data = s.data := First.view_select_self _ _ _
  unfold before
  rw [Protection.ordinary _ _ ready]
  exact ⟨ready, rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

#print axioms timing

open DoubleGift in
#eval IO.println (
  let s := initial g ((Gift.input none).write Gift.wrap (some (.number 0)))
  let p := First.select (current g s).derived (fun _ => true) s.data.core.fields
  let late : S := {step g s with data := First.view p (step g s).data}
  let showCells := fun (u : S) => [display (cell u Gift.wrap), toString (enabled u),
    display (cell u count)]
  String.intercalate "\n" (["| proposal | wrap before | active before | count before | wrap after | active after | count after |",
    "| --- | --- | --- | --- | --- | --- | --- |"] ++
    [("input", s, s), ("first", Protection.advance p s, late)].map fun (n, a, b) =>
      "| " ++ String.intercalate " | " ([n] ++ showCells a ++ showCells b) ++ " |"))

end Checks.Scenes.AfterWrite.GiftComparison
