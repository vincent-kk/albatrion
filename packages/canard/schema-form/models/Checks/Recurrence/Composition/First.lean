import Checks.Recurrence.Composition.Family

namespace Checks.Recurrence.Composition

variable {K X : Type} {Y : K → Type}

-- The bound for no rows is the driver's first fixed point.
theorem max_iff (keys : List K) (time : K → Nat) (t n : Nat) :
    keys.foldr (fun k m => max (time k) m) t ≤ n ↔
      t ≤ n ∧ ∀ k ∈ keys, time k ≤ n := by
  induction keys with
  | nil => simp
  | cons k ks ih =>
    rw [List.foldr_cons, Nat.max_le, ih]
    simp only [List.forall_mem_cons]
    exact ⟨fun h => ⟨h.2.1, h.1, h.2.2⟩, fun h => ⟨h.2.1, h.1, h.2.2⟩⟩

-- All times use the same clock. Before the upstream state settles,
-- a repeated row may still move on a later input.
theorem first (driver : Nat → X) (advance : X → X)
    (front : ∀ i, driver (i+1) = advance (driver i))
    (rows : Nat → (k : K) → Y k) (step : (k : K) → X → Y k → Y k)
    (localStep : ∀ i k, rows (i+1) k = step k (driver i) (rows i k))
    (t : Nat) (fixed : driver (t+1) = driver t)
    (early : ∀ i < t, driver (i+1) ≠ driver i)
    (keys : List K) (all : ∀ k, k ∈ keys) (time : K → Nat)
    (ready : ∀ k, t ≤ time k ∧ rows (time k + 1) k = rows (time k) k)
    (least : ∀ k i, t ≤ i → i < time k → rows (i+1) k ≠ rows i k) (n : Nat) :
    (driver (n+1), rows (n+1)) = (driver n, rows n) ↔
      keys.foldr (fun k m => max (time k) m) t ≤ n := by
  rw [max_iff]
  by_cases before : n < t
  · exact iff_of_false (fun h => early n before (congrArg Prod.fst h))
      (fun h => Nat.not_le_of_gt before h.1)
  have after := Nat.le_of_not_gt before
  rw [at_time driver advance front rows step localStep t fixed n after, and_iff_right after]
  constructor
  · intro done k _
    obtain ⟨i, a, b, eq⟩ := done k
    exact Nat.le_trans (Nat.le_of_not_gt (fun h => least k i a h eq)) b
  · exact fun done k => ⟨time k, (ready k).1, done k (all k), (ready k).2⟩

#print axioms max_iff
#print axioms first

end Checks.Recurrence.Composition
