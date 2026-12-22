import Wave.Algebra.Value.Path.Laws

namespace Wave.Schema.Graph

open Wave.Algebra Wave.Algebra.Value.Path

-- Fix one structural evaluation. X describes a local expansion, not a
-- schema identifier. Two different paths can end at the same X.
variable {X : Type} (children : X → Object Step X) (root : X)

def follow (children : X → Object Step X) (root : X) : List Step → Option X
  | [] => some root
  | k :: ks => ((children root).read k).bind fun x => follow children x ks

-- Count paths, including the root. A list covering them suffices.
def FiniteBelow : Prop :=
  ∃ paths : List (List Step), ∀ p, follow children root p ≠ none → p ∈ paths

theorem finite_iff_children :
    FiniteBelow children root ↔
      ∀ k x, (children root).read k = some x → FiniteBelow children x := by
  constructor
  · rintro ⟨paths, cover⟩ k x child
    refine ⟨paths.map List.tail, fun p hp => List.mem_map.mpr ⟨k :: p, ?_, rfl⟩⟩
    exact cover _ (by simpa [follow, child] using hp)
  intro sub
  have localCover : ∀ k, ∃ paths : List (List Step),
      ∀ p, follow children root (k :: p) ≠ none → k :: p ∈ paths := by
    intro k
    cases h : (children root).read k with
    | none => exact ⟨[], by simp [follow, h]⟩
    | some x =>
      obtain ⟨paths, cover⟩ := sub k x h
      refine ⟨paths.map (k :: ·), fun p hp => List.mem_map.mpr ⟨p, ?_, rfl⟩⟩
      exact cover _ (by simpa [follow, h] using hp)
  obtain ⟨keys, outside⟩ := (children root).finite
  refine ⟨[] :: keys.flatMap (fun k => Classical.choose (localCover k)), ?_⟩
  rintro (_ | ⟨k, p⟩) hp
  · exact List.mem_cons_self
  refine List.mem_cons_of_mem _ (List.mem_flatMap.mpr
    ⟨k, ?_, Classical.choose_spec (localCover k) p hp⟩)
  apply Classical.byContradiction <;> intro h
  simp [follow, Object.read, outside k h] at hp

theorem finite_iff_bounded :
    FiniteBelow children root ↔
      ∃ n : Nat, ∀ p : List Step, n ≤ p.length → follow children root p = none := by
  constructor
  · rintro ⟨paths, cover⟩
    refine ⟨(paths.map List.length).sum + 1, fun p large => ?_⟩
    apply Classical.byContradiction <;> intro reached
    have le : ∀ ps : List (List Step), p ∈ ps → p.length ≤ (ps.map List.length).sum := by
      intro ps
      induction ps with
      | nil => simp
      | cons q qs ih =>
        simp only [List.mem_cons, List.map_cons, List.sum_cons]
        rintro (rfl | h)
        · omega
        · have := ih h
          omega
    have := le paths (cover p reached)
    omega
  rintro ⟨n, bound⟩
  induction n generalizing root with
  | zero => have := bound [] (Nat.zero_le _); simp [follow] at this
  | succ n ih =>
    apply (finite_iff_children children root).mpr
    intro k x h
    apply ih x
    intro p hp
    simpa [follow, h] using bound (k :: p) (Nat.succ_le_succ hp)

theorem infinite_iff_chain :
    ¬ FiniteBelow children root ↔
      ∃ (xs : Nat → X) (ks : Nat → Step), xs 0 = root ∧
        ∀ i, (children (xs i)).read (ks i) = some (xs (i + 1)) := by
  constructor
  · intro infinite
    let Bad := {x : X // ¬ FiniteBelow children x}
    have next : ∀ x : Bad, ∃ pair : Step × Bad,
        (children x.val).read pair.1 = some pair.2.val := by
      intro x
      apply Classical.byContradiction <;> intro no
      apply x.property
      apply (finite_iff_children children x.val).mpr
      intro k y hy
      apply Classical.byContradiction <;> intro bad
      exact no ⟨(k, ⟨y, bad⟩), hy⟩
    let go := fun x => Classical.choose (next x)
    let run : Nat → Bad := Nat.rec ⟨root, infinite⟩ (fun _ x => (go x).2)
    exact ⟨fun i => (run i).val, fun i => (go (run i)).1, rfl,
      fun i => Classical.choose_spec (next (run i))⟩
  rintro ⟨xs, ks, start, step⟩ finite
  have paths : ∀ n i : Nat, ∃ p : List Step, p.length = n ∧ follow children (xs i) p ≠ none := by
    intro n
    induction n with
    | zero => exact fun _ => ⟨[], rfl, by simp [follow]⟩
    | succ n ih =>
      intro i
      obtain ⟨p, size, ok⟩ := ih (i + 1)
      exact ⟨ks i :: p, by simp [size], by simpa [follow, step] using ok⟩
  obtain ⟨n, bound⟩ := (finite_iff_bounded children root).mp finite
  obtain ⟨p, size, ok⟩ := paths n 0
  exact ok (by rw [start]; exact bound p (Nat.le_of_eq size.symm))

#print axioms finite_iff_children
#print axioms finite_iff_bounded
#print axioms infinite_iff_chain

end Wave.Schema.Graph
