import Wave.Algebra.Value.Path.Laws

namespace Wave.Algebra.Value.Observation

open Wave.Algebra Wave.Algebra.Value.Path

-- The arity of an array matters even when all its slots are vacant.
inductive Label (N : Type) where
  | number (n : N)
  | string (s : String)
  | boolean (b : Bool)
  | null
  | object
  | array (length : Nat)
  deriving DecidableEq

variable {N : Type}
abbrev Raw (N : Type) := Option (Value N)

def label : Value N → Label N
  | .number n => .number n
  | .string s => .string s
  | .boolean b => .boolean b
  | .null => .null
  | .object _ => .object
  | .array a => .array a.length

def probe (root : Raw N) (p : List Step) := (read? root p).join.map label

-- A child is smaller only when it actually holds a value.
theorem descend (P : Value N → Prop)
    (step : ∀ v, (∀ k w, (read? (some v) [k]).join = some w → P w) → P v)
    (v : Value N) : P v := by
  refine Value.rec (motive_1 := P)
    (motive_2 := fun o => ∀ k h, P (o.value k h))
    (motive_3 := fun a => ∀ k h, P (a.value k h))
    ?_ ?_ ?_ ?_ ?_ ?_ (fun _ _ ih => ih) (fun _ _ _ ih => ih) v
  · intro n; apply step; rintro (_ | _) w h <;> contradiction
  · intro s; apply step; rintro (_ | _) w h <;> contradiction
  · intro b; apply step; rintro (_ | _) w h <;> contradiction
  · apply step; rintro (_ | _) w h <;> contradiction
  · intro o ih
    apply step
    rintro (k | i) w h
    · change o.read k = some w at h
      rw [Object.read] at h
      split at h <;> cases h
      exact ih _ _
    · contradiction
  · intro a ih
    apply step
    rintro (k | i) w h
    · contradiction
    · simp only [read?, positions] at h
      by_cases hi : i < a.length
      · simp [hi] at h
        change a.fields.read ⟨i, hi⟩ = some w at h
        rw [Object.read] at h
        split at h <;> cases h
        exact ih _ _
      · simp [hi] at h

theorem complete (x y : Raw N) (same : ∀ p, probe x p = probe y p) : x = y := by
  have present (v : Value N) : ∀ z, (∀ p, probe (some v) p = probe z p) → some v = z := by
    induction v using descend with
    | step v ih =>
      intro z eq
      have sub (k : Step) : (read? (some v) [k]).join = (read? z [k]).join := by
        cases h : (read? (some v) [k]).join with
        | none =>
          have e := eq [k]
          simp [probe, h] at e
          exact (by simpa using e.symm : (read? z [k]).join = none).symm
        | some w =>
          apply ih k w h
          intro p
          simpa only [probe, read_join_append, h] using eq ([k] ++ p)
      have root := eq []
      cases z with
      | none => contradiction
      | some w =>
        cases v <;> cases w <;> simp [probe, read?, label] at root ⊢ <;> try assumption
        · apply Object.ext
          exact fun k => sub (.key k)
        · rename_i a b
          apply Wave.Algebra.Array.ext root
          intro i
          have h := sub (.index i.val)
          simpa [read?, positions, i.isLt, show i.val < b.length by rw [← root]; exact i.isLt] using! h
  cases x with
  | some v => exact present v y same
  | none =>
    have h := same []
    cases y <;> first | rfl | contradiction

theorem empty (p : List Step) : (read? (none : Raw N) p).join = none := by
  induction p with
  | nil => rfl
  | cons k p ih => cases k <;> first | exact ih | rfl

theorem children (v : Value N) :
    ∃ ks : List Step, ∀ k, (read? (some v) [k]).join ≠ none → k ∈ ks := by
  cases v with
  | object o =>
    obtain ⟨ks, out⟩ := o.finite
    refine ⟨ks.map Step.key, ?_⟩
    rintro (k | i) hit
    · by_cases h : k ∈ ks
      · exact List.mem_map.mpr ⟨_, h, rfl⟩
      · exact False.elim (hit (show o.read k = none by simp [Object.read, out k h]))
    · exact False.elim (hit rfl)
  | array a =>
    refine ⟨(List.range a.length).map Step.index, ?_⟩
    rintro (k | i) hit
    · exact False.elim (hit rfl)
    · by_cases h : i < a.length
      · exact List.mem_map.mpr ⟨_, List.mem_range.mpr h, rfl⟩
      · exact False.elim (hit (by simp [read?, positions, h]))
  | _ => exact ⟨[], by rintro (_ | _) h <;> exact False.elim (h rfl)⟩

def Covers (x : Raw N) (ps : List (List Step)) :=
  ∀ p, p ∉ ps → (read? x p).join = none

theorem finite (x : Raw N) : ∃ ps, Covers x ps := by
  classical
  cases x with
  | none => exact ⟨[], fun p _ => empty p⟩
  | some v =>
    induction v using descend with
    | step v ih =>
      have each (k : Step) : ∃ ps, Covers (read? (some v) [k]).join ps := by
        cases h : (read? (some v) [k]).join with
        | none => exact ⟨[], fun p _ => empty p⟩
        | some w => exact ih k w h
      obtain ⟨ks, cover⟩ := children v
      refine ⟨[] :: ks.flatMap (fun k => (Classical.choose (each k)).map (k :: ·)), ?_⟩
      rintro (_ | ⟨k, p⟩) out
      · exact False.elim (out (.head _))
      rw [show k :: p = [k] ++ p from rfl, read_join_append]
      by_cases h : (read? (some v) [k]).join = none
      · rw [h, empty]
      apply Classical.choose_spec (each k)
      exact fun mem => out (.tail _ (List.mem_flatMap.mpr
        ⟨k, cover k h, List.mem_map.mpr ⟨p, mem, rfl⟩⟩))

def compareOn [DecidableEq N] (x y : Raw N) (ps : List (List Step)) :=
  ps.all fun p => decide (probe x p = probe y p)

theorem exact_test [DecidableEq N] (x y : Raw N) (ps : List (List Step))
    (a : Covers x ps) (b : Covers y ps) : compareOn x y ps = true ↔ x = y := by
  simp only [compareOn, List.all_eq_true, decide_eq_true_eq]
  constructor
  · intro eq
    apply complete
    intro p
    by_cases h : p ∈ ps
    · exact eq p h
    · simp [probe, a p h, b p h]
  · rintro rfl _ _
    rfl

-- Supply a finite enumeration when the storage representation
-- supports it. It may contain duplicates and irrelevant positions.
def equality [DecidableEq N]
    (enumerate : (v : Value N) → {ps // Covers (some v) ps}) : DecidableEq (Value N) :=
  fun x y =>
    let xs := enumerate x
    let ys := enumerate y
    let ps := xs.val ++ ys.val
    have exactTest : compareOn (some x) (some y) ps = true ↔ x = y :=
      (exact_test _ _ ps
        (fun p h => xs.property p (fun a => h (List.mem_append_left _ a)))
        (fun p h => ys.property p (fun a => h (List.mem_append_right _ a)))).trans
        ⟨Option.some.inj, congrArg some⟩
    if h : compareOn (some x) (some y) ps then isTrue (exactTest.mp h)
    else isFalse (mt exactTest.mpr h)

theorem available [DecidableEq N] : Nonempty (DecidableEq (Value N)) := by
  have enum (v : Value N) : Nonempty {ps // Covers (some v) ps} := by
    obtain ⟨ps, h⟩ := finite (some v)
    exact ⟨ps, h⟩
  exact ⟨equality (fun v => Classical.choice (enum v))⟩

#print axioms available
#print axioms empty
#print axioms children
#print axioms finite
#print axioms exact_test
#print axioms complete
#print axioms descend

end Wave.Algebra.Value.Observation
