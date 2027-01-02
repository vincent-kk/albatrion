import Wave.Schema.Graph.Storage
import Wave.Algebra.Object.Laws

namespace Wave.Schema.Graph

open Wave.Algebra Wave.Algebra.Value.Path

variable {N D : Type} (root : Option (Value N)) (sites : List Step → List D)

-- The supplied sites already satisfy the branch and activity conditions
-- for the child. They need not provide any default, formula or handler.
-- A candidate name set is needed only for object keys, not for indices.
def project (names : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → sites (p ++ [.key n]) = [])
    (p : List Step) : Object Step (List Step) :=
  Object.ofRead (fun k =>
    let q := p ++ [k]
    if (sites q).isEmpty then none else (read? root q).map fun _ => q) (by
      obtain ⟨ns, outside⟩ := names p
      let a := positions (read? root p).join
      refine ⟨ns.map Step.key ++ (List.range a.length).map Step.index, ?_⟩
      rintro (n | i) out
      · have h : n ∉ ns := fun inside => out
          (List.mem_append.mpr (.inl (List.mem_map.mpr ⟨n, inside, rfl⟩)))
        simp [outside n h]
      · have h : a.length ≤ i := Nat.le_of_not_gt fun inside => out
          (List.mem_append.mpr (.inr (List.mem_map.mpr ⟨i, List.mem_range.mpr inside, rfl⟩)))
        dsimp [a] at h
        dsimp only
        rw [read?_append]
        cases raw : read? root p with
        | none => simp
        | some x =>
          rw [raw] at h
          simp [read?_outside x [] i h])

variable (names : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → sites (p ++ [.key n]) = [])

theorem projected_child (p : List Step) (k : Step) (q : List Step) :
    (project root sites names p).read k = some q ↔
      q = p ++ [k] ∧ sites q ≠ [] ∧ read? root q ≠ none := by
  rw [project, Object.read_ofRead]
  cases h : sites (p ++ [k]) <;> cases r : read? root (p ++ [k]) <;>
    simp [eq_comm, h, r] <;> grind

theorem projected_storage (p : List Step) (k : Step) (q : List Step)
    (edge : (project root sites names p).read k = some q) :
    read? (read? root p).join [k] = some (read? root q).join := by
  obtain ⟨rfl, _, slot⟩ := (projected_child root sites names p k q).mp edge
  rw [read?_append] at slot ⊢
  cases h : read? root p with
  | none => simp [h] at slot
  | some x =>
    cases r : read? x [k] <;> simp [h, r] at slot ⊢

theorem projected_from (p q parent : List Step) (slot : read? root parent ≠ none) :
    follow (project root sites names) parent p = some q ↔
      q = parent ++ p ∧ read? root (parent ++ p) ≠ none ∧
      ∀ a k b, p = a ++ k :: b → sites (parent ++ a ++ [k]) ≠ [] := by
  induction p generalizing parent with
  | nil => simp [follow, slot]; exact eq_comm
  | cons k p ih =>
    rw [follow, Option.bind_eq_some_iff]
    constructor
    · rintro ⟨child, edge, rest⟩
      obtain ⟨rfl, present, ok⟩ := (projected_child root sites names parent k child).mp edge
      obtain ⟨target, pos, sub⟩ := (ih _ ok).mp rest
      refine ⟨by simpa using target, by simpa using pos, ?_⟩
      rintro (_ | ⟨j, a⟩) m b h
      · simp at h
        simpa [← h.1] using present
      · simp at h
        simpa [← h.1] using sub a m b h.2
    · rintro ⟨target, pos, sub⟩
      have ok : read? root (parent ++ [k]) ≠ none := by
        intro absent
        apply pos
        rw [show parent ++ k :: p = (parent ++ [k]) ++ p by simp, read?_append, absent]
        rfl
      refine ⟨parent ++ [k], (projected_child root sites names _ _ _).mpr
        ⟨rfl, by simpa using sub [] k p rfl, ok⟩, (ih _ ok).mpr ?_⟩
      refine ⟨by simpa using target, by simpa using pos, ?_⟩
      intro a m b h
      simpa using sub (k :: a) m b (by simp [h])

theorem projected_path (p q : List Step) :
    follow (project root sites names) [] p = some q ↔
      q = p ∧ read? root p ≠ none ∧
      ∀ a k b, p = a ++ k :: b → sites (a ++ [k]) ≠ [] := by
  simpa using projected_from root sites names p q [] (by simp [read?])

-- A different set of eligible sites or different values need not
-- change even one edge. The path coordinates are for one snapshot only.
theorem same_paths {E : Type} (other : Option (Value N)) (next : List Step → List E)
    (bounded : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → next (p ++ [.key n]) = [])
    (slots : ∀ p, read? root p = none ↔ read? other p = none)
    (presence : ∀ p, sites p = [] ↔ next p = []) :
    project root sites names = project other next bounded := by
  funext p
  apply Object.ext
  intro k
  have same : ∀ q, (project root sites names p).read k = some q ↔
      (project other next bounded p).read k = some q := by
    intro q
    simp only [projected_child, ne_eq, slots, presence]
  cases a : (project root sites names p).read k with
  | none =>
    cases b : (project other next bounded p).read k with
    | none => rfl
    | some q => exact (a.symm.trans ((same q).mpr b))
  | some q => exact ((same q).mp a).symm

#print axioms same_paths
#print axioms projected_from
#print axioms projected_child
#print axioms projected_storage
#print axioms projected_path

end Wave.Schema.Graph
