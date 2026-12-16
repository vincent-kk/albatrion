import AutomatonModel.Engine.PauseProofs

namespace AutomatonModel.Engine
open Shape (Slot)

private theorem SettlementEnd.noRuleTouched {F : Form} (last : SettlementEnd F work)
    (s : State) (i : Input) (slot : Slot)
    (done : settle F (s.inputWork F i) = .ok work)
    (advances : (s.inputWork F i).Advances last.endpoint)
    (finished : (step F s i).isFinished = true)
    (noWrites : ∀ claim ∈ (step F s i).log, claim.touches slot = false) :
    (s.inputWork F i).unchangedAt last.endpoint slot := by
  have tried : ¬s.refuses i = true := by
    intro h
    simp [step, h, Result.isFinished] at finished
  have endpointLog : (step F s i).log = last.endpoint.log := by
    simp only [step, tried, Bool.false_eq_true, ite_false, done, last.committed]
  obtain ⟨_, _, quiet⟩ := advances.history
  exact quiet slot (fun claim mem => noWrites claim (by rwa [endpointLog]))

private theorem quiet_pause_cell (F : Form) (s : State) (i : Input) (slot : Slot)
    (settled : s.Settled F) (ordinary : i.startScope = none) (visible : s.live.find? (·.slot == slot) ≠ none)
    (hidden : (step F s i).state.live.find? (·.slot == slot) = none)
    (listed : (step F s i).state.hasMembership slot = true)
    (sameTypes : s.typesRetained (step F s i).state slot)
    (finished : (step F s i).isFinished = true)
    (ready : (s.inputWork F i).state.hasMembership slot = true)
    (noWrites : ∀ claim ∈ (step F s i).log, claim.touches slot = false) :
    (step F s i).state.cell slot = ((s.place F i).cell slot).map (adoptCell s.live slot) := by
  have ended : (step F s i).outcome = .finished := beq_iff_eq.mp finished
  have beforeListed : s.hasMembership slot = true := by
    cases found : s.live.find? (·.slot == slot) with
    | none => exact (visible found).elim
    | some p =>
      have address := beq_iff_eq.mp (List.find?_some (p := fun place : Place => place.slot == slot) found)
      rw [← address]
      exact settled.listed p (List.mem_of_find?_eq_some found)
  obtain ⟨work, last, done, published, baseline, advances, paused⟩ :=
    finished_pause F s i slot settled.valid settled ordinary beforeListed hidden listed sameTypes ended
  have quiet := last.noRuleTouched s i slot done advances finished noWrites ready
  have snapshot := congrArg PlaceMemory.cell (last.endpoint.publish_paused_snapshot _ slot paused)
  change (last.endpoint.publish (last.solved.project F)).cell slot = last.endpoint.pausedCell slot at snapshot
  rw [published, snapshot]
  change last.endpoint.pausedCell slot = _
  have shows : last.endpoint.baseline.live.any (·.slot == slot) = true := by
    rw [baseline]
    cases found : s.live.find? (·.slot == slot) with
    | none => exact (visible found).elim
    | some place =>
      exact List.any_eq_true.mpr ⟨place, List.mem_of_find?_eq_some found,
        List.find?_some (p := fun p : Place => p.slot == slot) found⟩
  rw [Work.pausedCell, ite_eq_left shows, quiet.2.2, s.inputPause_lookup F i slot ordinary visible]
  rfl

private theorem quiet_live_cell (F : Form) (s : State) (i : Input) (slot : Slot)
    (settled : s.Settled F) (ordinary : i.startScope = none)
    (old middle : Place) (oldLive : old ∈ s.live) (newLive : middle ∈ (step F s i).state.live)
    (here : middle.slot = slot) (sameLifetime : middle.lineage = old.lineage)
    (finished : (step F s i).isFinished = true) (ready : (s.inputWork F i).state.hasMembership slot = true)
    (noWrites : ∀ claim ∈ (step F s i).log, claim.touches slot = false)
    (sameSource : (s.inputWork F i).state.cell slot = (s.place F i).cell slot) :
    (step F s i).state.cell slot = ((s.place F i).cell slot).map (fun c => { c with kind := some middle.kind }) := by
  have tried : ¬s.refuses i = true := by
    intro h
    simp [step, h, Result.isFinished] at finished
  cases done : settle F (s.inputWork F i) with
  | error => simp [step, tried, done, Result.isFinished] at finished
  | ok work =>
    have placed : (s.inputWork F i).state.Valid := s.workPlacement_valid F i settled.valid
    obtain ⟨last, advances⟩ := settle_last_layer F _ work placed done
    have published : (step F s i).state = last.endpoint.publish (last.endpoint.project F) := by
      simp only [step, tried, Bool.false_eq_true, ite_false, done, last.committed, last.endpoint_layout]
    have unique := F.project_unique last.endpoint advances.valid (advances.sources (s.inputWork_sources F i settled.valid))
    have present : middle ∈ last.endpoint.project F := by
      rwa [published, last.endpoint.publication_live F unique] at newLive
    have compatible : last.endpoint.state.replacementScope middle.lineage = [] := by
      rw [sameLifetime]
      apply List.filter_eq_nil_iff.mpr
      intro life owners
      intro replaces
      obtain ⟨prior, listed, matched⟩ := List.any_eq_true.mp replaces
      have source := s.workPlacement_keeps_lifetimes F i (i.noLoad_of_noStart ordinary) (advances.lifetimes listed)
      have unexpected : s.replaces life = true := List.any_eq_true.mpr ⟨prior, source, matched⟩
      have retired : life ∈ s.replacementScope old.lineage := List.mem_filter.mpr ⟨owners, unexpected⟩
      simp [settled.compatible old oldLive] at retired
    have quiet := last.noRuleTouched s i slot done advances finished noWrites ready
    have confirmed := last.endpoint.raw_cells_for_place F unique middle present
    have belongs := (last.endpoint.publication_shape F unique).2 middle present
    rw [published]
    unfold Work.publish
    rw [← here, State.cell_endUnlisted, ite_eq_left belongs, confirmed]
    have adopted : adoptCell (last.endpoint.project F) middle.slot =
        (fun c : Cell => { c with kind := some middle.kind }) := by
      funext c
      simp [adoptCell, findPlace_of_mem unique present]
    simp only [State.selectedCell, compatible, List.isEmpty_nil, ite_true, adopted]
    rw [here, quiet.2.1, sameSource]

/-- Combining a write and a hide preserves the claim when both placements say the same thing. -/
theorem split_is_same (F : Form) (s : State) (combined write hide : Input) (slot : Slot)
    (settled : s.Settled F) (ordinary : combined.startScope = none ∧ write.startScope = none ∧ hide.startScope = none)
    (old middle : Place) (oldLive : old ∈ s.live)
    (atSlot : old.slot = slot)
    (middleLive : middle ∈ (step F s write).state.live) (sameLifetime : middle.lineage = old.lineage)
    (hiddenTogether : (step F s combined).state.live.find? (·.slot == slot) = none)
    (hiddenApart : (step F (step F s write).state hide).state.live.find? (·.slot == slot) = none)
    (listedTogether : (step F s combined).state.hasMembership slot = true)
    (listedApart : (step F (step F s write).state hide).state.hasMembership slot = true)
    (survivesTogether : s.typesRetained (step F s combined).state slot)
    (survivesApart : (step F s write).state.typesRetained (step F (step F s write).state hide).state slot)
    (finishedTogether : (step F s combined).isFinished = true)
    (finishedWrite : (step F s write).isFinished = true)
    (finishedHide : (step F (step F s write).state hide).isFinished = true)
    (readyTogether : (s.inputWork F combined).state.hasMembership slot = true)
    (readyWrite : (s.inputWork F write).state.hasMembership slot = true)
    (readyHide : ((step F s write).state.inputWork F hide).state.hasMembership slot = true)
    (samePreparedSource : (s.inputWork F write).state.cell slot = (s.place F write).cell slot)
    (sameContent : ((s.place F combined).cell slot).map Cell.content = ((s.place F write).cell slot).map Cell.content)
    (hideOnly : ((step F s write).state.place F hide).cell slot = (step F s write).state.cell slot)
    (quietTogether : ∀ c ∈ (step F s combined).log, c.touches slot = false)
    (quietWrite : ∀ c ∈ (step F s write).log, c.touches slot = false)
    (quietHide : ∀ c ∈ (step F (step F s write).state hide).log, c.touches slot = false) :
    ((step F s combined).state.cell slot).map (fun c => (c.content, c.kind)) =
      ((step F (step F s write).state hide).state.cell slot).map (fun c => (c.content, c.kind)) := by
  let next := (step F s write).state
  have nextSettled := step_settled F s write settled.valid (fun _ => settled)
    (finished_opens F s write (beq_iff_eq.mp finishedWrite))
  have sameHolder := (List.cons.inj sameLifetime).1
  have address : middle.slot = slot := (congrArg Lifetime.slot sameHolder).trans atSlot
  have sameKind : middle.kind = old.kind := congrArg Lifetime.kind sameHolder
  have first := quiet_live_cell F s write slot settled ordinary.2.1 old middle oldLive middleLive
    address sameLifetime finishedWrite readyWrite quietWrite samePreparedSource
  have active (state : State) (place : Place) (member : place ∈ state.live) (loc : place.slot = slot) :
      state.live.find? (·.slot == slot) ≠ none := by
    intro missing
    exact List.find?_eq_none.mp missing place member (beq_iff_eq.mpr loc)
  have one := quiet_pause_cell F s combined slot settled ordinary.1 (active s old oldLive atSlot)
    hiddenTogether listedTogether survivesTogether finishedTogether readyTogether quietTogether
  have secondPlaced := hideOnly.trans first
  have two := quiet_pause_cell F next hide slot nextSettled ordinary.2.2
    (active next middle middleLive address) hiddenApart listedApart survivesApart finishedHide readyHide quietHide
  have uniqueOld : (s.live.map Place.slot).Nodup := by
    rw [← settled.layout]
    exact F.project_unique (s.startWork false) settled.valid (by simp [State.startWork, Work.SourcesBounded])
  have uniqueMiddle : (next.live.map Place.slot).Nodup := by
    rw [← nextSettled.layout]
    exact F.project_unique (next.startWork false) nextSettled.valid (by simp [State.startWork, Work.SourcesBounded])
  have beforeFound := findPlace_of_mem uniqueOld oldLive
  have middleFound := findPlace_of_mem uniqueMiddle middleLive
  rw [atSlot] at beforeFound
  rw [address] at middleFound
  rw [one, two, secondPlaced]
  simp only [Option.map_map, Function.comp_def, adoptCell, beforeFound, middleFound,
    Option.map_some, Option.getD_some, sameKind]
  simpa only [Option.map_map, Function.comp_def] using
    congrArg (Option.map fun content => (content, some old.kind)) sameContent

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.split_is_same' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.split_is_same
