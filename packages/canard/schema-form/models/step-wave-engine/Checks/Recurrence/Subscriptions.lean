import Checks.Recurrence.Replacement

namespace Checks.Recurrence.Subscriptions

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.AfterWrite

variable {A N : Type} [DecidableEq A] (eval : A → Option N) (p q : Option A)

-- For a fixed observation, test both a missing and a present target.
-- These distinguish no prior observation, a match, and a mismatch.
theorem at_observation (now : A) :
    (∀ target, answer eval p now target = answer eval q now target) ↔
      p.isSome = q.isSome ∧ (p = some now ↔ q = some now) := by
  constructor
  · intro same
    have empty := same none
    have full := same (some .null)
    clear same
    cases p with
    | none =>
      cases q with
      | none => simp
      | some b => by_cases h : b = now <;> simp_all [answer]
    | some a =>
      cases q with
      | none => by_cases h : a = now <;> simp_all [answer]
      | some b =>
        by_cases ha : a = now <;> by_cases hb : b = now <;> simp_all [answer]
  · rintro ⟨present, eqv⟩ target
    unfold answer
    simp only [present, eqv]

-- Before the next observation is known, two different histories can
-- always be separated by some possible input to the generic operation.
theorem all_observations :
    (∀ now target, answer eval p now target = answer eval q now target) ↔ p = q := by
  constructor
  · intro all
    have equal (now : A) := ((at_observation eval p q now).mp (all now)).2
    cases p with
    | some a => exact ((equal a).mp rfl).symm
    | none =>
      cases q with
      | none => rfl
      | some b => exact (equal b).mpr rfl
  · rintro rfl now target
    rfl

-- The same selected expression uses the same references in the same order.
-- Neither a stored subscription tuple nor a previous evaluation is needed.
theorem matches_iff {I : Type} (old now : Derived.Schema N)
    (x y : Fields N) (k : String) (f : Formula N) (previous current : I)
    (same : ∀ e, old.formulas.read k = some e → previous = current → e.sources = f.sources) :
    ((old.formulas.read k).map fun e => (previous, e.readings (old.read x))) =
        some (current, f.readings (now.read y)) ↔
      old.formulas.has k = true ∧ previous = current ∧
        ∀ j ∈ f.sources, old.read x j = now.read y j := by
  rw [← Object.isSome_read]
  cases he : old.formulas.read k with
  | none => simp
  | some e =>
    by_cases tag : previous = current
    · simp [tag, Formula.readings, same e he tag]
    · simp [tag]

-- Compare the two calls directly. On the right, the old tuple is
-- never assembled. The Boolean is local to this comparison.
theorem without_tuple [DecidableEq N] {I : Type} [DecidableEq I]
    (old now : Derived.Schema N) (x y : Fields N)
    (k : String) (f : Formula N) (previous current : I) (target : Option (Value N))
    (same : ∀ e, old.formulas.read k = some e → previous = current → e.sources = f.sources) :
    let args := f.readings (now.read y)
    let prev := old.formulas.read k
    answer (fun z : I × List (Option N) => f.eval z.2)
      (prev.map fun e => (previous, e.readings (old.read x))) (current, args) target =
    answer (fun _ : Bool => f.eval args)
      (prev.map fun _ => decide (previous = current) &&
        f.sources.all fun j => decide (old.read x j = now.read y j)) true target := by
  intro args prev
  have sameTest :
      ((prev.map fun e => (previous, e.readings (old.read x))) = some (current, args)) ↔
      (prev.map fun _ => decide (previous = current) &&
        f.sources.all fun j => decide (old.read x j = now.read y j)) = some true := by
    rw [matches_iff old now x y k f previous current same, ← Object.isSome_read]
    unfold prev
    cases old.formulas.read k <;> simp [List.all_eq_true]
  unfold answer
  simp only [sameTest, Option.isSome_map]

variable [DecidableEq N] {g : Schema N}

-- Even if the writes are later masked or the next input changes the
-- gates, the reference point is the start of the completed calculation.
theorem after_wave (defaults : Fields N) (u : State g × Fields N)
    (ready : First.view u.2 u.1.data = u.1.data) (key : String) (input : Input N) :
    let s := (Transition.wave defaults u).1
    let prior := Derived.watch (current g u.1).derived u.1.data.core.fields
    s.data.core.last = prior ∧ (setValue g s key input).data.core.last = prior := by
  have same := (Transition.histories defaults u.1 u.2 ready).1
  exact ⟨same, same⟩

-- At settlement even the current fields suffice if we recover the
-- subscriptions with the selection that was active at settlement.
theorem settled (s : Derived.State N) (old : Derived.Schema N)
    (fixed : Derived.step old s = s) (key : String) (input : Input N)
    (data : Object String (Input N)) :
    let prior := Derived.watch old s.fields
    (Derived.setValue s key input).last = prior ∧
    (Derived.mergeObject s data).last = prior ∧
    (Derived.overwriteObject s data).last = prior := by
  have same := ((Derived.fixed_iff old s).mp fixed).symm
  exact ⟨same, same, same⟩

#print axioms at_observation
#print axioms all_observations
#print axioms matches_iff
#print axioms without_tuple
#print axioms after_wave
#print axioms settled

end Checks.Recurrence.Subscriptions
