import AutomatonModel.Engine.RuleWrites
import AutomatonModel.Engine.MaterializationProofs
import AutomatonModel.Engine.ScopedProofs

namespace AutomatonModel.Engine
open Shape (Slot)

private theorem wholeJournal_target (claims : List (Slot × Content)) (target : Slot) (value : Data)
    (cause wave : Nat) : ∃ entry ∈ wholeJournal claims target value cause wave, entry.slot = target :=
  ⟨_, List.mem_cons_self, rfl⟩

private theorem wholeJournal_covers (claims : List (Slot × Content)) (target : Slot) (value : Data)
    (cause wave : Nat) (e : Slot × Content) (mem : e ∈ claims) :
    ∃ entry ∈ wholeJournal claims target value cause wave, entry.slot = e.1 := by
  by_cases same : e.1 = target
  · rw [same]
    exact wholeJournal_target claims target value cause wave
  · refine ⟨⟨e.1, e.2.emptyPayload.reading, cause, wave⟩, List.mem_cons_of_mem _ ?_, rfl⟩
    apply List.mem_map.mpr
    exact ⟨e, List.mem_filter.mpr ⟨mem, by simp [same]⟩, by cases e; rfl⟩

private theorem Work.finishWhole_valid (before after : Work) (places : List Place) (original target : Slot)
    (plan : WholePlan) (claims : List (Slot × Content)) (cause : Nat) (value : Data) (owner : WriteOwner)
    (valid : after.state.Valid) (clock : after.state.clock = before.state.clock)
    (flow : ClaimFlow before.state after.state) (baseline : after.baseline = before.baseline)
    (bounded : before.SourcesBounded → after.SourcesBounded)
    (continued : ∃ priorEntries : List (Slot × Option Cell), after.pauseCells = priorEntries ++ before.pauseCells)
    (quiet : ∀ slot, (∀ e ∈ before.log ++ wholeJournal claims target value cause before.wave,
      e.touches slot = false) → before.unchangedAt after slot)
    (lifetimes : after.state.lifetimes ⊆ before.state.lifetimes) :
    before.Advances (before.finishWholeWrite after places original target plan claims cause value owner) := by
  unfold Work.finishWholeWrite
  dsimp only
  refine ⟨valid, clock, flow, baseline, ?_, ?_, ?_, lifetimes⟩
  · intro old
    have kept := bounded old
    refine ⟨kept.1, ?_⟩
    intro entry listed cell found
    rcases List.mem_append.mp listed with added | oldEntry
    · unfold Work.wholePauseCells at added
      obtain ⟨p, _, equal⟩ := List.mem_map.mp added
      subst entry
      dsimp only at found
      cases selected : after.state.selectedCell after.overlay p.slot p.lineage with
      | none => simp [selected] at found
      | some source =>
        simp only [selected, Option.map_some, Option.some.injEq] at found
        subst cell
        exact after.selectedCell_bounds valid kept p.slot p.lineage source selected
    · exact kept.2 entry oldEntry cell found
  · obtain ⟨more, kept⟩ := continued
    let retained := before.wholePauseCells after places (wholeJournal claims target value cause before.wave)
    refine ⟨retained ++ more, ?_⟩
    change retained ++ after.pauseCells = (retained ++ more) ++ before.pauseCells
    rw [List.append_assoc, ← kept]
  · refine ⟨wholeJournal claims target value cause before.wave, rfl, ?_⟩
    intro slot avoids listed
    have unchanged := quiet slot avoids listed
    refine ⟨unchanged.1, unchanged.2.1, ?_⟩
    rw [List.lookup_append, unchanged.2.2]
    have empty : (wholeJournal claims target value cause before.wave).any (·.touches slot) = false := by
      apply Bool.eq_false_iff.mpr
      intro present
      obtain ⟨e, offered, yes⟩ := List.any_eq_true.mp present
      have no := avoids e (List.mem_append_right _ offered)
      rw [yes] at no
      contradiction
    let retained := before.wholePauseCells after places (wholeJournal claims target value cause before.wave)
    have absent : ∀ result : Option Cell, (slot, result) ∉ retained := by
      intro result present
      unfold retained Work.wholePauseCells at present
      obtain ⟨p, inFilter, found⟩ := List.mem_map.mp present
      have same := congrArg Prod.fst found
      have touched := (Bool.and_eq_true_iff.mp
        (Bool.and_eq_true_iff.mp (List.mem_filter.mp inFilter).2).1).2
      change p.slot = slot at same
      rw [same, empty] at touched
      contradiction
    have lookupNone : List.lookup slot retained = none := by
      cases found : List.lookup slot retained with
      | none => rfl
      | some stored =>
        exfalso
        obtain ⟨_, _, equal, _⟩ := List.lookup_eq_some_iff.mp found
        exact absent stored (by rw [equal]; simp)
    change (retained.lookup slot).or (before.pauseCells.lookup slot) = _
    rw [lookupNone]
    rfl

private def unscopedClaims (w : Work) (places : List Place) (filled : State) (target : Slot) (plan : WholePlan) :
    List (Slot × Content) :=
  filled.objectClaims target ++ w.wholeClaims places target plan ++ (w.wholeOmissions places target plan).map fun p => (p.slot, Content.scalar none)

private theorem objectClaims_is_object (s : State) (target : Slot) (e : Slot × Content)
    (mem : e ∈ s.objectClaims target) : e.2 = .object := by
  obtain ⟨_, _, rfl⟩ := List.mem_map.mp mem
  rfl

private theorem wholeUnscoped_entries (w : Work) (filled : State) (target : Slot) (tree : Tree) (places : List Place)
    (bounded : filled.Bounded) :
    let plan := WholePlan.make filled.members places target filled.nextItem tree
    let claims := unscopedClaims w places filled target plan
    filled.nextItem ≤ plan.nextItem ∧ (∀ e ∈ claims, e.2.Valid plan.nextItem) ∧
      EntriesRespect filled.members filled.nextItem claims := by
  dsimp [WholePlan.make, unscopedClaims, Work.wholeClaims]
  have member := filled.members_bounded bounded
  have allocation := tree.claimsWithin_allocated filled.members target filled.nextItem member
  refine ⟨allocation.1, ?_, ?_⟩
  · intro e present
    rcases List.mem_append.mp present with first | omitted
    · rcases List.mem_append.mp first with ancestor | within
      · rw [objectClaims_is_object _ _ _ ancestor]
        trivial
      · exact allocation.2 e (List.mem_filter.mp within).1
    · obtain ⟨_, _, rfl⟩ := List.mem_map.mp omitted
      trivial
  · intro key ids present n inOrder
    rcases List.mem_append.mp present with first | omitted
    · rcases List.mem_append.mp first with ancestor | within
      · cases objectClaims_is_object _ _ _ ancestor
      · exact tree.claimsWithin_respect filled.members target filled.nextItem member key ids (List.mem_filter.mp within).1 n inOrder
    · obtain ⟨_, _, impossible⟩ := List.mem_map.mp omitted
      cases impossible

private theorem claimTree_unscoped_valid (w : Work) (places : List Place) (slot target : Slot)
    (tree : Tree) (data : Data) (cause : Nat) (owner : WriteOwner) (filled : State)
    (valid : w.state.Valid) (date : cause ≤ w.state.clock)
    (found : w.state.materialize cause w.wave slot = some (filled, target)) :
    let plan := WholePlan.make filled.members places target filled.nextItem tree
    let claims := unscopedClaims w places filled target plan
    let reserved := { filled with nextItem := plan.nextItem }
    let cut := (reserved.install claims cause w.wave).endUnlisted
    let raw := w.wholeRawSources places target tree cut ++ cut.rawSources
    let installed := { cut with rawSources := raw }
    let stored := if places.any (fun p => p.slot == slot || p.ownsDataBelow slot) then installed.refreshWholeAnswer target w.overlay.packs else installed
    w.Advances (w.finishWholeWrite { w with state := stored } places slot target plan claims cause data owner) := by
  dsimp only
  let plan := WholePlan.make filled.members places target filled.nextItem tree
  let claims := unscopedClaims w places filled target plan
  let ticket := { filled with nextItem := plan.nextItem }
  let raw := ticket.install claims cause w.wave
  let cut := raw.endUnlisted
  let records := w.wholeRawSources places target tree cut ++ cut.rawSources
  let installed := { cut with rawSources := records }
  have fillBounds := w.state.materialize_bounds filled slot target cause w.wave valid.bounded date found
  have described := wholeUnscoped_entries w filled target tree places fillBounds.1
  have installedClock : installed.clock = w.state.clock :=
    (ticket.install_clock claims cause w.wave).trans fillBounds.2.1
  have reservedBounds := fillBounds.1.raise plan.nextItem filled.clock described.1 (Nat.le_refl _)
  have afterBounds := (ticket.install_bounds claims cause w.wave reservedBounds
    (fillBounds.2.1 ▸ date) described.2.1).1
  have validAfter : installed.Valid := raw.endUnlisted_valid afterBounds
  have allocation : filled.nextItem ≤ installed.nextItem := by
    change filled.nextItem ≤ raw.nextItem
    rw [State.install_nextItem]
    exact described.1
  have flow : ClaimFlow filled installed := by
    refine ⟨allocation, ?_, ?_⟩
    · intro array n older missing
      have absent := ticket.install_noReuse claims cause w.wave filled.nextItem described.2.2 array n older missing
      exact raw.endUnlisted_claimFlow.noReuse array n (Nat.lt_of_lt_of_le older allocation) absent
    · intro key old stored
      have holds := ticket.install_keeps_claims claims cause w.wave key old stored
      obtain ⟨current, present, newer⟩ := holds
      rcases raw.endUnlisted_claimFlow.claims key current present with ⟨now, kept, later⟩ | gone
      · exact Or.inl ⟨now, kept, newer.trans later⟩
      · exact Or.inr gone
  have nextFlow := ClaimFlow.trans valid ((w.state.materialize_flow filled slot target cause w.wave valid.bounded date found).1) flow
  have quietBefore : ∀ key, (∀ e ∈ w.log ++ wholeJournal claims target data cause w.wave, e.touches key = false) →
      w.unchangedAt { w with state := installed } key := by
    intro key avoids listed
    obtain ⟨entry, mem, location⟩ := wholeJournal_target claims target data cause w.wave
    have outside : target.isWithin key = false := by
      have separate := avoids entry (List.mem_append_right _ mem)
      simpa only [Claimed.touches, location, Bool.or_eq_false_iff] using (Bool.or_eq_false_iff.mp separate).2
    have fillQuiet := w.state.materialize_quiet filled slot target key cause w.wave valid.bounded date found outside listed
    have noWrites : ∀ e ∈ claims, key.isWithin e.1 = false := by
      intro e present
      obtain ⟨logged, mem, eq⟩ := wholeJournal_covers claims target data cause w.wave e present
      have separate := avoids logged (List.mem_append_right _ mem)
      have parts := Bool.or_eq_false_iff.mp separate
      simpa only [eq] using parts.1
    have unchanged := ticket.install_quiet claims key cause w.wave noWrites fillQuiet.1
    refine ⟨raw.endUnlisted_membership key unchanged.1, ?_, rfl⟩
    change raw.endUnlisted.cell key = w.state.cell key
    rw [State.cell_endUnlisted, ite_eq_left unchanged.1]
    exact unchanged.2.trans fillQuiet.2
  have pauses : installed.lifetimes ⊆ w.state.lifetimes := by
    intro life member
    have kept := (List.mem_filter.mp member).1
    rw [State.install_keeps_lifetimes, State.materialize_lifetimes _ _ _ _ _ _ found] at kept
    exact kept
  have scopes : w.SourcesBounded → ({ w with state := installed } : Work).SourcesBounded := by
    intro bounded
    refine ⟨?_, ?_⟩
    · intro entry mem
      exact ⟨installedClock.symm ▸ (bounded.1 entry mem).1, (bounded.1 entry mem).2.raise nextFlow.allocation⟩
    · intro entry mem cell chosen
      have facts := bounded.2 entry mem cell chosen
      exact ⟨installedClock.symm ▸ facts.1, facts.2.raise nextFlow.allocation⟩
  change w.Advances (w.finishWholeWrite { w with state := (if places.any (fun p => p.slot == slot || p.ownsDataBelow slot) then
      installed.refreshWholeAnswer target w.overlay.packs else installed) } places slot target plan claims cause data owner)
  split
  · let refreshed := installed.refreshWholeAnswer target w.overlay.packs
    have frame : { refreshed with rawSources := installed.rawSources } = installed :=
      installed.refreshContainerPayloads_frame target (installed.rawOwn target ((installed.cell target).map Cell.forReading)) w.overlay.packs
    have updatedCells : refreshed.cells = installed.cells := by
      have same := congrArg State.cells frame
      exact same
    have updatedClock : refreshed.clock = installed.clock := by
      have same := congrArg State.clock frame
      exact same
    have updatedNext : refreshed.nextItem = installed.nextItem := by
      have same := congrArg State.nextItem frame
      exact same
    have updatedLifetimes : refreshed.lifetimes = installed.lifetimes := by
      have same := congrArg State.lifetimes frame
      exact same
    have updatedMembers : refreshed.members = installed.members := by
      apply funext
      intro key
      apply State.members_eq_of_content
      simp only [State.cell, updatedCells]
    have afterValid : refreshed.Valid := installed.refreshContainerPayloads_valid target (installed.rawOwn target ((installed.cell target).map Cell.forReading)) validAfter w.overlay.packs
    have afterFlow : ClaimFlow w.state refreshed := by
      refine ⟨updatedNext.symm ▸ nextFlow.allocation, ?_, ?_⟩
      · intro array n bound missing
        rw [updatedMembers]
        exact nextFlow.noReuse array n bound missing
      · intro key old existing
        have candidate := nextFlow.claims key old existing
        simpa only [State.cell, updatedCells, State.hasMembership, updatedMembers] using candidate
    have afterScopes : w.SourcesBounded → ({ w with state := refreshed } : Work).SourcesBounded := by
      intro known
      have validSources := scopes known
      unfold Work.SourcesBounded at validSources ⊢
      dsimp only at validSources ⊢
      rw [updatedClock, updatedNext]
      exact validSources
    apply w.finishWhole_valid { w with state := refreshed } places slot target plan claims cause data owner afterValid
      (updatedClock.trans installedClock) afterFlow rfl afterScopes ⟨[], rfl⟩
    · intro key avoids membership
      have known := quietBefore key avoids membership
      simpa only [Work.unchangedAt, State.hasMembership, State.cell, updatedMembers, updatedCells] using known
    · change refreshed.lifetimes ⊆ _
      rw [updatedLifetimes]
      exact pauses
  · exact w.finishWhole_valid _ places slot target plan claims cause data owner validAfter installedClock
      nextFlow rfl scopes ⟨[], rfl⟩ quietBefore pauses

private theorem stageClaims_bounds (scope : List Lifetime) (claims : List (Slot × Content)) (cause : Nat)
    (w : Work) (valid : w.state.Valid) (date : cause ≤ w.state.clock)
    (allocated : ∀ e ∈ claims, e.2.Valid w.state.nextItem) :
    let staged := claims.foldl (fun current (key, content) => current.stageSource scope key content cause) w
    staged.state = w.state ∧ staged.pauseCells = w.pauseCells ∧
      (w.SourcesBounded → staged.SourcesBounded) := by
  induction claims generalizing w with
  | nil => exact ⟨rfl, rfl, id⟩
  | cons entry tail ih =>
    let first := w.stageSource scope entry.1 entry.2 cause
    have firstBounds := w.stageSource_valid scope entry.1 entry.2 cause valid date (allocated _ List.mem_cons_self)
    obtain ⟨state, paused, sources⟩ := ih first valid date
      (fun e mem => allocated e (List.mem_cons_of_mem _ mem))
    exact ⟨state, paused, sources ∘ firstBounds.sources⟩

private theorem claimTree_scoped_valid (w : Work) (places : List Place) (slot : Slot)
    (tree : Tree) (data : Data) (cause : Nat) (owner : WriteOwner)
    (valid : w.state.Valid) (date : cause ≤ w.state.clock) :
    let lineage := Work.writeLineage places slot
    let scope := w.state.replacementScope lineage
    let started := w.startContainers (lineage.filter (·.slot != slot)) cause
    let (filled, target) := started.fillInScope places slot cause
    let orders := fun key => filled.state.selectedMembers filled.overlay key (Work.lineageFor places key)
    let plan := WholePlan.make orders places target filled.state.nextItem tree
    let claims := w.wholeClaims places target plan ++ (w.wholeOmissions places target plan).map fun p => (p.slot, Content.scalar none)
    let reserved := { filled with state := { filled.state with nextItem := plan.nextItem } }
    let stored := claims.foldl (fun current (key, content) => current.stageSource scope key content cause) reserved
    let cells := (stored.overlay.sources.filter (·.scope == scope)).map (fun source => (source.slot, source.cell))
    let rawView := { stored.state with cells }
    let rawSources := w.wholeRawSources places target tree rawView ++ stored.state.rawSources
    w.Advances (w.finishWholeWrite { stored with state := { stored.state with rawSources } }
      places slot target plan claims cause data owner) := by
  dsimp only
  let lineage := Work.writeLineage places slot
  let scope := w.state.replacementScope lineage
  let started := w.startContainers (lineage.filter (·.slot != slot)) cause
  let pair := started.fillInScope places slot cause
  let filled := pair.1
  let target := pair.2
  let orders := fun key => filled.state.selectedMembers filled.overlay key (Work.lineageFor places key)
  let plan := WholePlan.make orders places target filled.state.nextItem tree
  let claims := w.wholeClaims places target plan ++ (w.wholeOmissions places target plan).map fun p => (p.slot, Content.scalar none)
  let reserved := { filled with state := { filled.state with nextItem := plan.nextItem } }
  let stored := claims.foldl (fun current (key, content) => current.stageSource scope key content cause) reserved
  let cells := (stored.overlay.sources.filter (·.scope == scope)).map (fun source => (source.slot, source.cell))
  let rawView := { stored.state with cells }
  let rawSources := w.wholeRawSources places target tree rawView ++ stored.state.rawSources
  let after := { stored with state := { stored.state with rawSources } }
  have first := w.startContainers_valid (lineage.filter (·.slot != slot)) cause valid date
  have second := started.fillInScope_valid places slot cause first.valid (first.clock ▸ date)
  have before := Work.Advances.trans valid first second
  have increases := tree.allocation_monotone orders target filled.state.nextItem
  have reserves := filled.reserve_valid before.valid plan.nextItem increases
  have advance := Work.Advances.trans valid before reserves
  have staged (limits : w.SourcesBounded) :=
    stageClaims_bounds scope claims cause reserved advance.valid (advance.clock ▸ date) (by
      intro e present
      rcases List.mem_append.mp present with named | omitted
      · exact (tree.claimsWithin_allocated orders target filled.state.nextItem
          (fun key => filled.selectedMembers_valid before.valid (before.sources limits) key _)).2 e (List.mem_filter.mp named).1
      · obtain ⟨_, _, rfl⟩ := List.mem_map.mp omitted
        trivial)
  have hold (current : Work) (entries : List (Slot × Content)) :
      let updated := entries.foldl (fun state (key, content) => state.stageSource scope key content cause) current
      updated.state = current.state ∧ updated.pauseCells = current.pauseCells ∧ updated.baseline = current.baseline := by
    induction entries generalizing current with
    | nil => exact ⟨rfl, rfl, rfl⟩
    | cons entry rest ih => exact ih (current.stageSource scope entry.1 entry.2 cause)
  obtain ⟨storedState, storedPause, storedBaseline⟩ := hold reserved claims
  have frame : { after.state with rawSources := reserved.state.rawSources } = reserved.state := by
    change { stored.state with rawSources := reserved.state.rawSources } = _
    rw [storedState]
  have sameCells : after.state.cells = reserved.state.cells := by
    have same := congrArg State.cells frame
    exact same
  have sameMembers : after.state.members = reserved.state.members := by
    apply funext
    intro key
    apply State.members_eq_of_content
    simp only [State.cell, sameCells]
  have lifetimes : after.state.lifetimes = reserved.state.lifetimes :=
    let same := congrArg State.lifetimes frame
    same
  have frozen : after.pauseCells = reserved.pauseCells := storedPause
  have sameLog : reserved.log = w.log := by
    have keeps (current : Work) (owners bases : List Lifetime) :
        (owners.foldl (Work.ensureContainer bases cause) current).log = current.log := by
      induction owners generalizing current with
      | nil => rfl
      | cons head rest ih =>
        rw [List.foldl_cons, ih]
        unfold Work.ensureContainer
        dsimp only
        split <;> first | rfl | (split <;> first | rfl | (split <;> rfl))
    have startedLog : started.log = w.log := by
      unfold started Work.startContainers
      exact keeps w _ _
    have filledLog : filled.log = started.log := by
      unfold filled pair Work.fillInScope
      split <;> first | rfl | (dsimp only; split <;> rfl)
    exact filledLog.trans startedLog
  have validAfter : after.state.Valid := by
    have h := congrArg State.Valid frame
    exact h.symm ▸ advance.valid
  have flow : ClaimFlow w.state after.state := by
    have h := congrArg (ClaimFlow w.state) frame
    exact h.symm ▸ advance.claims
  have clock : after.state.clock = w.state.clock :=
    (congrArg State.clock frame).trans advance.clock
  have baseline : after.baseline = w.baseline := storedBaseline.trans advance.baseline
  change w.Advances (w.finishWholeWrite after places slot target plan claims cause data owner)
  apply w.finishWhole_valid _ _ _ _ _ _ _ _ _ validAfter clock flow baseline
  · intro limits
    exact (staged limits).2.2 (advance.sources limits)
  · obtain ⟨priorEntries, prior⟩ := advance.continuedPause
    exact ⟨priorEntries, frozen.trans prior⟩
  · intro key avoids present
    obtain ⟨_, _, quiet⟩ := advance.history
    have previous := quiet key (fun e mem => avoids e (List.mem_append_left _ (sameLog ▸ mem))) present
    refine ⟨?_, ?_, ?_⟩
    · simpa only [State.hasMembership, sameMembers] using previous.1
    · simp only [State.cell, sameCells]
      exact previous.2.1
    · rw [frozen]
      exact previous.2.2
  · rw [lifetimes]
    exact advance.lifetimes

theorem Work.writeWholeAnswer_valid (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (cause : Nat) (valid : w.state.Valid) (date : cause ≤ w.state.clock) (owner : WriteOwner) :
    w.Advances (w.writeWholeAnswer places slot value cause owner) := by
  unfold Work.writeWholeAnswer
  dsimp only
  split
  · exact Work.Advances.refl w valid
  · split
    · split
      · exact Work.Advances.refl w valid
      · rename_i filled target found
        exact claimTree_unscoped_valid w places slot target value.toTree value cause owner filled valid date found
    · exact claimTree_scoped_valid w places slot value.toTree value cause owner valid date

end AutomatonModel.Engine
