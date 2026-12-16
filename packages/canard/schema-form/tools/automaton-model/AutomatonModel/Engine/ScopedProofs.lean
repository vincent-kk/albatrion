import AutomatonModel.Engine.ClaimFlow

namespace AutomatonModel.Engine
open Shape (Slot)

theorem Work.selectedCell_bounds (w : Work) (valid : w.state.Valid) (scopes : w.SourcesBounded)
    (slot : Slot) (owners : List Lifetime) (cell : Cell)
    (found : w.state.selectedCell w.overlay slot owners = some cell) :
    cell.cause ≤ w.state.clock ∧ cell.content.Valid w.state.nextItem := by
  unfold State.selectedCell at found
  dsimp only at found
  split at found
  · exact valid.bounded.cells _ (lookup_member found)
  · generalize source : w.overlay.sources.find? _ = result at found
    cases result with
    | some proposed =>
      simp only [Option.map_some, Option.orElse, Option.some.injEq] at found
      subst cell
      exact scopes.1 _ (List.mem_of_find?_eq_some source)
    | none =>
      simp only [Option.map_none, Option.orElse] at found
      split at found
      · exact valid.bounded.cells _ (lookup_member found)
      · simp at found

theorem Work.selectedMembers_valid (w : Work) (valid : w.state.Valid) (scopes : w.SourcesBounded)
    (slot : Slot) (owners : List Lifetime) :
    (Content.array (w.state.selectedMembers w.overlay slot owners)).Valid w.state.nextItem := by
  unfold State.selectedMembers
  cases found : w.state.selectedCell w.overlay slot owners with
  | none => simp [Content.Valid]
  | some cell =>
    have bounds := w.selectedCell_bounds valid scopes slot owners cell found
    cases value : cell.content <;> simp_all [Content.Valid]

theorem Work.stageSource_valid (w : Work) (scope : List Lifetime) (slot : Slot) (value : Content)
    (cause : Nat) (valid : w.state.Valid) (date : cause ≤ w.state.clock)
    (allocated : value.Valid w.state.nextItem) :
    w.Advances (w.stageSource scope slot value cause) := by
  refine ⟨valid, rfl, ClaimFlow.refl _, rfl, ?_, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
  intro known
  refine ⟨?_, known.2⟩
  intro source he
  simp only [Work.stageSource, List.mem_cons, List.mem_filter] at he
  rcases he with rfl | ⟨member, _⟩
  · exact ⟨date, allocated⟩
  · exact known.1 _ member

private theorem Work.ensureContainer_valid (w : Work) (lineage : List Lifetime) (cause : Nat)
    (owner : Lifetime) (valid : w.state.Valid) (date : cause ≤ w.state.clock) :
    w.Advances (Work.ensureContainer lineage cause w owner) := by
  unfold Work.ensureContainer
  dsimp only
  split
  · exact Work.Advances.refl w valid
  · split
    · split
      · exact Work.Advances.refl w valid
      · exact w.stageSource_valid _ _ .object cause valid date trivial
    · split
      · exact Work.Advances.refl w valid
      · exact w.stageSource_valid _ _ (.array []) cause valid date (by simp [Content.Valid])
    · exact Work.Advances.refl w valid

theorem Work.startContainers_valid (w : Work) (lineage : List Lifetime) (cause : Nat)
    (valid : w.state.Valid) (date : cause ≤ w.state.clock) :
    w.Advances (w.startContainers lineage cause) := by
  unfold Work.startContainers
  generalize lineage.reverse = parents
  induction parents generalizing w with
  | nil => exact Work.Advances.refl w valid
  | cons owner rest ih =>
    simp only [List.foldl_cons]
    have step := w.ensureContainer_valid lineage cause owner valid date
    exact Work.Advances.trans valid step (ih _ step.valid (step.clock ▸ date))

theorem Work.reserve_valid (w : Work) (valid : w.state.Valid) (nextItem : Nat)
    (increases : w.state.nextItem ≤ nextItem) :
    w.Advances { w with state := { w.state with nextItem } } := by
  have bounded := valid.bounded.raise nextItem w.state.clock increases (Nat.le_refl _)
  refine ⟨bounded.valid ?_, rfl, ClaimFlow.of_cells rfl increases, rfl, ?_, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
  · intro e he
    exact (Bool.and_eq_true_iff.mp (List.all_eq_true.mp valid.2 _ he)).2
  · intro bound
    refine ⟨fun source mem => ⟨(bound.1 source mem).1, (bound.1 source mem).2.raise increases⟩, ?_⟩
    intro entry listed cell found
    have fits := bound.2 entry listed cell found
    exact ⟨fits.1, fits.2.raise increases⟩

theorem Work.fillInScope_valid (w : Work) (places : List Place) (slot : Slot) (cause : Nat)
    (valid : w.state.Valid) (date : cause ≤ w.state.clock) :
    w.Advances (w.fillInScope places slot cause).1 := by
  cases slot with
  | vacant array index =>
    let owners := Work.lineageFor places array
    let members := w.state.selectedMembers w.overlay array owners
    simp only [Work.fillInScope]
    cases found : members[index]? with
    | some number =>
      exact Work.Advances.refl w valid
    | none =>
      let count := index + 1 - members.length
      let nextItem := w.state.nextItem + (List.range' w.state.nextItem count).length
      let reserved := { w with state := { w.state with nextItem } }
      have grows := w.reserve_valid valid nextItem (Nat.le_add_right _ _)
      refine ⟨grows.valid, rfl, grows.claims, rfl, ?_, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
      intro scopes
      have order := w.selectedMembers_valid valid scopes array owners
      have newOrder : (Content.array (members ++ List.range' w.state.nextItem count)).Valid nextItem := by
        unfold nextItem
        rw [List.length_range']
        exact appended_allocation order
      have stage := reserved.stageSource_valid (w.state.replacementScope owners)
        array (.array (members ++ List.range' w.state.nextItem count)) cause grows.valid date newOrder
      exact stage.sources (grows.sources scopes)
  | _ => exact Work.Advances.refl w valid

theorem Work.rememberFormula_valid (w : Work) (p : Place) (rule : Nat × Nat)
    (seen : List Reading) (valid : w.state.Valid) (single : Bool := false) :
    w.Advances (w.rememberFormula p rule seen single) := by
  unfold Work.rememberFormula
  dsimp only
  split <;> split <;> exact ⟨valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩

theorem Work.captureVisibleWrite_bounds (before after : Work) (places : List Place) (target : Slot)
    (valid : after.state.Valid) (bounds : after.SourcesBounded) :
    (before.captureVisibleWrite after places target).SourcesBounded := by
  refine ⟨bounds.1, ?_⟩
  intro entry listed cell found
  rcases List.mem_append.mp listed with added | old
  · obtain ⟨p, _, rfl⟩ := List.mem_map.mp added
    dsimp only at found
    cases h : after.state.selectedCell after.overlay p.slot p.lineage with
    | none => simp [h] at found
    | some source =>
      simp only [h, Option.map_some, Option.some.injEq] at found
      subst cell
      exact after.selectedCell_bounds valid bounds p.slot p.lineage source h
  · exact bounds.2 entry old cell found

end AutomatonModel.Engine
