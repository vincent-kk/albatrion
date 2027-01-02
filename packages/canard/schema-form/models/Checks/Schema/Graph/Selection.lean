import Wave.Schema.Graph.Projection
import Checks.Schema.Declarations.Effective

namespace Wave.Schema.Graph

open Wave.Algebra Wave.Algebra.Value.Path

variable {N D I : Type} (offer : D → Option I)

theorem last_iff (ds : List D) (i : I) :
    (ds.filterMap offer).getLast? = some i ↔
      ∃ xs d ys, ds = xs ++ d :: ys ∧ offer d = some i ∧ ∀ e ∈ ys, offer e = none := by
  constructor
  · induction ds with
    | nil => simp
    | cons d ds ih =>
      intro pick
      cases tail : (ds.filterMap offer).getLast? with
      | some j =>
        have eq : j = i := by
          rw [show d :: ds = [d] ++ ds from rfl, Declarations.append, tail] at pick
          exact Option.some.inj pick
        obtain ⟨xs, e, ys, split, here, later⟩ := ih (by rw [tail, eq])
        exact ⟨d :: xs, e, ys, by simp [split], here, later⟩
      | none =>
        have empty : ds.filterMap offer = [] := by simpa using tail
        refine ⟨[], d, ds, rfl, ?_, ?_⟩
        · cases h : offer d <;> simp_all
        · intro e present
          cases h : offer e with
          | none => rfl
          | some a =>
            have mem : a ∈ ds.filterMap offer := List.mem_filterMap.mpr ⟨e, present, h⟩
            simp [empty] at mem
  · rintro ⟨xs, d, ys, rfl, here, later⟩
    exact Declarations.winner offer xs ys d i here later

variable (root : Option (Value N)) (sites : List Step → List D)
  (names : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → sites (p ++ [.key n]) = [])
  (p : List Step)

-- Select only at a reachable occurrence. A declaration on a hidden path
-- contributes nothing, even if it would win locally.
theorem selected_iff (i : I) :
    let reached := follow (project root sites names) [] p
    (reached.bind fun q => ((sites q).filterMap offer).getLast?) = some i ↔
      read? root p ≠ none ∧
      (∀ a k b, p = a ++ k :: b → sites (a ++ [k]) ≠ []) ∧
      ∃ xs d ys, sites p = xs ++ d :: ys ∧ offer d = some i ∧ ∀ e ∈ ys, offer e = none := by
  simp only [Option.bind_eq_some_iff, projected_path, last_iff]
  constructor
  · rintro ⟨_, ⟨rfl, slot, path⟩, win⟩
    exact ⟨slot, path, win⟩
  · rintro ⟨slot, path, win⟩
    exact ⟨p, ⟨rfl, slot, path⟩, win⟩

-- At an actual field, omission of every keyword does not imply absence.
theorem bare (live : follow (project root sites names) [] p = some p)
    (omitted : ∀ d ∈ sites p, offer d = none) :
    (follow (project root sites names) [] p).isSome = true ∧
    ((sites p).filterMap offer).getLast? = none := by
  refine ⟨by rw [live]; rfl, ?_⟩
  cases h : ((sites p).filterMap offer).getLast? with
  | none => rfl
  | some i =>
    obtain ⟨xs, d, ys, eq, here, _⟩ := (last_iff offer _ _).mp h
    rw [omitted d (by simp [eq])] at here
    contradiction

-- A declared child can exist with neither a stored binding nor a
-- fallback, formula or injection. Witness all three premises together.
theorem bare_witness (name : String) (d : D) (omitted : offer d = none) :
    ∃ (sites : List Step → List D)
      (names : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → sites (p ++ [.key n]) = []),
      let path := [Step.key name]
      let raw : Option (Value Nat) := none
      follow (project raw sites names) [] path = some path ∧
      read? raw path = some none ∧ sites path = [d] ∧
      ((sites path).filterMap offer).getLast? = none := by
  classical
  let sites := fun p : List Step => if p = [.key name] then [d] else []
  have names : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → sites (p ++ [.key n]) = [] := by
    intro p
    refine ⟨[name], fun n out => ?_⟩
    have ne : p ++ [.key n] ≠ [Step.key name] := by
      intro eq
      have last := congrArg List.getLast? eq
      simp at last
      simp [last] at out
    simp [sites, ne]
  refine ⟨sites, names, ?_⟩
  intro path raw
  refine ⟨?_, rfl, by simp [sites, path], by simp [sites, path, omitted]⟩
  apply (projected_path raw sites names path path).mpr
  refine ⟨rfl, by simp [raw, path, read?, Value.fields], ?_⟩
  rintro (_ | ⟨j, a⟩) k b h
  · simp [path] at h
    simp [sites, ← h.1]
  · simp [path] at h

#print axioms bare_witness
#print axioms last_iff
#print axioms selected_iff
#print axioms bare

end Wave.Schema.Graph
