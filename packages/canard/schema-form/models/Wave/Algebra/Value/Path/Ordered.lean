import Wave.Algebra.Value.Path.Laws

namespace Wave.Algebra.Value.Path.Ordered

open Wave.Algebra Wave.Algebra.Value.Path

variable {N : Type} (root : Option (Value N)) (p rest : List Step)
  (parent child : Option (Value N))

-- Payloads have already been calculated. No expression observes an
-- intermediate tree. The writes are replacements, not parent merges.
theorem parent_last :
    write (write root (p ++ rest) child) p parent = write root p parent := by
  simp only [write, modify_append, modify_modify]
  rfl

theorem parent_first :
    write (write root p parent) (p ++ rest) child = write root p (write parent rest child) := by
  simp only [write, modify_append, modify_modify]
  rfl

theorem commute_iff :
    write (write root (p ++ rest) child) p parent =
      write (write root p parent) (p ++ rest) child ↔
    read? root p = none ∨ write parent rest child = parent := by
  rw [parent_last, parent_first]
  constructor
  · intro same
    cases slot : read? root p with
    | none => exact Or.inl rfl
    | some raw =>
      have eq := congrArg (fun tree => read? tree p) same
      rw [read?_write _ _ _ _ slot, read?_write _ _ _ _ slot] at eq
      exact Or.inr (Option.some.inj eq).symm
  · rintro (missing | inert)
    · exact (no_position_iff root p).mp missing _ _
    · rw [inert]

-- In an arbitrary finite run of replacements under p, a replacement
-- of p cuts off the entire preceding prefix. The suffix runs locally.
theorem last_parent (earlier later : List (List Step × Option (Value N))) :
    let put := fun tree (r : List Step × Option (Value N)) => write tree (p ++ r.1) r.2
    let localPut := fun tree (r : List Step × Option (Value N)) => write tree r.1 r.2
    (earlier ++ ([], parent) :: later).foldl put root =
      write root p (later.foldl localPut parent) := by
  intro put localPut
  have erase : ∀ (xs : List (List Step × Option (Value N))) tree,
      write (xs.foldl put tree) p parent = write tree p parent := by
    intro xs
    induction xs with
    | nil => exact fun _ => rfl
    | cons r rs ih =>
      intro tree
      rw [List.foldl_cons, ih]
      exact parent_last tree p r.1 parent r.2
  rw [List.foldl_append, List.foldl_cons]
  have first : put (earlier.foldl put root) ([], parent) = write root p parent := by
    simpa [put] using erase earlier root
  rw [first]
  clear first erase
  induction later generalizing parent with
  | nil => rfl
  | cons r rs ih =>
    rw [List.foldl_cons, List.foldl_cons]
    exact (congrArg (fun t => rs.foldl put t) (parent_first root p r.1 parent r.2)).trans
      (ih (localPut parent r))

#print axioms parent_last
#print axioms parent_first
#print axioms commute_iff
#print axioms last_parent

end Wave.Algebra.Value.Path.Ordered
