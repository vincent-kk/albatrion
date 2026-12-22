import Wave.Algebra.Value.Protection.Extent

namespace Wave.Algebra.Value.Protection.ChildExtent

open Wave.Algebra
open Wave.Algebra.Value.Protection.Extent

variable {N : Type}

-- The array contains only the claims of the protected descendants.
-- Its original length carries no requirement unless the array itself is held.
abbrev Rows (N : Type) := Wave.Algebra.Array (Value N)

def needed (a : Rows N) :=
  (List.range a.length).filter fun i => a.items[i]?.join.isSome

def extent (a : Rows N) (p : Nat) :=
  (needed a).foldr (fun i n => max (i+1) n) p

variable (a b : Rows N)

theorem member (i : Nat) : i ∈ needed a ↔ a.items[i]?.join.isSome = true := by
  simp only [needed,List.mem_filter,List.mem_range,and_iff_right_iff_imp]
  intro h
  apply Classical.byContradiction
  intro outside
  rw [List.getElem?_eq_none (by simpa using Nat.le_of_not_gt outside)] at h
  contradiction

theorem lower (p n : Nat) :
    extent a p ≤ n ↔ p ≤ n ∧ ∀ i ∈ needed a, i < n := by
  unfold extent
  induction needed a with
  | nil => simp
  | cons i is ih =>
    simp only [List.foldr_cons, Nat.max_le, ih, List.forall_mem_cons]
    simp only [Nat.succ_le_iff]
    apply Iff.of_eq
    ac_rfl

theorem positions (p i : Nat) :
    i < extent a p ↔ i < p ∨ ∃ j ∈ needed a, i ≤ j := by
  unfold extent
  induction needed a with
  | nil => simp
  | cons j js ih =>
    simp only [List.foldr_cons, List.mem_cons, or_and_right, exists_or,
      exists_eq_left]
    have split (n : Nat) : i < max (j+1) n ↔ i ≤ j ∨ i < n := by omega
    rw [split,ih]
    apply Iff.of_eq
    ac_rfl

-- Keeping every proposed position and every protected item, with
-- no other positions except the required prefix, determines the length.
theorem unique (p n : Nat) :
    (∀ i, i < n ↔ i < p ∨ ∃ j ∈ needed a, i ≤ j) ↔ n = extent a p := by
  simp only [← positions]
  exact exact_domain _ _

theorem bounded (p : Nat) : extent a p ≤ max a.length p := by
  apply (lower a _ _).mpr
  refine ⟨Nat.le_max_right _ _,fun i h => ?_⟩
  have lt := List.mem_range.mp (List.mem_filter.mp h).1
  exact Nat.lt_of_lt_of_le lt (Nat.le_max_left _ _)

def result (held : Bool) :=
  atLength (if held then a.length else extent a b.length) a b

theorem held :
    some (Value.array (result a b true)) = fill (some (Value.array a)) (some (.array b)) :=
  fixed_extent a b

theorem free (i : Nat) :
    i < (result a b false).length ↔ i < b.length ∨ ∃ j ∈ needed a, i ≤ j :=
  positions a b.length i

theorem preserves (i : Nat) (hit : a.items[i]?.join.isSome = true) :
    i < (result a b false).length ∧
    Keeps a.items[i]?.join (result a b false).items[i]?.join := by
  have lt := (free a b i).mpr (.inr ⟨i,(member a i).mpr hit,(Nat.le_refl _)⟩)
  refine ⟨lt,?_⟩
  rw [Wave.Algebra.Array.getElem?_items (result a b false),dite_eq_left lt,Option.join_some]
  rw [show (result a b false).read ⟨i,lt⟩ = fill a.items[i]?.join b.items[i]?.join from
      item a b (extent a b.length) ⟨i,lt⟩]
  exact retains _ _

theorem no_effect :
    result a b false = b ↔ ∀ i : Nat, Keeps a.items[i]?.join b.items[i]?.join := by
  constructor
  · intro same i
    cases hit : a.items[i]?.join with
    | none => exact (exact_iff _ _).mp rfl
    | some v =>
      have h := (preserves a b i (by rw [hit]; rfl)).2
      rwa [same, hit] at h
  · intro all
    have size : extent a b.length = b.length := by
      apply Nat.le_antisymm
      · apply (lower _ _ _).mpr
        refine ⟨(Nat.le_refl _), fun i mem => ?_⟩
        apply Classical.byContradiction
        intro outside
        have eq := (exact_iff _ _).mpr (all i)
        rw [List.getElem?_eq_none (show b.items.length ≤ i by simpa using Nat.le_of_not_gt outside),
          Option.join_none, none_right] at eq
        have hit := (member a i).mp mem
        rw [eq] at hit
        contradiction
      · exact ((lower _ _ _).mp (Nat.le_refl _)).1
    change atLength (extent a b.length) a b = b
    rw [size]
    refine Wave.Algebra.Array.ext ?_ ?_
    · rfl
    intro i
    refine (item a b b.length i).trans (((exact_iff _ _).mpr (all i.val)).trans ?_)
    have yes : i.val < b.length := i.isLt
    rw [Wave.Algebra.Array.getElem?_items, dite_eq_left yes]
    rfl

#print axioms member
#print axioms lower
#print axioms positions
#print axioms unique
#print axioms bounded
#print axioms held
#print axioms free
#print axioms preserves
#print axioms no_effect

end Wave.Algebra.Value.Protection.ChildExtent
