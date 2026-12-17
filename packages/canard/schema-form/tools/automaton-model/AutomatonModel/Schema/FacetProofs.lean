import AutomatonModel.Schema.Compile
import AutomatonModel.Laws

namespace AutomatonModel.Engine

private theorem maximum_rank_le (ids : List Nat) (initial bound : Nat) :
    ids.foldl (fun best id => max best (id + 1)) initial ≤ bound ↔
      initial ≤ bound ∧ ∀ id ∈ ids, id + 1 ≤ bound := by
  induction ids generalizing initial with
  | nil => simp
  | cons id rest ih =>
    rw [List.foldl_cons, ih, Nat.max_le]
    constructor
    · rintro ⟨⟨first, current⟩, earlier⟩
      refine ⟨first, fun member present => ?_⟩
      rcases List.mem_cons.mp present with same | another
      · simpa [same] using current
      · exact earlier member another
    · rintro ⟨first, upper⟩
      exact ⟨⟨first, upper id List.mem_cons_self⟩, fun member found => upper member (List.mem_cons_of_mem _ found)⟩

theorem largestSetting_same_set (first second : List Nat) (contains : Nat → Bool)
    (same : ∀ id, id ∈ first ↔ id ∈ second) :
    largestSetting first contains = largestSetting second contains := by
  unfold largestSetting
  dsimp only
  suffices equal : (List.filter contains first).foldl (fun best id => max best (id + 1)) 0 =
      (List.filter contains second).foldl (fun best id => max best (id + 1)) 0 by rw [equal]
  have member (id : Nat) : id ∈ first.filter contains ↔ id ∈ second.filter contains := by
    simp only [List.mem_filter, same id]
  apply Nat.le_antisymm
  · rw [maximum_rank_le]
    have upper := (maximum_rank_le _ _ _).mp (Nat.le_refl ((second.filter contains).foldl
      (fun best id => max best (id + 1)) 0))
    exact ⟨upper.1, fun id present => upper.2 id ((member id).mp present)⟩
  · rw [maximum_rank_le]
    have upper := (maximum_rank_le _ _ _).mp (Nat.le_refl ((first.filter contains).foldl
      (fun best id => max best (id + 1)) 0))
    exact ⟨upper.1, fun id present => upper.2 id ((member id).mpr present)⟩

theorem Form.settingWinner_same_set (F : Form) (first second : List Nat) (key : SettingKey)
    (same : ∀ id, id ∈ first ↔ id ∈ second) :
    F.settingWinner first key = F.settingWinner second key :=
  largestSetting_same_set first second _ same

theorem largestSetting_dominates (ids : List Nat) (contains : Nat → Bool) (winner id : Nat)
    (chosen : largestSetting ids contains = some winner) (present : id ∈ ids)
    (states : contains id = true) : id ≤ winner := by
  let best := (ids.filter contains).foldl (fun best id => max best (id + 1)) 0
  have included := (maximum_rank_le (ids.filter contains) 0 best).mp (Nat.le_refl best)
  have bounded := included.2 id (List.mem_filter.mpr ⟨present, states⟩)
  change (if best == 0 then none else some (best - 1)) = some winner at chosen
  split at chosen
  · contradiction
  · cases chosen
    omega

theorem Form.settingWinner_later_blocks (F : Form) (ids : List Nat) (key : SettingKey)
    (plain fragment : Nat) (fragmentAfter : plain < fragment) (selected : fragment ∈ ids)
    (states : (F.declarations[fragment]?).any (·.states key) = true) :
    F.settingWinner ids key ≠ some plain := by
  intro earlier
  have dominates := largestSetting_dominates ids _ plain fragment earlier selected states
  omega

theorem Form.orderedSelection_same_set (F : Form) (first second : List Nat)
    (same : ∀ id, id ∈ first ↔ id ∈ second) :
    F.orderedSelection first = F.orderedSelection second := by
  unfold Form.orderedSelection
  have membership : first.contains = second.contains := by
    funext id
    apply Bool.eq_iff_iff.mpr
    simp only [List.contains_iff_mem, same id]
  rw [membership]

theorem Form.facetedKinds_same_set (F : Form) (slot : Shape.Slot) (pattern : Pattern)
    (first second : List Nat) (same : ∀ id, id ∈ first ↔ id ∈ second) :
    F.facetedKinds slot pattern first = F.facetedKinds slot pattern second := by
  have order := F.orderedSelection_same_set first second same
  have facets : F.facetIndices first = F.facetIndices second := by
    unfold Form.facetIndices
    rw [order]
  unfold Form.facetedKinds Form.kindAnchor
  rw [order, facets]

def Kind.isWithin (k : Kind) (allowed : List Kind) : Prop :=
  k ∈ allowed ∨ k = .integer ∧ .number ∈ allowed

theorem Kind.intersect_shrinks (first later : List Kind) (k : Kind)
    (accepted : k ∈ Kind.intersect first later) :
    k.isWithin first ∧ k.isWithin later := by
  unfold Kind.intersect at accepted
  obtain ⟨original, member, keep⟩ := List.mem_filterMap.mp (List.mem_eraseDups.mp accepted)
  change (if later.contains original || (original == .integer && later.contains .number) then some original
      else if original == .number && later.contains .integer then some .integer else none) = some k at keep
  split at keep
  · rename_i check
    cases keep
    simp only [Bool.or_eq_true, Bool.and_eq_true, List.contains_iff_mem, beq_iff_eq] at check
    exact ⟨Or.inl member, check⟩
  · split at keep
    · rename_i check
      cases keep
      simp only [Bool.and_eq_true, List.contains_iff_mem, beq_iff_eq] at check
      exact ⟨Or.inr ⟨rfl, check.1 ▸ member⟩, Or.inl check.2⟩
    · contradiction

theorem Kind.isWithin_trans (k : Kind) (before after : List Kind)
    (narrowed : ∀ kind ∈ after, kind.isWithin before) (covered : k.isWithin after) :
    k.isWithin before := by
  rcases covered with found | ⟨rfl, number⟩
  · exact narrowed k found
  · rcases narrowed .number number with listed | ⟨impossible, _⟩
    · exact Or.inr ⟨rfl, listed⟩
    · contradiction

private theorem narrowType_preserves_refinement (slot : Shape.Slot) (anchor : Option (Nat × Declaration))
    (fallback : List Kind) (current : List Kind × Option TypeConflict) (row : Nat × Declaration)
    (first : ∀ k ∈ current.1, current.2 = none → k.isWithin fallback) :
    ∀ k ∈ (narrowType slot anchor fallback current row).1,
      (narrowType slot anchor fallback current row).2 = none → k.isWithin fallback := by
  rcases row with ⟨index, declaration⟩
  unfold narrowType
  dsimp only
  split
  · exact first
  · rename_i evaluate
    cases found : declaration.declaredKinds with
    | none => exact first
    | some later =>
      have noConflict : current.2 = none := by
        cases conflict : current.2
        · rfl
        · simp [conflict] at evaluate
      by_cases empty : (Kind.intersect current.1 later).isEmpty = true
      · simp [empty]
      · simp only [empty]
        intro k accepted _
        exact Kind.isWithin_trans k fallback current.1 (fun other listed => first other listed noConflict)
          (Kind.intersect_shrinks current.1 later k accepted).1

theorem Form.facetedKinds_keeps_first (F : Form) (slot : Shape.Slot) (pattern : Pattern)
    (selected : List Nat) (index : Nat) (first : Declaration) (node : Kind) (kinds : List Kind)
    (conflict : Option TypeConflict) (anchor : F.kindAnchor selected = some (index, first))
    (solved : F.facetedKinds slot pattern selected = some (node, kinds, conflict)) :
    node = first.kind ∧ (conflict = none → ∀ k ∈ kinds, k.isWithin first.kinds) := by
  unfold Form.facetedKinds at solved
  dsimp only at solved
  split at solved
  · contradiction
  · rw [anchor] at solved
    simp only [Option.map_some, Option.getD_some, Option.some.injEq, Prod.mk.injEq] at solved
    refine ⟨solved.1.symm, ?_⟩
    intro clear
    rw [← solved.2.1]
    have clear' := solved.2.2.trans clear
    let fold := narrowType slot (some (index, first)) first.kinds
    have run (rows : List (Nat × Declaration)) (current : List Kind × Option TypeConflict)
        (prior : ∀ k ∈ current.1, current.2 = none → k.isWithin first.kinds) :
        ∀ k ∈ (rows.foldl fold current).1, (rows.foldl fold current).2 = none → k.isWithin first.kinds := by
      induction rows generalizing current with
      | nil => exact prior
      | cons row rest ih =>
        exact ih (fold current row) (narrowType_preserves_refinement _ _ _ _ _ prior)
    intro k member
    exact run (F.facetRows (F.facetIndices selected)) (first.kinds, none)
      (fun _ present _ => Or.inl present) k member clear'

end AutomatonModel.Engine

namespace AutomatonModel.Schema
open Engine

theorem compiled_rank_order (schema : Authored) (limit : Nat) (compiled : Compiled)
    (_built : compile schema limit = .ok compiled) :
    List.Pairwise (fun a b => compare a.rank b.rank = .lt) compiled.rows :=
  compiled.strictRanks

theorem Compiled.fragment_blocks_plain (compiled : Compiled) (ids : List Nat) (key : SettingKey)
    (plain fragment : Nat) (plainIn : plain < compiled.rows.length) (fragmentIn : fragment < compiled.rows.length)
    (rankedLater : compare compiled.rows[plain].rank compiled.rows[fragment].rank = .lt)
    (selected : fragment ∈ ids) (states : compiled.rows[fragment].declaration.states key = true) :
    compiled.form.settingWinner ids key ≠ some plain := by
  have idsLater : plain < fragment := by
    by_cases ahead : plain < fragment
    · exact ahead
    · have backwards : fragment ≤ plain := by omega
      rcases Nat.lt_or_eq_of_le backwards with reverse | equal
      · have opposite := List.pairwise_iff_getElem.mp compiled.strictRanks fragment plain fragmentIn plainIn reverse
        rw [rank_swap _ _, rankedLater] at opposite
        contradiction
      · subst fragment
        exact (rank_irrefl _ rankedLater).elim
  apply compiled.form.settingWinner_later_blocks ids key plain fragment idsLater selected
  rw [compiled.declarationsMatch, List.getElem?_map, List.getElem?_eq_getElem fragmentIn]
  exact states

theorem compiled_settled_is_fixed (schema : Authored) (compiled : Compiled) (limit : Nat)
    (built : compile schema limit = .ok compiled) (inputs : List Input)
    (opened : (play compiled.form inputs).isOpen = true) :
    ∃ w, settle compiled.form ((play compiled.form inputs).startWork false) = .ok w ∧
      w.log = [] ∧ w.asked = [] ∧ compiled.form.project w.state = (play compiled.form inputs).live ∧
      w.state.cells = (play compiled.form inputs).cells :=
  settled_is_fixed compiled.form inputs (compile_wellFormed _ _ _ built) opened

end AutomatonModel.Schema

/-- info: 'AutomatonModel.Schema.compiled_rank_order' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Schema.compiled_rank_order

/-- info: 'AutomatonModel.Schema.Position.branch_in_authored_order' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Schema.Position.branch_in_authored_order

/-- info: 'AutomatonModel.Engine.Form.settingWinner_same_set' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Form.settingWinner_same_set

/-- info: 'AutomatonModel.Engine.Form.facetedKinds_same_set' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Form.facetedKinds_same_set

/-- info: 'AutomatonModel.Schema.Compiled.fragment_blocks_plain' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Schema.Compiled.fragment_blocks_plain

/-- info: 'AutomatonModel.Engine.Kind.intersect_shrinks' depends on axioms: [propext, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Kind.intersect_shrinks

/-- info: 'AutomatonModel.Engine.Form.facetedKinds_keeps_first' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Form.facetedKinds_keeps_first

/-- info: 'AutomatonModel.Schema.Conjunction.callback_grouping' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Schema.Conjunction.callback_grouping

/-- info: 'AutomatonModel.Schema.Conjunction.accepts_member' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Schema.Conjunction.accepts_member

/-- info: 'AutomatonModel.Schema.compile_wellFormed' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Schema.compile_wellFormed

/-- info: 'AutomatonModel.Schema.compiled_settled_is_fixed' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Schema.compiled_settled_is_fixed
