import AutomatonModel.Engine.ReactionBudget
import AutomatonModel.Engine.ShapeProofs

namespace AutomatonModel.Engine
open Shape (Slot distinctInOrder)

private theorem distinctInOrder_length {α : Type} [BEq α] (xs : List α) :
    (distinctInOrder xs).length ≤ xs.length := by
  induction xs with
  | nil => exact Nat.le_refl _
  | cons x rest ih =>
    change ((distinctInOrder rest).filter (· != x)).length + 1 ≤ rest.length + 1
    exact Nat.succ_le_succ (Nat.le_trans (List.length_filter_le _ _) ih)

private theorem filtered_decl_bound {α β : Type} [BEq β] (xs : List α)
    (select : α → Option β) (keep : β → Bool) :
    ((distinctInOrder (xs.filterMap select)).filter keep).length ≤ xs.length :=
  Nat.le_trans (List.length_filter_le _ _)
    (Nat.le_trans (distinctInOrder_length _) (List.length_filterMap_le _ _))

private theorem Form.child_bound (F : Form) (s : State) (overlay : SourceOverlay) (width : Nat)
    (p : Place) (extent : (s.selectedMembers overlay p.slot p.lineage).length ≤ width) :
    (F.childPlaces s overlay p).length ≤ F.declarations.length + width := by
  unfold Form.childPlaces
  split
  · simp
  unfold Form.branchChildren
  dsimp only
  split
  · rw [List.length_map]
    exact Nat.le_trans (distinctInOrder_length _) (Nat.le_trans (List.length_filterMap_le _ _) (Nat.le_add_right _ _))
  · simp only [List.length_append, List.length_map, List.length_zipIdx]
    calc
      _ ≤ width + F.declarations.length := Nat.add_le_add extent (filtered_decl_bound F.declarations _ _)
      _ = _ := Nat.add_comm _ _
  · simp

private theorem flatMap_length_bound {α β : Type} (xs : List α) (f : α → List β) (limit : Nat)
    (sizes : ∀ x ∈ xs, (f x).length ≤ limit) : (xs.flatMap f).length ≤ xs.length * limit := by
  induction xs with
  | nil => simp
  | cons x rest ih =>
    simp only [List.flatMap_cons, List.length_append, List.length_cons, Nat.succ_mul]
    have head := sizes x List.mem_cons_self
    have tail := ih (fun y h => sizes y (List.mem_cons_of_mem _ h))
    omega

/-- Finite depth and a bound on the width of each array give a uniform layout capacity. -/
theorem Form.expand_capacity (F : Form) (s : State) (overlay : SourceOverlay)
    (width : Nat) (extents : ∀ p : Place, (s.selectedMembers overlay p.slot p.lineage).length ≤ width)
    (select : Slot → Nat → Bool) (depth : Nat) (slot : Slot) (pattern : Pattern) (owners : List Lifetime) :
    (F.expandWithin s overlay select depth slot pattern owners).length ≤ (F.declarations.length + width + 2) ^ depth := by
  induction depth generalizing slot pattern owners with
  | zero => simp [Form.expandWithin]
  | succ depth ih =>
    unfold Form.expandWithin
    split
    · simp
    · split
      · simp
      · rename_i p selected
        change ((F.childPlaces s overlay p).flatMap (fun (child, edge) =>
          F.expandWithin s overlay select depth child (pattern ++ [edge]) p.lineage)).length + 1 ≤
            (F.declarations.length + width + 2) ^ (depth + 1)
        let amount := (F.declarations.length + width + 2) ^ depth
        let children := fun (child, edge) => F.expandWithin s overlay select depth child (pattern ++ [edge]) p.lineage
        have sized := flatMap_length_bound (F.childPlaces s overlay p) children amount (by
          rintro ⟨child, edge⟩ _
          exact ih child (pattern ++ [edge]) p.lineage)
        have branches := F.child_bound s overlay width p (extents p)
        have positive : 0 < amount := Nat.pow_pos (by omega)
        rw [Nat.pow_succ]
        calc
          _ ≤ (F.childPlaces s overlay p).length * amount + 1 := Nat.succ_le_succ sized
          _ ≤ (F.childPlaces s overlay p).length * amount + amount := Nat.add_le_add_left positive _
          _ = ((F.childPlaces s overlay p).length + 1) * amount := by rw [Nat.succ_mul]
          _ ≤ (F.declarations.length + width + 2) * amount :=
            Nat.mul_le_mul_right _ (by omega)
          _ = amount * (F.declarations.length + width + 2) := Nat.mul_comm _ _

theorem Form.project_capacity (F : Form) (s : State) (overlay : SourceOverlay)
    (width : Nat) (extents : ∀ p : Place, (s.selectedMembers overlay p.slot p.lineage).length ≤ width) :
    (F.project s overlay).length ≤ (F.declarations.length + width + 2) ^ (F.depth + 1) :=
  F.expand_capacity s overlay width extents (F.select s) _ _ _ _

theorem le_maximum_of_mem (xs : List Nat) (x : Nat) (present : x ∈ xs) :
    x ≤ xs.foldr max 0 := by
  induction xs with
  | nil => cases present
  | cons y rest ih =>
    rcases List.mem_cons.mp present with rfl | later
    · exact Nat.le_max_left _ _
    · exact Nat.le_trans (ih later) (Nat.le_max_right _ _)

theorem Work.incomingWidth_bounded_at (w : Work) (slot : Slot) (lineage : List Lifetime) :
    (w.state.selectedMembers w.overlay slot lineage).length ≤ w.sourceWidth := by
  unfold State.selectedMembers
  cases found : w.state.selectedCell w.overlay slot lineage with
  | none => simp
  | some cell =>
    suffices cell.content.arrayWidth ≤ w.sourceWidth by
      cases kind : cell.content with
      | array order => simpa [kind, Content.arrayWidth] using this
      | _ => simp [kind]
    unfold Work.sourceWidth
    apply le_maximum_of_mem
    have raw (read : w.state.cell slot = some cell) :
        cell.content.arrayWidth ∈ (w.state.cells.map (·.2.content.arrayWidth)) ++
          w.overlay.sources.map (·.cell.content.arrayWidth) := by
      exact List.mem_append_left _ (List.mem_map.mpr ⟨(slot, cell), lookup_member read, rfl⟩)
    unfold State.selectedCell at found
    dsimp only at found
    split at found
    · exact raw found
    · generalize lookup : w.overlay.sources.find? _ = read at found
      cases read with
      | none =>
        simp only [Option.map_none, Option.orElse] at found
        split at found
        · exact raw found
        · contradiction
      | some selected =>
        simp only [Option.map_some, Option.orElse, Option.some.injEq] at found
        subst cell
        exact List.mem_append_right _ (List.mem_map.mpr ⟨selected, List.mem_of_find?_eq_some lookup, rfl⟩)

theorem Work.incomingWidth_bounded (w : Work) (p : Place) :
    (w.state.selectedMembers w.overlay p.slot p.lineage).length ≤ w.sourceWidth :=
  w.incomingWidth_bounded_at p.slot p.lineage

theorem Form.instanceBound_covers_current_layout (F : Form) (w : Work) :
    (w.project F).length ≤ F.instanceBound w :=
  F.project_capacity w.state w.overlay _ fun p =>
    Nat.le_trans (w.incomingWidth_bounded p) (Nat.le_max_right _ _)

theorem Work.inheritSolved_bounded_births (F : Form) (w : Work) :
    (w.inheritSolved (w.project F)).budget.lineage.length ≤ w.budget.lineage.length + F.instanceBound w := by
  have extend : ∀ (places : List Place) (budget : Budget),
      (places.foldl (fun ledger p =>
        if (ledger.lineage.lookup p.lineage).isSome then ledger else
          let scope := w.state.replacementScope p.lineage
          let inherited := (ledger.births.lookup (p.slot, scope)).getD ((ledger.atLineage p.owners).join w.caused)
          ledger.record p.lineage inherited) budget).lineage.length ≤ budget.lineage.length + places.length := by
    intro places
    induction places with
    | nil => intro budget; simp
    | cons p rest ih =>
      intro budget
      simp only [List.foldl_cons, List.length_cons]
      split
      · have found := ih budget
        exact Nat.le_trans found (Nat.le_succ _)
      · have grown := ih (budget.record p.lineage
          ((budget.births.lookup (p.slot, w.state.replacementScope p.lineage)).getD
            ((budget.atLineage p.owners).join w.caused)))
        have sized : (budget.record p.lineage
            ((budget.births.lookup (p.slot, w.state.replacementScope p.lineage)).getD
              ((budget.atLineage p.owners).join w.caused))).lineage.length ≤ budget.lineage.length + 1 :=
          Nat.succ_le_succ (List.length_filter_le _ _)
        dsimp only at grown ⊢
        omega
  have limited := extend ((w.project F).filter fun p => !w.state.wasThere p) w.budget
  have subset : ((w.project F).filter fun p => !w.state.wasThere p).length ≤ F.instanceBound w :=
    Nat.le_trans (List.length_filter_le _ _) (F.instanceBound_covers_current_layout w)
  exact Nat.le_trans limited (Nat.add_le_add_left subset _)

def SlotPositionsWithin (width : Nat) : Slot → Prop
  | .root => True
  | .prop owner _ | .item owner _ => SlotPositionsWithin width owner
  | .vacant owner index => SlotPositionsWithin width owner ∧ index + 1 ≤ width

theorem Form.authored_position_bound (F : Form) (d : Declaration) (declared : d ∈ F.declarations)
    (index : Nat) (position : .position index ∈ d.pattern) : index + 1 ≤ F.positionWidth := by
  apply le_maximum_of_mem
  exact List.mem_map.mpr ⟨.position index, List.mem_flatMap.mpr ⟨d, declared, position⟩, rfl⟩

private theorem Form.childPositionsWithin (F : Form) (s : State) (overlay : SourceOverlay) (p : Place)
    (parent : SlotPositionsWithin F.positionWidth p.slot) (child : Slot × Step)
    (listed : child ∈ F.childPlaces s overlay p) : SlotPositionsWithin F.positionWidth child.1 := by
  unfold Form.childPlaces at listed
  split at listed
  · simp at listed
  unfold Form.branchChildren at listed
  dsimp only at listed
  split at listed
  · obtain ⟨key, _, rfl⟩ := List.mem_map.mp listed
    exact parent
  · rcases List.mem_append.mp listed with member | position
    · obtain ⟨pair, _, rfl⟩ := List.mem_map.mp member
      exact parent
    · obtain ⟨index, inPositions, rfl⟩ := List.mem_map.mp position
      refine ⟨parent, ?_⟩
      have authored := (mem_distinctInOrder _ _).mp (List.mem_filter.mp inPositions).1
      obtain ⟨d, present, chose⟩ := List.mem_filterMap.mp authored
      generalize pattern : d.pattern.drop p.pattern.length = steps at chose
      split at chose
      · rename_i _ authoredIndex
        have same : authoredIndex = index := by
          split at chose <;> split at chose <;> cases chose <;> rfl
        subst authoredIndex
        exact F.authored_position_bound d present index
          (List.mem_of_mem_drop (by rw [pattern]; simp))
      · contradiction
  · cases listed

theorem Form.expanded_positions (F : Form) (s : State) (overlay : SourceOverlay)
    (select : Slot → Nat → Bool) (depth : Nat) (slot : Slot) (pattern : Pattern) (owners : List Lifetime)
    (start : SlotPositionsWithin F.positionWidth slot)
    (p : Place) (present : p ∈ F.expandWithin s overlay select depth slot pattern owners) :
    SlotPositionsWithin F.positionWidth p.slot := by
  induction depth generalizing slot pattern owners with
  | zero => simp [Form.expandWithin] at present
  | succ depth ih =>
    unfold Form.expandWithin at present
    split at present
    · cases present
    · split at present
      · cases present
      · rename_i owner chosen
        rcases List.mem_cons.mp present with first | desc
        · subst p
          rw [(F.selected_at _ _ _ _ _ chosen).1]
          exact start
        · have root : owner.slot = slot := (F.selected_at _ _ _ _ _ chosen).1
          obtain ⟨⟨child, edge⟩, listed, sub⟩ := List.mem_flatMap.mp desc
          have inherited : SlotPositionsWithin F.positionWidth owner.slot := root ▸ start
          exact ih child (pattern ++ [edge]) owner.lineage
            (F.childPositionsWithin s overlay owner inherited (child, edge) listed) sub

theorem Form.project_positions (F : Form) (s : State) (overlay : SourceOverlay)
    (p : Place) (present : p ∈ F.project s overlay) : SlotPositionsWithin F.positionWidth p.slot :=
  F.expanded_positions s overlay (F.select s) _ .root _ _ trivial p present

end AutomatonModel.Engine
