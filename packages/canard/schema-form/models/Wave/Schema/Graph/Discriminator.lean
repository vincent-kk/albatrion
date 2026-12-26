namespace Wave.Schema.Graph.Discriminator

variable {D : Type} (ds : List D)

-- Counts are over branch occurrences, not distinct labels. If the
-- tag is necessary for validity and at most one branch matches it,
-- exactly-one and at-least-one validate the same instances.
theorem count (matchesTag valid : D → Bool)
    (needed : ∀ d ∈ ds, valid d = true → matchesTag d = true) :
    (ds.filter valid).length ≤ (ds.filter matchesTag).length ∧
    ((ds.filter matchesTag).length ≤ 1 →
      ((ds.filter valid).length = 1 ↔ 0 < (ds.filter valid).length)) := by
  have le : (ds.filter valid).length ≤ (ds.filter matchesTag).length := by
    induction ds with
    | nil => exact Nat.le_refl 0
    | cons d ds ih =>
      have tail := ih fun e h => needed e (by simp [h])
      have head := needed d (by simp)
      cases m : matchesTag d <;> cases v : valid d <;>
        simp [m, v] at head ⊢ <;> omega
  exact ⟨le, by omega⟩

#print axioms count

end Wave.Schema.Graph.Discriminator
