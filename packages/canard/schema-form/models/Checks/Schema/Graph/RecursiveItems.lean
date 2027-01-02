import Wave.Schema.Graph.RecursiveItems

namespace Wave.Schema.Graph

open Wave.Algebra Wave.Algebra.Value.Path

variable {N X : Type}

-- One template for all positions, recursively. No compiler or extra
-- index bounds are supplied. The inner option is the stored value.
theorem recursive_items (root : Option (Value N)) :
    ∃ children : Option (Value N) → Object Step (Option (Value N)),
      (∀ x i, (children x).read (.index i) = read? x [.index i]) ∧
      (∀ x name, (children x).read (.key name) = none) ∧
      FiniteBelow children root := by
  let slots := fun (x : Option (Value N)) (k : Step) =>
    match k with
    | .index i => read? x [.index i]
    | .key _ => none
  have support : ∀ x, ∃ keys : List Step, ∀ k, k ∉ keys → (slots x k).isSome = false := by
    intro x
    refine ⟨(List.range (positions x).length).map Step.index, ?_⟩
    rintro (name | i) outside
    · rfl
    · have out : (positions x).length ≤ i := Nat.le_of_not_gt fun h =>
        outside (List.mem_map.mpr ⟨i, List.mem_range.mpr h, rfl⟩)
      simp [slots, read?_outside x [] i out]
  let children := fun x => Object.ofRead (slots x) (support x)
  refine ⟨children, by simp [children, slots], by simp [children, slots], ?_⟩
  apply finite_of_key_rank children root id _ (fun _ => 0)
  · simp [children, slots]
  · rintro x (name | i) y edge <;> simp [children, slots] at edge
    exact edge

-- The opposite case is reachable even with a finite raw value.
-- A declared object child continues to appear without a binding.
theorem recursive_property (name : String) (root : Option (Value N)) :
    ∃ children : Option (Value N) → Object Step (Option (Value N)),
      (∀ x k, (children x).read k =
        if let .key n := k then (if n = name then read? x [k] else none) else none) ∧
      ¬ FiniteBelow children root := by
  classical
  let next := fun x : Option (Value N) => (Value.fields x).read name
  let children := fun x => Object.empty.write (Step.key name) (some (next x))
  refine ⟨children, ?_, (infinite_iff_chain children root).mpr ?_⟩
  · rintro x (n | i)
    · by_cases same : n = name <;> simp [children, Object.write, same, read?, next]
    · simp [children, Object.write]
  · let xs : Nat → Option (Value N) := Nat.rec root (fun _ x => next x)
    exact ⟨xs, fun _ => .key name, rfl, fun i => Object.read_write _ _ _⟩

#print axioms recursive_items
#print axioms recursive_property

end Wave.Schema.Graph
