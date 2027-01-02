import Wave.Algebra.Value.Protection.Compatibility

namespace Wave.Algebra.Value.Protection.Extent

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Observation
variable {N : Type}

-- A position may be required by a preserved input or by a surviving
-- child. It need not be the entire domain of the proposed array.
theorem range_iff (required proposed actual : Nat) :
    ((∀ i, i < required → i < actual) ∧
      (∀ i, i < actual → i < required ∨ i < proposed)) ↔
      required ≤ actual ∧ actual ≤ max required proposed := by
  constructor
  · rintro ⟨preserve,origin⟩
    constructor
    · exact Nat.le_of_not_gt fun h => Nat.lt_irrefl _ (preserve actual h)
    · exact Nat.le_of_not_gt fun h => by
        have := origin _ h
        omega
  · rintro ⟨a,b⟩
    constructor <;> intro i h <;> omega

theorem exact_domain (required actual : Nat) :
    (∀ i, i < actual ↔ i < required) ↔ actual = required := by
  constructor
  · intro h
    have := h actual
    have := h required
    omega
  · rintro rfl; simp

-- Vary only the output length. The recursive rule for each item stays fixed.
def atLength (n : Nat) (a b : Wave.Algebra.Array (Value N)) :=
  Wave.Algebra.Array.ofObject n (Object.ofRead
    (fun i => fill a.items[i.val]?.join b.items[i.val]?.join)
    ⟨List.finRange n,fun i h => (h (List.mem_finRange i)).elim⟩)

variable (a b : Wave.Algebra.Array (Value N))

theorem item (n : Nat) (i : Fin n) :
    (atLength n a b).read i = fill a.items[i.val]?.join b.items[i.val]?.join :=
  Object.read_ofRead _ _ _

theorem fixed_extent :
    some (Value.array (atLength a.length a b)) = fill (some (Value.array a)) (some (Value.array b)) := by
  cases a with
  | mk n d v =>
    let a : Wave.Algebra.Array (Value N) := ⟨n,d,v⟩
    let out := positions (fill (some (Value.array a)) (some (Value.array b)))
    change some (Value.array (atLength n a b)) = some (Value.array out)
    apply congrArg some
    apply congrArg Value.array
    refine Wave.Algebra.Array.ext ?_ ?_
    · rfl
    intro i
    have e := at_slot (some (Value.array b)) a i
    refine (item a b n i).trans ?_
    rw [Wave.Algebra.Array.getElem?_items,Wave.Algebra.Array.getElem?_items,
      dite_eq_left (show i.val < a.length from i.isLt)]
    have see : child (fill (some (Value.array a)) (some (Value.array b))) (.index i.val) = out.read i := by
      change (if h : i.val < out.length then some (out.read ⟨i.val,h⟩) else none).join = _
      rw [dite_eq_left (show i.val < out.length from i.isLt)]
      rfl
    rw [see] at e
    exact e.symm

theorem coincide_iff :
    atLength a.length a b = atLength (max a.length b.length) a b ↔ b.length ≤ a.length := by
  constructor
  · intro h
    have eq : a.length = max a.length b.length := congrArg Wave.Algebra.Array.length h
    omega
  · intro h
    rw [Nat.max_eq_left h]

-- Retaining a value entails a position even without any requirement
-- to preserve the initial length. No position may spring from nowhere.
theorem single (out : Wave.Algebra.Array (Value N)) (v : Value N)
    (held : out.items[0]?.join = some v) (origin : ∀ i, i < out.length → i < 1 ∨ i < 0) :
    out = Wave.Algebra.Array.ofItems [some v] := by
  rw [Wave.Algebra.Array.getElem?_items] at held
  split at held
  · rename_i h
    have l : out.length = 1 := by
      have := origin 1
      omega
    apply Wave.Algebra.Array.ext l
    intro i
    have hi : i = ⟨0,h⟩ := Fin.ext (by omega)
    subst i
    exact held.trans (Wave.Algebra.Array.read_ofItems [some v] ⟨0,by simp⟩).symm
  · contradiction

theorem empty_proposal (n : Nat) (out : Wave.Algebra.Array (Value N))
    (present : ∀ i, i < n → i < out.length) (origin : ∀ i, i < out.length → i < n ∨ i < 0) :
    out.length = n := by
  have bounds := (range_iff n 0 out.length).mp ⟨present,origin⟩
  omega

theorem observations :
    (∀ i, (read? (some (Value.array a)) [.index i]).isSome =
      (read? (some (Value.array b)) [.index i]).isSome) ↔ a.length = b.length := by
  rw [← exact_domain b.length a.length]
  apply forall_congr'
  intro i
  by_cases left : i < a.length <;> by_cases right : i < b.length <;>
    simp [read?,positions,left,right]

#print axioms observations
#print axioms empty_proposal
#print axioms range_iff
#print axioms exact_domain
#print axioms item
#print axioms fixed_extent
#print axioms coincide_iff
#print axioms single

end Wave.Algebra.Value.Protection.Extent
