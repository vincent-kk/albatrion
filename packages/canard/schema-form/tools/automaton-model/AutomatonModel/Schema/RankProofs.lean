import AutomatonModel.Schema.Declarations
import Init.Data.Order.Lemmas

namespace AutomatonModel.Schema
open Engine

private theorem rankStep_le (a b : Nat × Nat) :
    (compareRankStep a b).isLE = true ↔ a.1 < b.1 ∨ a.1 = b.1 ∧ a.2 ≤ b.2 := by
  unfold compareRankStep
  cases first : compare a.1 b.1 <;> cases second : compare a.2 b.2 <;>
    simp [Ordering.then, Ordering.isLE, Nat.compare_eq_lt, Nat.compare_eq_gt] at * <;> omega

private theorem rankStep_eq (a b : Nat × Nat) :
    compareRankStep a b = .eq ↔ a = b := by
  unfold compareRankStep
  cases first : compare a.1 b.1 <;>
    simp [Ordering.then, Nat.compare_eq_lt, Nat.compare_eq_gt, Prod.ext_iff] at * <;> omega

private theorem rankStep_swap (a b : Nat × Nat) :
    compareRankStep a b = (compareRankStep b a).swap := by
  have first := Nat.compare_swap a.1 b.1
  have second := Nat.compare_swap a.2 b.2
  unfold compareRankStep
  rw [← first, ← second]
  cases compare a.1 b.1 <;> cases compare a.2 b.2 <;> rfl

private local instance : Ord (Nat × Nat) := ⟨compareRankStep⟩

private local instance : Std.TransOrd (Nat × Nat) where
  eq_swap := rankStep_swap _ _
  isLE_trans := by
    intro a b c ab bc
    change (compareRankStep a b).isLE = true at ab
    change (compareRankStep b c).isLE = true at bc
    change (compareRankStep a c).isLE = true
    rw [rankStep_le] at ab bc ⊢
    omega

private local instance : Std.LawfulEqOrd (Nat × Nat) where
  eq_of_compare := (rankStep_eq _ _).mp
  compare_self := (rankStep_eq _ _).mpr rfl

private theorem rankVector_eq (a b : List (Nat × Nat)) :
    compareRankVector a b = .eq ↔ a = b := by
  change compare a b = .eq ↔ a = b
  exact Std.LawfulEqOrd.compare_eq_iff_eq

private theorem rankVector_trans (a b c : List (Nat × Nat))
    (ab : (compareRankVector a b).isLE = true) (bc : (compareRankVector b c).isLE = true) :
    (compareRankVector a c).isLE = true := by
  change (compare a c).isLE = true
  exact Std.TransCmp.isLE_trans (cmp := compare) (a := a) (b := b) (c := c) ab bc

private theorem rankVector_swap (a b : List (Nat × Nat)) :
    compareRankVector a b = (compareRankVector b a).swap := by
  change compare a b = (compare b a).swap
  exact Std.OrientedOrd.eq_swap

theorem rank_eq (a b : DeclarationRank) : compare a b = .eq ↔ a = b := by
  cases a with | mk av ap =>
  cases b with | mk bv bp =>
  change (compareRankVector av bv).then (compare ap bp) = .eq ↔ _
  cases h : compareRankVector av bv with
  | lt =>
    have ne : av ≠ bv := fun same => by rw [(rankVector_eq _ _).mpr same] at h; contradiction
    simp [Ordering.then, ne]
  | eq =>
    have same := (rankVector_eq _ _).mp h
    simp [Ordering.then, same]
  | gt =>
    have ne : av ≠ bv := fun same => by rw [(rankVector_eq _ _).mpr same] at h; contradiction
    simp [Ordering.then, ne]

theorem rank_swap (a b : DeclarationRank) : compare a b = (compare b a).swap := by
  change a.order b = (b.order a).swap
  have first := rankVector_swap b.vector a.vector
  have last := Nat.compare_swap a.preorder b.preorder
  unfold DeclarationRank.order
  rw [first, ← last]
  cases compareRankVector a.vector b.vector <;> cases compare a.preorder b.preorder <;> rfl

theorem rank_le_trans (a b c : DeclarationRank)
    (ab : (compare a b).isLE = true) (bc : (compare b c).isLE = true) :
    (compare a c).isLE = true := by
  change (a.order b).isLE = true at ab
  change (b.order c).isLE = true at bc
  change (a.order c).isLE = true
  unfold DeclarationRank.order at *
  cases left : compareRankVector a.vector b.vector
  all_goals cases right : compareRankVector b.vector c.vector
  all_goals simp only [left, right, Ordering.then, Ordering.isLE, Bool.false_eq_true] at ab bc
  all_goals try contradiction
  · have noGT := rankVector_trans a.vector b.vector c.vector (by simp [left]) (by simp [right])
    cases total : compareRankVector a.vector c.vector
    · rfl
    · have eq := (rankVector_eq _ _).mp total
      rw [← eq, rankVector_swap b.vector a.vector, left] at right
      contradiction
    · simp [total] at noGT
  · have same := (rankVector_eq _ _).mp right
    rw [← same, left]
    rfl
  · have same := (rankVector_eq _ _).mp left
    rw [same, right]
    rfl
  · have av := (rankVector_eq _ _).mp left
    have bv := (rankVector_eq _ _).mp right
    rw [av, bv, (rankVector_eq _ _).mpr rfl]
    exact Std.TransCmp.isLE_trans (cmp := compare) ab bc

theorem rank_lt_trans (a b c : DeclarationRank) (ab : compare a b = .lt)
    (bc : compare b c = .lt) : compare a c = .lt := by
  have noGT := rank_le_trans a b c (by simp [ab]) (by simp [bc])
  cases total : compare a c
  · rfl
  · have eq := (rank_eq _ _).mp total
    rw [← eq, rank_swap b a, ab] at bc
    contradiction
  · simp [total] at noGT

theorem rank_trichotomy (a b : DeclarationRank) :
    compare a b = .lt ∨ a = b ∨ compare b a = .lt := by
  cases total : compare a b with
  | lt => exact Or.inl rfl
  | eq => exact Or.inr (Or.inl ((rank_eq _ _).mp total))
  | gt => exact Or.inr (Or.inr (by rw [rank_swap, total]; rfl))

theorem rank_irrefl (a : DeclarationRank) : compare a a ≠ .lt := by
  rw [(rank_eq _ _).mpr rfl]
  decide

theorem rank_in_keyword (parentPath left right : List (Nat × Nat)) (keyword i j : Nat)
    (authored : i < j) (tie₁ tie₂ : Nat) :
    compare (⟨parentPath ++ (keyword, i) :: left, tie₁⟩ : DeclarationRank)
      ⟨parentPath ++ (keyword, j) :: right, tie₂⟩ = .lt := by
  change (compareRankVector (parentPath ++ (keyword, i) :: left)
    (parentPath ++ (keyword, j) :: right)).then _ = .lt
  have ranks : compareRankVector (parentPath ++ (keyword, i) :: left)
      (parentPath ++ (keyword, j) :: right) = .lt := by
    induction parentPath with
    | nil => simp [compareRankVector, List.compareLex_cons_cons, compareRankStep, Nat.compare_eq_lt.mpr authored, Ordering.then]
    | cons step tail ih =>
      simp only [List.cons_append, compareRankVector, List.compareLex_cons_cons] at ih ⊢
      rw [(rankStep_eq _ _).mpr rfl, Ordering.then, ih]
  rw [ranks]
  rfl

theorem field_plain_before_enclosing_fragment (parentPath tail suffix : List (Nat × Nat))
    (field keyword fragment plainOrder fragmentOrder : Nat) (proper : 0 < keyword) :
    compare (⟨parentPath ++ (0, field) :: tail, plainOrder⟩ : DeclarationRank)
      ⟨parentPath ++ (keyword, fragment) :: suffix, fragmentOrder⟩ = .lt := by
  change (compareRankVector (parentPath ++ (0, field) :: tail)
    (parentPath ++ (keyword, fragment) :: suffix)).then _ = .lt
  have ranks : compareRankVector (parentPath ++ (0, field) :: tail)
      (parentPath ++ (keyword, fragment) :: suffix) = .lt := by
    induction parentPath with
    | nil => simp [compareRankVector, List.compareLex_cons_cons, compareRankStep, Nat.compare_eq_lt.mpr proper, Ordering.then]
    | cons step rest ih =>
      simp only [List.cons_append, compareRankVector, List.compareLex_cons_cons] at ih ⊢
      rw [(rankStep_eq _ _).mpr rfl, Ordering.then, ih]
  rw [ranks]
  rfl

def Row.rank (row : Row) : DeclarationRank :=
  (row.declaration.origin.map (·.rank)).getD ⟨[], 0⟩

def Row.withPreorder (row : Row) (index : Nat) : Row :=
  let origin := row.declaration.origin.getD { rank := ⟨[], 0⟩ }
  let numbered := { origin with rank := { origin.rank with preorder := index } }
  { row with declaration := { row.declaration with origin := some numbered } }

@[simp] theorem Row.numbered_preorder (row : Row) (index : Nat) :
    (row.withPreorder index).rank.preorder = index := rfl

def Row.rankLE (a b : Row) : Bool := (compare a.rank b.rank).isLE

def rankRows (rows : List Row) : List Row :=
  (rows.zipIdx.map (fun (row, index) => row.withPreorder index)).mergeSort Row.rankLE

theorem rankRows_strict (rows : List Row) :
    List.Pairwise (fun a b => compare a.rank b.rank = .lt) (rankRows rows) := by
  let numbered := rows.zipIdx.map (fun (row, index) => row.withPreorder index)
  have sorted : List.Pairwise (fun a b => (compare a.rank b.rank).isLE = true)
      (rankRows rows) := by
    apply List.pairwise_mergeSort
    · intro a b c ab bc
      exact rank_le_trans a.rank b.rank c.rank ab bc
    · intro a b
      rw [rank_swap b.rank a.rank]
      cases compare a.rank b.rank <;> rfl
  have base : (numbered.map (·.rank.preorder)).Nodup := by
    have sequence : numbered.map (·.rank.preorder) = rows.zipIdx.map Prod.snd := by
      simp [numbered, List.map_map, Function.comp_def]
    rw [sequence, List.zipIdx_map_snd]
    exact List.nodup_range'
  have moved := (List.mergeSort_perm numbered Row.rankLE).map (fun r => r.rank.preorder)
  have different : (List.map (fun r : Row => r.rank.preorder) (rankRows rows)).Nodup :=
    moved.nodup_iff.mpr base
  apply (sorted.and (List.pairwise_map.mp different)).imp
  intro a b h
  rcases h with ⟨le, distinct⟩
  cases order : compare a.rank b.rank with
  | lt => rfl
  | eq => exact (distinct (congrArg DeclarationRank.preorder ((rank_eq _ _).mp order))).elim
  | gt => simp [order] at le

theorem Position.branch_in_authored_order (parent : Position) (keyword : String)
    (group first second : Nat) (authored : first < second) (left right : List (Nat × Nat)) (p q : Nat) :
    compare (⟨(parent.branch keyword group first).vector ++ left, p⟩ : DeclarationRank)
      ⟨(parent.branch keyword group second).vector ++ right, q⟩ = .lt := by
  simpa [Position.branch, List.append_assoc] using
    rank_in_keyword parent.vector left right group first second authored p q

theorem Position.child_in_authored_order (parent : Position) (a b : Step)
    (first second : Nat) (authored : first < second) (left right : List (Nat × Nat)) (p q : Nat) :
    compare (⟨(parent.child a first []).vector ++ left, p⟩ : DeclarationRank)
      ⟨(parent.child b second []).vector ++ right, q⟩ = .lt := by
  simpa [Position.child, List.append_assoc] using
    rank_in_keyword parent.vector left right 0 first second authored p q

end AutomatonModel.Schema
