import Checks.Schema.Graph.RecursiveItems

namespace Wave.Schema.Graph

open Wave.Algebra Wave.Algebra.Value.Path

variable {X T : Type} (children : X → Object Step X) (root : X)

theorem follow_append (p q : List Step) :
    follow children root (p ++ q) =
      (follow children root p).bind fun y => follow children y q := by
  induction p generalizing root with
  | nil => rfl
  | cons k ks ih => simp [follow, ih, Option.bind_assoc]

-- The continuation paths alone suffice. No equality of stored values,
-- declaration identities or computation results is required here.
theorem repeats (p q : List Step) (x y : X) (prefixPath : follow children root p = some x)
    (loop : follow children x q = some y) (progress : q ≠ [])
    (preserve : ∀ r, follow children x r ≠ none → follow children y r ≠ none) :
    ¬ FiniteBelow children root := by
  intro finite
  have deep : ∀ n : Nat, ∃ r : List Step, n ≤ r.length ∧ follow children x r ≠ none := by
    intro n
    induction n with
    | zero => exact ⟨[], Nat.zero_le _, by simp [follow]⟩
    | succ n ih =>
      obtain ⟨r, long, reached⟩ := ih
      refine ⟨q ++ r, ?_, ?_⟩
      · have := List.length_pos_iff.mpr progress
        rw [List.length_append]
        omega
      · simpa [follow_append, loop] using preserve r reached
  obtain ⟨n, bound⟩ := (finite_iff_bounded children root).mp finite
  obtain ⟨r, long, reached⟩ := deep n
  have out := bound (p ++ r) (by rw [List.length_append]; omega)
  exact reached (by simpa [follow_append, prefixPath] using out)

theorem repeated_label (labels : List T) (s : Nat → T) (mem : ∀ i, s i ∈ labels) :
    ∃ i j, i < j ∧ s i = s j := by
  induction labels generalizing s with
  | nil => have := mem 0; contradiction
  | cons t ts ih =>
    by_cases hit : ∃ i, s i = t
    · obtain ⟨i, hi⟩ := hit
      by_cases again : ∃ j, i < j ∧ s j = t
      · obtain ⟨j, lt, hj⟩ := again
        exact ⟨i, j, lt, hi.trans hj.symm⟩
      · have rest : ∀ n, s (i + 1 + n) ∈ ts := by
          intro n
          rcases List.mem_cons.mp (mem (i + 1 + n)) with h | h
          · exact False.elim (again ⟨_, by omega, h⟩)
          · exact h
        obtain ⟨j, k, lt, eq⟩ := ih (fun n => s (i + 1 + n)) rest
        exact ⟨i + 1 + j, i + 1 + k, by omega, eq⟩
    · exact ih s fun i => (List.mem_cons.mp (mem i)).resolve_left fun h => hit ⟨i, h⟩

-- One-step agreement per class suffices. This premise compares all
-- equal-labelled pairs, not merely the two nodes seen at a repeat.
theorem local_agreement (tag : X → T)
    (compatible : ∀ x y, tag x = tag y → ∀ k,
      ((children x).read k).map tag = ((children y).read k).map tag)
    (x y : X) (same : tag x = tag y) (p : List Step) :
    (follow children x p).map tag = (follow children y p).map tag := by
  induction p generalizing x y with
  | nil => simp [follow, same]
  | cons k p ih =>
    have edge := compatible x y same k
    cases a : (children x).read k <;> cases b : (children y).read k <;>
      simp [follow, a, b] at edge ⊢
    exact ih _ _ edge

-- Only reachable labels must be finite. The labels may summarize more
-- than a template. The preservation premise must be proved separately.
theorem infinite_iff_repetition (tag : X → T) (labels : List T)
    (bounded : ∀ p x, follow children root p = some x → tag x ∈ labels)
    (preserve : ∀ x y, tag x = tag y → ∀ r, follow children x r ≠ none →
      follow children y r ≠ none) :
    ¬ FiniteBelow children root ↔
      ∃ p q x y, follow children root p = some x ∧ follow children x q = some y ∧
        q ≠ [] ∧ tag x = tag y := by
  constructor
  · intro infinite
    obtain ⟨xs, ks, start, edge⟩ := (infinite_iff_chain children root).mp infinite
    have walk : ∀ len i : Nat, ∃ p : List Step, p.length = len ∧
        follow children (xs i) p = some (xs (i + len)) := by
      intro len
      induction len with
      | zero => exact fun _ => ⟨[], rfl, rfl⟩
      | succ n ih =>
        intro i
        obtain ⟨p, size, h⟩ := ih (i + 1)
        exact ⟨ks i :: p, by simp [size], by
          rw [show i + 1 + n = i + (n + 1) by omega] at h
          simpa [follow, edge] using h⟩
    have reach : ∀ i, ∃ p, follow children root p = some (xs i) := by
      intro i
      obtain ⟨p, _, h⟩ := walk i 0
      exact ⟨p, by simpa [start] using h⟩
    obtain ⟨i, j, lt, eq⟩ := repeated_label labels (fun i => tag (xs i)) (by
      intro i
      obtain ⟨p, path⟩ := reach i
      exact bounded _ _ path)
    obtain ⟨p, path⟩ := reach i
    obtain ⟨q, size, tail⟩ := walk (j - i) i
    rw [Nat.add_sub_of_le (Nat.le_of_lt lt)] at tail
    exact ⟨p, q, _, _, path, tail, List.length_pos_iff.mp (by omega), eq⟩
  · rintro ⟨p, q, x, y, path, tail, pos, eq⟩
    exact repeats children root p q x y path tail pos (preserve x y eq)

-- For any proposed fixed depth, one recursive array template permits
-- a finite input that reaches that depth using just position zero.
theorem no_uniform_depth (n : Nat) :
    ∃ (root : Option (Value Nat)) (children : Option (Value Nat) → Object Step (Option (Value Nat))),
      (∀ x i, (children x).read (.index i) = read? x [.index i]) ∧
      (∀ x name, (children x).read (.key name) = none) ∧
      FiniteBelow children root ∧
      follow children root (List.replicate n (.index 0)) = some none := by
  have nest : ∀ m : Nat, ∃ root : Option (Value Nat),
      ∀ children : Option (Value Nat) → Object Step (Option (Value Nat)),
        (∀ x i, (children x).read (.index i) = read? x [.index i]) →
        follow children root (List.replicate m (.index 0)) = some none := by
    intro m
    induction m with
    | zero => exact ⟨none, fun _ _ => rfl⟩
    | succ m ih =>
      obtain ⟨x, deep⟩ := ih
      refine ⟨some (.array (Array.ofItems [x])), fun c edge => ?_⟩
      rw [List.replicate_succ, follow, edge]
      have slot : read? (some (Value.array (Array.ofItems [x]))) [.index 0] = some x := by
        have pos : 0 < (Array.ofItems [x]).length := Nat.zero_lt_succ _
        simp [read?, pos]
        exact Array.read_ofItems [x] ⟨0, pos⟩
      rw [slot]
      exact deep c edge
  obtain ⟨root, deep⟩ := nest n
  obtain ⟨children, edge, keys, finite⟩ := recursive_items root
  exact ⟨root, children, edge, keys, finite, deep _ edge⟩

theorem local_cycle_iff (tag : X → T) (labels : List T)
    (bounded : ∀ p x, follow children root p = some x → tag x ∈ labels)
    (compatible : ∀ x y, tag x = tag y → ∀ k,
      ((children x).read k).map tag = ((children y).read k).map tag) :
    ¬ FiniteBelow children root ↔
      ∃ p q x y, follow children root p = some x ∧ follow children x q = some y ∧
        q ≠ [] ∧ tag x = tag y := by
  apply infinite_iff_repetition children root tag labels bounded
  intro x y same p reach missing
  have agree := local_agreement children tag compatible x y same p
  rw [missing] at agree
  exact reach (by simpa using agree)

#print axioms local_agreement
#print axioms local_cycle_iff
#print axioms no_uniform_depth
#print axioms follow_append
#print axioms repeats
#print axioms repeated_label
#print axioms infinite_iff_repetition

end Wave.Schema.Graph
