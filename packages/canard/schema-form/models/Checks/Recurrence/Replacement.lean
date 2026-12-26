import Checks.Recurrence.AfterWrite.Snapshots

namespace Checks.Recurrence.Replacement

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.AfterWrite

variable {N : Type} [DecidableEq N] (old now : Derived.Schema N)
  (s : Derived.State N) (k : String) (a b : Formula N)

-- The old tuple may belong to a different expression. A recorded empty
-- tuple still counts as a previous subscription.
theorem request (x : Fields N) (last : s.last = Derived.watch old x)
    (before : old.formulas.read k = some a) (after : now.formulas.read k = some b) :
    let args := b.readings (now.read s.fields)
    Derived.request now s k =
      if a.readings (old.read x) = args then none
      else some ((b.eval args).map Value.number) := by
  simp [Derived.request, after, last, Derived.read_watch, before, answer]
  split <;> rfl

-- The old schema can change at several targets at once. If the input
-- has not changed, compare entire states at the selection boundary.
theorem remains_fixed (steady : Derived.step old s = s) :
    Derived.step now s = s ↔
      old.formulas.has = now.formulas.has ∧
      ∀ j e f, old.formulas.read j = some e → now.formulas.read j = some f →
        e.readings (old.read s.fields) = f.readings (now.read s.fields) := by
  rw [Derived.fixed_iff, ← (Derived.fixed_iff _ _).mp steady, eq_comm,
    Snapshots.subscriptions_iff]

-- Discarding one subscription asks the existing first-observation rule
-- to run. It can only request a write when the target reads as missing.
theorem restart (after : now.formulas.read k = some b) (on : now.active k = true) :
    Derived.request now {s with last := s.last.write k none} k ≠ none ↔
    Field.read now.rule (s.fields.read k) = none := by
  rw [(Derived.on_entry now _ k b after on (Object.read_write _ _ _)).1]
  cases Field.read now.rule (s.fields.read k) <;> simp

section
variable {I A : Type} [DecidableEq I] [DecidableEq A]
    (evaluate : A → Option N) (previous current : I)
    (prior : Option A) (args : A) (target : Option (Value N))

-- Compare the selected expression as well as its readings. Only readings
-- reach the expression. The selection is supplied, not inferred here.
omit [DecidableEq N] in
theorem selection :
    answer (fun z : I × A => evaluate z.2)
      (prior.map fun x => (previous, x)) (current, args) target =
    if prior.isSome ∧ previous ≠ current then some (evaluate args)
    else answer evaluate prior args target := by
  cases prior with
  | none => simp [answer]
  | some x =>
    by_cases same : previous = current <;> simp [answer, same]

-- This is the exact difference, including an issued request to clear.
omit [DecidableEq N] in
theorem difference_iff :
    answer (fun z : I × A => evaluate z.2)
      (prior.map fun x => (previous, x)) (current, args) target ≠
      answer evaluate prior args target ↔ prior = some args ∧ previous ≠ current := by
  rw [selection]
  cases prior with
  | none => simp
  | some x =>
    by_cases same : previous = current <;> by_cases eq : x = args <;> simp [answer, same, eq]

-- If the source of selection changes while the field is absent, the
-- previous absence still governs the first observation of the new formula.
omit [DecidableEq N] in
theorem entry :
    answer (fun z : I × A => evaluate z.2) none (current, args) target =
      if target.isNone then some (evaluate args) else none := by
  simp [answer]

end

-- The previous active selection supplies presence. In particular, when
-- there was no selected formula, no identity is needed for that key.
theorem by_key {I : Type} [DecidableEq I] (previous current : I)
    (x : Fields N) (last : s.last = Derived.watch old x)
    (selected : now.formulas.read k = some b) (on : now.active k = true) :
    let args := b.readings (now.read s.fields)
    let prior := (old.formulas.read k).map fun e => (previous, e.readings (old.read x))
    (answer (fun z : I × List (Option N) => b.eval z.2) prior (current, args)
      (Field.read now.rule (s.fields.read k))).map (Option.map Value.number) =
    if old.formulas.has k ∧ previous ≠ current then some ((b.eval args).map Value.number)
    else Derived.request now s k := by
  intro args prior
  have pair : prior = (s.last.read k).map (fun v => (previous, v)) := by
    simp [last, Derived.read_watch, prior, Function.comp_def]
  have present : (s.last.read k).isSome = old.formulas.has k := by
    rw [last, Object.isSome_read]
    rfl
  rw [pair, selection, present]
  simp only [Derived.request, selected, Option.bind_some, on, Lifecycle.observe, ↓reduceIte]
  split <;> rfl

-- Even when both declarations use the very same formula, the declaration
-- selected at the previous calculation matters. Erasing the observation
-- instead would apply the entry rule to a populated target.
theorem at_fixed {I : Type} [DecidableEq I] (previous current : I)
    (fixed : Derived.step now s = s) (selected : now.formulas.read k = some b) :
    let args := b.readings (now.read s.fields)
    let target := Lifecycle.observe now.rule (now.active k) (s.fields.read k)
    let ask := fun prior => answer (fun z : I × List (Option N) => b.eval z.2)
      prior (current, args) target
    ask ((s.last.read k).map fun xs => (previous, xs)) =
      (if previous = current then none else some (b.eval args)) ∧
    (target.isSome → ask none = none) := by
  intro args target ask
  have last : s.last.read k = some args := by
    rw [← (Derived.fixed_iff now s).mp fixed, Derived.read_watch, selected]
    rfl
  constructor
  · rw [last]
    simp [ask, answer]
  · intro present
    cases ht : target with
    | none => simp [ht] at present
    | some v => simp [ask, ht, answer]

-- A missing result still issues a deletion. Only the absence of a
-- previous declaration allows the target's value to suppress a request.
omit [DecidableEq N] in
theorem selected_request {I A : Type} [DecidableEq I] [DecidableEq A]
    (evaluate : A → Option N) (prior : Option (I × A)) (current : I)
    (args : A) (target : Option (Value N)) :
    answer (fun z : I × A => evaluate z.2) prior (current, args) target ≠ none ↔
      prior ≠ some (current, args) ∧ (prior = none → target = none) := by
  cases prior with
  | none => cases target <;> simp [answer]
  | some p => by_cases same : p = (current, args) <;> simp [answer, same]

-- Either kind of writer may have no observation, including after removal.
-- When neither is selected, no comparison of declaration labels is needed.
theorem observation_eq {I A : Type} (i j : I) (p q : Option A) :
    (p.map fun x => (i, x)) = (q.map fun x => (j, x)) ↔
      p = q ∧ (p.isSome → i = j) := by
  cases p <;> cases q <;> simp [and_comm]

-- Compare an entire set of observed formulas using the existing watch.
-- Even a constant formula has a present (empty) argument tuple.
omit [DecidableEq N] in
theorem watches_eq {I : Type} (previous current : String → I) (x y : Fields N) :
    (∀ key, ((Derived.watch old x).read key).map (fun xs => (previous key, xs)) =
      ((Derived.watch now y).read key).map (fun xs => (current key, xs))) ↔
    Derived.watch old x = Derived.watch now y ∧
      ∀ key, old.formulas.has key = true → previous key = current key := by
  simp only [observation_eq, Derived.read_watch, Option.isSome_map, Object.isSome_read]
  constructor
  · intro h
    refine ⟨Object.ext fun key => ?_, fun key => (h key).2⟩
    rw [Derived.read_watch, Derived.read_watch]
    exact (h key).1
  · rintro ⟨eq, same⟩ key
    have h := congrArg (fun w => Object.read w key) eq
    rw [Derived.read_watch, Derived.read_watch] at h
    exact ⟨h, same key⟩

#print axioms observation_eq
#print axioms watches_eq
#print axioms selected_request
#print axioms at_fixed
#print axioms by_key

#print axioms selection
#print axioms difference_iff
#print axioms entry

#print axioms request
#print axioms remains_fixed
#print axioms restart

end Checks.Recurrence.Replacement
