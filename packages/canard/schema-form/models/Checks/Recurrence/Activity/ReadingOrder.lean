import Wave.Schema.Declarations.ReadingOrder
import Checks.Recurrence.Decrease

namespace Checks.Recurrence.Activity.ReadingOrder

open Wave.Algebra Wave.Schema Wave.Recurrence.Settlement
open Wave.Schema.Declarations Wave.Schema.Declarations.ReadingOrder

-- The coordinates are the fixed tag or condition inputs. No defaults,
-- intervening writes or changes to the conversions. The next structure
-- is a deterministic function of the entire tuple, including absences.
variable {K D N S : Type} (base : K → Interpretation N)
  (allow : K → D → Value.Kind → Bool) (raw : K → Option (Value N))
  (sites : S → K → List D) (keys : List K)

def reading (s : S) (k : K) :=
  Field.read (joint (base k) (allow k) (sites s k)) (raw k)

def total (s : S) :=
  (keys.map fun k => rank (base k) (allow k) (raw k) (sites s k)).sum

theorem cost (s : S) : total base allow raw sites keys s ≤ 3 * keys.length := by
  induction keys with
  | nil => simp [total]
  | cons k keys ih =>
    have h := bound (base k) (allow k) (raw k) (sites s k)
    simp only [total, List.map_cons, List.sum_cons, List.length_cons] at ih ⊢
    omega

theorem step (s t : S) (keep : ∀ k ∈ keys, ∀ v, reading base allow raw sites s k = some v →
    (joint (base k) (allow k) (sites t k)).allows v.kind = true) :
    total base allow raw sites keys t ≤ total base allow raw sites keys s ∧
    (total base allow raw sites keys t = total base allow raw sites keys s →
      keys.map (reading base allow raw sites t) = keys.map (reading base allow raw sites s)) := by
  induction keys with
  | nil => exact ⟨Nat.le_refl _, fun _ => rfl⟩
  | cons k keys ih =>
    obtain ⟨tail, rest⟩ := ih fun j h => keep j (List.mem_cons_of_mem _ h)
    obtain ⟨head, here⟩ := progress (base k) (allow k) (raw k) (sites s k) (sites t k)
      (keep k (by simp))
    simp only [total, List.map_cons, List.sum_cons] at tail rest ⊢
    refine ⟨by omega, fun eq => ?_⟩
    rw [rest (by omega)]
    exact congrArg (fun v => v :: _) (here (by omega))

variable (resolve : List (Option (Value N)) → S)
  (states : Nat → S)
  (wave : ∀ n, states (n+1) = resolve (keys.map (reading base allow raw sites (states n))))
include wave

-- Only the finite interval under consideration needs the preservation
-- property. A final step can still change the structure with no change
-- of reading, hence the extra wave after the last possible decrease.
theorem fixed_by (start m : Nat)
    (enough : total base allow raw sites keys (states start) ≤ m)
    (keep : ∀ i ≤ m, ∀ k ∈ keys, ∀ v, reading base allow raw sites (states (start+i)) k = some v →
      (joint (base k) (allow k) (sites (states (start+i+1)) k)).allows v.kind = true) :
    states (start+m+2) = states (start+m+1) := by
  apply Decrease.fixed states (fun s => resolve (keys.map (reading base allow raw sites s))) wave
    (fun n => total base allow raw sites keys (states n)) start m enough
  intro i limit
  obtain ⟨le, eq⟩ := step base allow raw sites keys (states (start+i)) (states (start+i+1))
    (keep i limit)
  rcases Nat.lt_or_eq_of_le le with drop | same
  · exact Or.inl drop
  · right
    rw [wave, eq same, ← wave]

-- A divergent run must repeatedly exclude a kind it has just read.
-- This gives a finite distance to a witness, not a divergence test.
theorem loss (div : Diverges states) (start : Nat) :
    ∃ i ≤ 3 * keys.length, ∃ k ∈ keys, ∃ v,
      reading base allow raw sites (states (start+i)) k = some v ∧
      (joint (base k) (allow k) (sites (states (start+i+1)) k)).allows v.kind = false := by
  apply Classical.byContradiction
  intro none
  apply div (start + 3 * keys.length + 1)
  apply fixed_by base allow raw sites keys resolve states wave start _
    (cost base allow raw sites keys (states start))
  intro i limit k hit v old
  apply Classical.byContradiction
  intro no
  exact none ⟨i, limit, k, hit, v, old, Bool.eq_false_iff.mpr no⟩

-- The first evaluation can only add constraints to the common
-- declarations. The host test then gives a sharper bound.
theorem first_fixed (extra : K → List D)
    (append : ∀ k ∈ keys, sites (states 1) k = sites (states 0) k ++ extra k)
    (keep : ∀ k ∈ keys, ∀ v, reading base allow raw sites (states 0) k = some v →
      ∀ d ∈ extra k, allow k d v.kind = true) :
    states 2 = states 1 := by
  have eq : keys.map (reading base allow raw sites (states 1)) =
      keys.map (reading base allow raw sites (states 0)) := by
    apply List.map_congr_left
    intro k hk
    unfold reading
    rw [append k hk]
    exact (host (base k) (allow k) (raw k) _ _).mpr (keep k hk)
  rw [wave 1, eq, ← wave 0]

#print axioms loss
#print axioms first_fixed
#print axioms cost
#print axioms step
#print axioms fixed_by

end Checks.Recurrence.Activity.ReadingOrder
