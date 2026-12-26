import Wave.StepWave.Activity.Extras
import Checks.Recurrence.Decrease
import Checks.Schema.Graph.ParentOnly

open Checks.Recurrence

namespace Wave.StepWave.Activity.Extras

open Wave.Algebra Wave.Recurrence.Settlement

variable {N S : Type}

-- The set of collisions can vary arbitrarily. No rule in this
-- interval creates extras, changes their originals or moves keys.
section
variable (xs : Nat → Extras N)
  (erase : ∀ n k, (xs (n+1)).read k = none ∨ (xs (n+1)).read k = (xs n).read k)
include erase

-- Deletions alone eventually stop even if the structure oscillates.
-- There is no bound here on how long the next collision can wait.
theorem eventual : ∃ start, ∀ n, start ≤ n → xs n = xs start := by
  have stable (keys : List String) : ∃ start, ∀ n, start ≤ n →
      ∀ k ∈ keys, (xs n).read k = (xs start).read k := by
    induction keys with
    | nil => exact ⟨0, by simp⟩
    | cons k keys ih =>
      obtain ⟨a, tail⟩ := ih
      by_cases absent : ∃ b, (xs b).read k = none
      · obtain ⟨b, missing⟩ := absent
        refine ⟨a+b, ?_⟩
        intro n h j mem
        rcases List.mem_cons.mp mem with rfl | hit
        · rw [gone xs erase b j missing n (by omega), gone xs erase b j missing (a+b) (by omega)]
        · exact (tail n (by omega) j hit).trans (tail (a+b) (by omega) j hit).symm
      · have steady (n : Nat) : (xs n).read k = (xs 0).read k := by
          induction n with
          | zero => rfl
          | succ n ih =>
            exact ((erase n k).resolve_left (fun h => absent ⟨_, h⟩)).trans ih
        refine ⟨a, ?_⟩
        intro n h j mem
        rcases List.mem_cons.mp mem with rfl | hit
        · exact (steady n).trans (steady a).symm
        · exact tail n h j hit
  obtain ⟨keys, outside⟩ := (xs 0).finite
  obtain ⟨start, same⟩ := stable keys
  refine ⟨start, fun n h => Object.ext fun k => ?_⟩
  by_cases hit : k ∈ keys
  · exact same n h k hit
  · have absent : (xs 0).read k = none := by simp [Object.read, outside k hit]
    rw [gone xs erase 0 k absent n (Nat.zero_le _), gone xs erase 0 k absent start (Nat.zero_le _)]

end

theorem smaller (xs : Extras N) (fields : Object String S) (keys : List String) :
    let ys := clean xs fields
    (keys.filter ys.has).length ≤ (keys.filter xs.has).length ∧
    ((keys.filter ys.has).length = (keys.filter xs.has).length →
      ∀ k ∈ keys, ys.read k = xs.read k) := by
  intro ys
  induction keys with
  | nil => simp
  | cons k keys ih =>
    have h : ys.read k = none ∨ ys.read k = xs.read k := by
      rw [show ys = clean xs fields from rfl, read_clean]
      split <;> simp
    have le : ys.has k = true → xs.has k = true := by
      rw [← Object.isSome_read, ← Object.isSome_read]
      rcases h with gone | same <;> simp [*]
    obtain ⟨tail, eq⟩ := ih
    simp only [List.filter_cons, List.mem_cons]
    cases a : xs.has k <;> cases b : ys.has k <;>
      simp [a, b] at le ⊢ <;> try omega
    · exact ⟨tail, fun same => ⟨by simp [Object.read, a, b], eq same⟩⟩
    · exact ⟨tail, fun same => ⟨h.resolve_left (by simp [Object.read, b]), eq same⟩⟩

-- In this restricted case the extras alone determine all the next
-- declarations. For example, all declared fields read as absent.
theorem fixed_by (choose : Extras N → Object String S)
    (states : Nat → Extras N × Object String S)
    (wave : ∀ n, states (n+1) =
      (clean (states n).1 (choose (states n).1), choose (states n).1))
    (keys : List String) (support : ∀ k, k ∉ keys → (states 0).1.has k = false) :
    let m := (keys.filter (states 0).1.has).length
    states (m+2) = states (m+1) := by
  intro m
  let xs := fun n => (states n).1
  have update (n) : xs (n+1) = clean (xs n) (choose (xs n)) := by
    unfold xs; rw [wave]
  have erase (n k) : (xs (n+1)).read k = none ∨ (xs (n+1)).read k = (xs n).read k := by
    rw [update, read_clean]
    split <;> simp
  have step := Decrease.fixed states (fun s => (clean s.1 (choose s.1), choose s.1)) wave
    (fun n => (keys.filter (xs n).has).length) 0 m (Nat.le_refl _)
  rw [Nat.zero_add] at step
  apply step
  intro n _
  simp only [Nat.zero_add]
  obtain ⟨le, same⟩ := smaller (xs n) (choose (xs n)) keys
  rw [update]
  rcases Nat.lt_or_eq_of_le le with less | eq
  · exact Or.inl less
  right
  have stable : (states (n+1)).1 = (states n).1 := by
    change xs (n+1) = xs n
    apply Object.ext
    intro k
    by_cases hit : k ∈ keys
    · rw [update]
      exact same eq k hit
    · have missing : (xs 0).read k = none := by simp [xs, Object.read, support k hit]
      rw [gone xs erase 0 k missing (n+1) (Nat.zero_le _),
        gone xs erase 0 k missing n (Nat.zero_le _)]
  rw [wave, stable, ← wave]

#print axioms fixed_by
#print axioms eventual
#print axioms smaller

end Wave.StepWave.Activity.Extras
