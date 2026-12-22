namespace Wave.Schema.Declarations

-- read returns none for a disabled fragment or an omitted keyword.
-- A formula or handler is identified by its declaration site.
variable {P A B : Type} (read : P → Option A) (xs ys : List P)

-- Keeping just the current winner gives the same result as collecting
-- every eligible declaration, even with a winner supplied by the parent.
theorem scan (base : Option A) :
    xs.foldl (fun acc p => read p <|> acc) base =
      ((xs.filterMap read).getLast? <|> base) := by
  induction xs generalizing base with
  | nil => rfl
  | cons p ps ih =>
    rw [List.foldl_cons, ih, List.filterMap_cons]
    cases read p <;> cases ps.filterMap read <;> rfl

theorem append :
    ((xs ++ ys).filterMap read).getLast? =
      ((ys.filterMap read).getLast? <|> (xs.filterMap read).getLast?) := by
  rw [List.filterMap_append, List.getLast?_append]
  cases (ys.filterMap read).getLast? <;> rfl

-- The trailing fragments may contribute to other keywords.
theorem winner (p : P) (a : A) (present : read p = some a)
    (later : ∀ q ∈ ys, read q = none) :
    ((xs ++ p :: ys).filterMap read).getLast? = some a := by
  have absent : ys.filterMap read = [] := by
    induction ys with
    | nil => rfl
    | cons q qs ih =>
      simp [later q (by simp), ih (fun r h => later r (by simp [h]))]
  rw [append, List.filterMap_cons, absent, present]
  rfl

-- The prefix is immaterial exactly when a later fragment contributes.
theorem covered_iff (a b : A) (diff : a ≠ b) :
    (ys.foldl (fun acc p => read p <|> acc) (some a) =
      ys.foldl (fun acc p => read p <|> acc) (some b)) ↔
    ∃ p ∈ ys, (read p).isSome := by
  induction ys with
  | nil => simp [diff]
  | cons p ps ih =>
    rw [List.foldl_cons, List.foldl_cons]
    cases h : read p with
    | none => simpa [h] using ih
    | some c => simp [h]

-- The order of adjacent fragments can only matter for a keyword both
-- supply. If a later declaration covers it, even that conflict is hidden.
theorem swap_iff (p q : P) (base : Option A) :
    ((p :: q :: ys).foldl (fun acc i => read i <|> acc) base =
      (q :: p :: ys).foldl (fun acc i => read i <|> acc) base) ↔
    ∀ a b, read p = some a → read q = some b → a = b ∨ ∃ i ∈ ys, (read i).isSome := by
  simp only [List.foldl_cons]
  cases hp : read p with
  | none => cases read q <;> simp
  | some a =>
    cases hq : read q with
    | none => simp
    | some b =>
      by_cases same : a = b
      · simp [same]
      · simpa [same] using covered_iff read ys b a (Ne.symm same)

-- A combined scan agrees with resolving each keyword independently.
theorem independent (other : P → Option B) (base : Option A × Option B) :
    xs.foldl (fun acc p => (read p <|> acc.1, other p <|> acc.2)) base =
      (((xs.filterMap read).getLast? <|> base.1),
       ((xs.filterMap other).getLast? <|> base.2)) := by
  rw [← scan, ← scan]
  induction xs generalizing base with
  | nil => rfl
  | cons p ps ih => exact ih (read p <|> base.1, other p <|> base.2)

#print axioms scan
#print axioms append
#print axioms winner
#print axioms covered_iff
#print axioms swap_iff
#print axioms independent

end Wave.Schema.Declarations
