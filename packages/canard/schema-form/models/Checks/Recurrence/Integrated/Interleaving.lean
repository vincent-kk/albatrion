import Checks.Recurrence.Integrated.RowOrder

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.Inject.RowOrder

variable {R A B N X I J : Type} [DecidableEq R]

-- Every nonempty sequence has a winner. Its value is also the last
-- value of its own row. No order between different rows is needed.
theorem winner (get : B → Option A) (xs : List (R × B)) (a : A)
    (hit : (xs.filterMap (fun p => get p.2)).getLast? = some a) :
    ∃ r, (∃ b, (r,b) ∈ xs) ∧
      ((xs.filterMap fun p => if p.1 = r then some p.2 else none).filterMap get).getLast? =
        some a := by
  rw [← List.reverse_reverse xs] at hit ⊢
  generalize xs.reverse = ys at hit ⊢
  induction ys with
  | nil => contradiction
  | cons x xs ih =>
    rw [List.reverse_cons] at hit ⊢
    cases h : get x.2 with
    | none =>
      simp [List.filterMap_append, h] at hit
      simp at ih
      obtain ⟨r, ⟨v, mem⟩, yes⟩ := ih hit
      refine ⟨r, ⟨v, by simp [mem]⟩, ?_⟩
      by_cases e : x.1 = r <;> simp [List.filterMap_append, e, h, yes]
    | some b =>
      simp [List.filterMap_append, List.getLast?_append, h] at hit
      exact ⟨x.1, ⟨x.2, by simp⟩, by simp [List.filterMap_append, List.getLast?_append, h, hit]⟩

-- A legal interleaving preserves the list of batches of each row.
-- Its final request at one key is either absent in every row or the
-- last request at that key in one of the rows.
theorem interleaved_key (get : B → Option A) (rows : List R) (issued : R → List B)
    (xs : List (R × B)) (known : ∀ r b, (r,b) ∈ xs → r ∈ rows)
    (each : ∀ r ∈ rows, (xs.filterMap fun p => if p.1 = r then some p.2 else none) = issued r)
    (agree : ∀ r ∈ rows, ∀ t ∈ rows, ∀ x y,
      ((issued r).filterMap get).getLast? = some x →
      ((issued t).filterMap get).getLast? = some y → x = y) :
    (xs.filterMap (fun p => get p.2)).getLast? =
      (rows.filterMap (fun r => ((issued r).filterMap get).getLast?)).getLast? := by
  cases a : (xs.filterMap (fun p => get p.2)).getLast? with
  | none =>
    have empty : ∀ p ∈ xs, get p.2 = none := by simpa using a
    symm
    simp only [List.getLast?_eq_none_iff, List.filterMap_eq_nil_iff]
    intro r mem
    rw [← each r mem]
    intro b hb
    obtain ⟨p, hp, eq⟩ := List.mem_filterMap.mp hb
    split at eq
    · cases eq
      exact empty p hp
    · contradiction
  | some x =>
    obtain ⟨r, ⟨v, mem⟩, hit⟩ := winner get xs x a
    have hr := known r v mem
    rw [each r hr] at hit
    cases h : (rows.filterMap (fun r => ((issued r).filterMap get).getLast?)).getLast? with
    | none =>
      have e : ∀ r ∈ rows, ((issued r).filterMap get).getLast? = none := by
        simpa only [List.getLast?_eq_none_iff, List.filterMap_eq_nil_iff] using h
      rw [e r hr] at hit
      contradiction
    | some y =>
      obtain ⟨t, ht, last⟩ := List.mem_filterMap.mp (List.mem_of_getLast? h)
      exact congrArg some (agree r hr t ht x y hit last)

-- Thus allowing all such interleavings adds no new conflict
-- when all contiguous row permutations already agree.
theorem interleaving (g : Plan N X I J C) (s : Memory N X I J C)
    (issued : R → List (Wave.Recurrence.Inject.Ordered.Batch N)) (base : Fields N)
    (rows : List R) (xs : List (R × Wave.Recurrence.Inject.Ordered.Batch N))
    (known : ∀ r b, (r,b) ∈ xs → r ∈ rows)
    (each : ∀ r ∈ rows, (xs.filterMap fun p => if p.1 = r then some p.2 else none) = issued r)
    (same : ∀ order, rows.Perm order →
      finish g s ((order.flatMap issued).foldl Object.overlay base) =
      finish g s ((rows.flatMap issued).foldl Object.overlay base)) :
    finish g s ((xs.map Prod.snd).foldl Object.overlay base) =
      finish g s ((rows.flatMap issued).foldl Object.overlay base) := by
  symm
  apply (finish_iff _ _ _ _).mpr
  intro k hit
  have agree := (row_orders g s issued base rows).mp same k hit
  have h := interleaved_key (fun p => p.read k) rows issued xs known each agree
  rw [at_key, ← h]
  have lift := at_key (fun p : R × Wave.Recurrence.Inject.Ordered.Batch N => [p.2]) base xs k
  have singleton (p : R × Wave.Recurrence.Inject.Ordered.Batch N) :
      ([p.2].filterMap (fun b => b.read k)).getLast? = p.2.read k := by
    simp only [List.filterMap_cons]
    cases p.2.read k <;> rfl
  have flatten (ys : List (R × Wave.Recurrence.Inject.Ordered.Batch N)) :
      ys.flatMap (fun p => [p.2]) = ys.map Prod.snd := by
    induction ys with
    | nil => rfl
    | cons x ys ih => simp [ih]
  simp only [singleton, flatten] at lift
  exact lift.symm

#print axioms interleaving
#print axioms winner
#print axioms interleaved_key

end Wave.StepWave.Integrated
