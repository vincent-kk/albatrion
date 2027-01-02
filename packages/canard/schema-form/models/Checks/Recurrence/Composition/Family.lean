import Wave.Recurrence.Settlement.Laws

namespace Checks.Recurrence.Composition

open Wave.Recurrence.Settlement

-- A fixed finite set of surviving positions. Rows may have different
-- state types and local waves. They receive the same upstream state
-- and cannot change it or observe one another directly.
variable {K X : Type} {Y : K → Type}
    (driver : Nat → X) (advance : X → X) (front : ∀ i, driver (i+1) = advance (driver i))
    (rows : Nat → (k : K) → Y k) (step : (k : K) → X → Y k → Y k)
    (localStep : ∀ i k, rows (i+1) k = step k (driver i) (rows i k))

theorem together (n : Nat) :
    (driver (n+1), rows (n+1)) = (driver n, rows n) ↔
    driver (n+1) = driver n ∧ ∀ k, rows (n+1) k = rows n k := by
  rw [Prod.mk.injEq, funext_iff]

theorem upstream (d : Diverges driver) :
    Diverges (fun n => (driver n, rows n)) :=
  fun n h => d n (congrArg Prod.fst h)

variable (t : Nat) (fixed : driver (t+1) = driver t)
include front fixed

theorem constant (i : Nat) (after : t ≤ i) : driver i = driver t := by
  obtain ⟨k, rfl⟩ := Nat.exists_eq_add_of_le after
  exact stays driver advance front fixed k

include localStep

-- The clock starts at the actual state reached when the driver
-- settles. Reinitializing a row here could erase a pending change.
theorem holds (k : K) (i : Nat) (after : t ≤ i)
    (same : rows (i+1) k = rows i k) (n : Nat) (late : i ≤ n) :
    rows (n+1) k = rows n k := by
  obtain ⟨d, rfl⟩ := Nat.exists_eq_add_of_le late
  clear late
  induction d with
  | zero => exact same
  | succ d ih =>
    rw [← Nat.add_assoc]
    rw [localStep, ih, constant driver advance front t fixed (i+d+1) (by omega)]
    rw [localStep, constant driver advance front t fixed (i+d) (by omega)] at ih
    exact ih

theorem at_time (n : Nat) (after : t ≤ n) :
    (driver (n+1), rows (n+1)) = (driver n, rows n) ↔
      ∀ k, ∃ i, t ≤ i ∧ i ≤ n ∧ rows (i+1) k = rows i k := by
  rw [together, constant driver advance front t fixed (n+1) (by omega),
    constant driver advance front t fixed n after, and_iff_right rfl]
  exact ⟨fun all k => ⟨n, after, Nat.le_refl _, all k⟩, fun all k => by
    obtain ⟨i, a, b, same⟩ := all k
    exact holds driver advance front rows step localStep t fixed k i a same n b⟩

theorem finite (keys : List K) (all : ∀ k, k ∈ keys) :
    Settles (fun i => (driver i, rows i)) ↔
      ∀ k, Settles (fun n => rows (t+n) k) := by
  constructor
  · rintro ⟨i, eq⟩ k
    let next := fun a : X × ((j : K) → Y j) =>
      (advance a.1, fun j => step j a.1 (a.2 j))
    have full (n : Nat) : (driver (n+1), rows (n+1)) = next (driver n, rows n) :=
      Prod.ext (front n) (funext (localStep n))
    have later := stays (fun n => (driver n, rows n)) next full eq
    refine ⟨i, ?_⟩
    change rows (t+(i+1)) k = rows (t+i) k
    rw [show t+(i+1) = i+(t+1) by omega, Nat.add_comm t i]
    exact congrFun (congrArg Prod.snd ((later (t+1)).trans (later t).symm)) k
  · intro each
    have bound (ks : List K) :
        ∃ m, t ≤ m ∧ ∀ k ∈ ks, ∃ i, t ≤ i ∧ i ≤ m ∧ rows (i+1) k = rows i k := by
      induction ks with
      | nil => exact ⟨t, Nat.le_refl _, by simp⟩
      | cons k ks ih =>
        obtain ⟨m, h, rest⟩ := ih
        obtain ⟨n, hit⟩ := each k
        refine ⟨max m (t+n), by omega, ?_⟩
        intro j mem
        rcases List.mem_cons.mp mem with rfl | tail
        · exact ⟨t+n, by omega, by omega, hit⟩
        obtain ⟨i, a, b, yes⟩ := rest j tail
        exact ⟨i, a, by omega, yes⟩
    obtain ⟨m, after, ready⟩ := bound keys
    exact ⟨m, (at_time driver advance front rows step localStep t fixed m after).mpr
      (fun k => ready k (all k))⟩

theorem divergence (keys : List K) (all : ∀ k, k ∈ keys) :
    Diverges (fun i => (driver i, rows i)) ↔
      ∃ k, Diverges (fun n => rows (t+n) k) := by
  simp only [diverges_iff, finite driver advance front rows step localStep t fixed keys all,
    Classical.not_forall]

#print axioms together
#print axioms upstream
#print axioms constant
#print axioms holds
#print axioms at_time
#print axioms finite
#print axioms divergence

end Checks.Recurrence.Composition
