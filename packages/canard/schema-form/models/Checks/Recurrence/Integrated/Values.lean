import Checks.Recurrence.Integrated.Changing.Compatibility
import Checks.Recurrence.AfterWrite.SelectedCompatibility

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.AfterWrite

variable {N X I J : Type}

-- Exact boundary with the old clear-on-absence calculation, before
-- protection or lifecycle. A later injection at k masks either result.
theorem numeric_proposal [DecidableEq N] [DecidableEq I] [DecidableEq J]
    (g : Spec N X I J) (s : State N X I J) (k : String)
    (same : ∀ j, observed g s j = observedNumber (g.rule s.shape j)
      (active g s.shape j) (s.raw.read j)) :
    let legacy := Selected.propose (g.rule s.shape) (active g s.shape) s.raw g.keys
      (formula g s.shape) g.expr (handler g s.shape) (fun x j v get => flat (g.body x j v get)) s.lastF s.lastH
    (proposal g s).read k ≠ legacy.read k ↔
      k ∈ g.keys ∧ evaluateDerived g s k = some none ∧ s.raw.read k ≠ none ∧
      ∀ x ∈ g.keys, (request g s x).bind (fun b => (flat b).read k) = none := by
  let sent := fun x => (request g s x).bind fun b => (flat b).read k
  let put := fun (f : Fields N) x => match request g s x with
    | none => f
    | some batch => f.overlay (flat batch)
  have sends (xs : List String) (f : Fields N) :
      (xs.foldl put f).read k = ((xs.filterMap sent).getLast?).getD (f.read k) := by
    induction xs generalizing f with
    | nil => rfl
    | cons x xs ih =>
      have one : (put f x).read k = (sent x).getD (f.read k) := by
        cases h : request g s x <;> simp [put,sent,h]
      rw [List.foldl_cons, ih, one, List.filterMap_cons]
      cases sent x <;> cases xs.filterMap sent <;> rfl
  have writes : (base g s).read k =
      if k ∈ g.keys then ((ask g s k).map fun n => some (Value.number n)).getD (s.raw.read k)
      else s.raw.read k := by
    have h := Selected.write_each g.keys (fun j => (ask g s j).map some) s.raw k
    simp only [Option.map_map] at h
    rw [← show (g.keys.foldl (fun (f : Fields N) j => match (ask g s j).map some with
      | none => f
      | some v => f.write j (v.map Value.number)) s.raw) = base g s from by
        unfold base
        congr 1
        funext f j
        cases ask g s j <;> rfl]
    exact h
  have old := Selected.per_key g.keys (formula g s.shape) g.expr (handler g s.shape) (fun x j v get => flat (g.body x j v get))
    (g.rule s.shape) (active g s.shape) s.raw s.lastF s.lastH k
  dsimp only at old
  let readN := fun j => observedNumber (g.rule s.shape j) (active g s.shape j) (s.raw.read j)
  have obs : observed g s = readN := funext same
  have fs : ((formula g s.shape k).bind fun i =>
      answer (fun z => (g.expr k z.1).eval z.2) (s.lastF k)
        (i, (g.expr k i).readings readN) (read g s.shape s.raw k)) = evaluateDerived g s k := by
    unfold evaluateDerived onChange seenF
    rw [obs]
    cases formula g s.shape k <;> rfl
  have hs : (fun x => (handler g s.shape x).bind fun j =>
      if s.lastH x = some (j, readN x) then none else (flat (g.body x j (readN x) readN)).read k) = sent := by
    funext x
    unfold sent request onChange seenH
    rw [obs]
    cases handler g s.shape x with
    | none => rfl
    | some j =>
      by_cases h : s.lastH x = some (j, readN x) <;> simp [h]
  unfold read readN at fs
  unfold readN at hs
  rw [fs,hs] at old
  intro legacy
  change ((g.keys.foldl put (base g s)).read k ≠ _) ↔
    _ ∧ _ ∧ _ ∧ ∀ x ∈ g.keys, sent x = none
  rw [sends,writes,old,← List.filterMap_eq_nil_iff,← List.getLast?_eq_none_iff]
  cases (g.keys.filterMap sent).getLast? with
  | some => simp
  | none =>
    by_cases mem : k ∈ g.keys
    · unfold ask
      cases evaluateDerived g s k with
      | none => simp
      | some v => cases v <;> simp [mem]
    · simp [mem]

-- For full values, a missing argument remains a position in the
-- tuple and explicit null remains a present value.
theorem full_read (g : Plan N X I J (values N)) (s : Memory N X I J (values N)) :
    observed g s = (fun k => g.publish s.shape s.raw k (read g s.shape s.raw k)) := rfl

theorem full_fixed (g : Plan N X I J (values N)) (s : Memory N X I J (values N))
    [DecidableEq (Value N)] [DecidableEq I] [DecidableEq J] (ok : valid g s) :
    wave g s = s ↔ g.resolve (read g s.shape s.raw) = s.shape ∧
      (∀ k, (formula g s.shape k).map (fun i =>
        (i, (g.expr k i).readings (fun j => g.publish s.shape s.raw j (read g s.shape s.raw j)))) = s.lastF k) ∧
      (∀ k, (handler g s.shape k).map (fun j =>
        (j, g.publish s.shape s.raw k (read g s.shape s.raw k))) = s.lastH k) := by
  rw [fixed_iff _ _ ok.1, funext_iff (f := seenF g s), funext_iff (f := seenH g s)]
  rfl

#print axioms numeric_proposal
#print axioms full_read
#print axioms full_fixed

end Wave.StepWave.Integrated
