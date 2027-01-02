import Wave.Schema.Graph.Reading
import Wave.Schema.Graph.Projection

namespace Wave.Schema.Graph.Reading

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema

variable {N : Type} (rule : List Step → Interpretation N) (shown : List Step → Bool)
  (base : List Step) (raw : Option (Value N))

-- Only a cut at the given depth is needed. Nothing below the cut
-- is evaluated in either complete reading.
theorem cut (n extra : Nat)
    (off : ∀ q : List Step, q.length = n → shown (base ++ q) = false) :
    compose rule shown base raw (n + extra) = compose rule shown base raw n := by
  induction n generalizing base raw with
  | zero =>
    have h : shown base = false := by simpa using off [] rfl
    cases extra <;> simp [compose, h, Lifecycle.observe]
  | succ n ih =>
    have same (k : Step) (v : Value N) :
        compose rule shown (base ++ [k]) (some v) (n + extra) =
          compose rule shown (base ++ [k]) (some v) n := by
      apply ih
      intro q len
      simpa using off (k :: q) (by simp [len])
    rw [Nat.succ_add, compose, compose]
    simp only [same]

-- Give the finite field graph once. All proposed originals use its
-- structure, including a write preceding this structural evaluation.
theorem uniform {D : Type} (prior : Option (Value N)) (sites : List Step → List D)
    (names : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → sites (p ++ [.key n]) = [])
    (finite : FiniteBelow (project prior sites names) []) :
    let visible := fun p => (follow (project prior sites names) [] p).isSome
    ∃ n : Nat, ∀ proposed extra,
      compose rule visible [] proposed (n + extra) = compose rule visible [] proposed n := by
  intro visible
  obtain ⟨n, bound⟩ := (finite_iff_bounded _ _).mp finite
  refine ⟨n, fun proposed extra => cut rule visible [] proposed n extra ?_⟩
  intro q h
  simp [visible, bound q (Nat.le_of_eq h.symm)]

-- A hidden parent may have a visible raw binding. Neither the binding
-- nor the interpretation below that parent can influence a deeper read.
theorem hidden_prefix (p suffix : List Step) (k : Step)
    (off : shown (base ++ p) = false) :
    inputAt rule shown base raw (p ++ k :: suffix) = none := by
  rw [split_path]
  exact hidden _ _ _ _ _ off k

theorem tag_at_cut (n : Nat) (p : List Step) (name : String)
    (off : ∀ q : List Step, q.length = n → shown (base ++ q) = false) :
    (read? (compose rule shown base raw n) p).join = some (.string name) ↔
      Lifecycle.observe (rule (base ++ p)) (shown (base ++ p))
        (inputAt rule shown base raw p) = some (.string name) := by
  rw [← cut rule shown base raw n p.length off]
  exact tag _ _ _ _ _ _ _

#print axioms cut
#print axioms uniform
#print axioms hidden_prefix
#print axioms tag_at_cut

end Wave.Schema.Graph.Reading
