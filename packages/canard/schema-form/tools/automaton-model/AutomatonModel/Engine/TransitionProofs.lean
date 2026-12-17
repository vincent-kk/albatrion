import AutomatonModel.Engine.RemovalProofs
import AutomatonModel.Engine.ClaimFlow

namespace AutomatonModel.Engine
open Shape (Slot)

private theorem withdrawBounds (s : State) (h : s.Bounded) (places : List Place) :
    let next := places.foldl (fun working p => working.withdraw p.slot) s
    next.Bounded ∧ next.clock = s.clock ∧ next.nextItem = s.nextItem := by
  induction places generalizing s with
  | nil => exact ⟨h, rfl, rfl⟩
  | cons p rest ih => exact ih _ (s.withdraw_bounded h p.slot)

theorem State.refreshContainerPayloads_valid (s : State) (slot : Slot) (value : Data) (valid : s.Valid)
    (prepacked : List PackedSource := []) :
    (s.refreshContainerPayloads slot value prepacked).Valid := by
  have frame := s.refreshContainerPayloads_frame slot value prepacked
  have kept := congrArg State.Valid frame
  exact kept.symm ▸ valid

theorem State.materialize_bounds (s filled : State) (slot target : Slot) (cause wave : Nat)
    (valid : s.Bounded) (date : cause ≤ s.clock)
    (found : s.materialize cause wave slot = some (filled, target)) :
    filled.Bounded ∧ filled.clock = s.clock ∧ s.nextItem ≤ filled.nextItem := by
  induction slot generalizing s filled target with
  | root =>
    cases found
    exact ⟨valid, rfl, Nat.le_refl _⟩
  | prop parent key ih | item parent key ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave parent with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.map_some, Option.some.injEq, Prod.mk.injEq] at found
      obtain ⟨rfl, rfl⟩ := found
      exact ih s intermediate owner valid date outer
  | vacant array index ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave array with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.bind_some] at found
      have head := ih s intermediate owner valid date outer
      have tail := intermediate.fill_bounds (.vacant owner index) cause wave head.1
        (head.2.1 ▸ date) filled target found
      exact ⟨tail.1, tail.2.1.trans head.2.1, Nat.le_trans head.2.2 tail.2.2⟩

private theorem State.placeWholeAt_valid (s : State) (F : Form) (target : Slot) (tree : Tree)
    (wave : Nat) (withdrawMissing : Bool) (valid : s.Valid) :
    (s.placeWholeAt F target tree wave withdrawMissing).state.Valid := by
  unfold State.placeWholeAt WholePlan.make
  cases fill : s.materialize s.clock wave target with
  | none => exact valid
  | some pair =>
    obtain ⟨filled, slot⟩ := pair
    have filledBounds := s.materialize_bounds filled target slot s.clock wave valid.bounded (Nat.le_refl _) fill
    have order : ∀ array, (Content.array (s.members array)).Valid filled.nextItem :=
      fun array => (s.members_bounded valid.bounded array).raise filledBounds.2.2
    have treeBounds := tree.claimsWithin_allocated s.members slot filled.nextItem order
    cases stored : tree.claimsWithin s.members slot filled.nextItem with
    | mk claims next =>
      rw [stored] at treeBounds
      let unnamed := if withdrawMissing then filled.live.filter fun p =>
        p.slot != slot && p.slot.isWithin slot && !claims.any (·.1 == p.slot) else []
      let withdrawn := unnamed.foldl (fun working p => working.withdraw p.slot) filled
      let paused := s.underPausedItem F slot
      let offered := (filled.objectClaims slot ++ claims).filter (!paused ·.1)
      let installed := (({ withdrawn with nextItem := next } : State).install offered s.clock wave).endUnlisted
      let written : State := { installed with
        rawSources := (tree.rawRecords installed slot).filter (!paused ·.slot) ++ installed.rawSources }
      have kept := withdrawBounds filled filledBounds.1 unnamed
      have good : written.Valid := by
        apply State.endUnlisted_valid
        apply (State.install_bounds _ _ _ _ ?_ ?_ ?_).1
        · apply kept.1.raise
          · rw [kept.2.2]
            exact treeBounds.1
          · exact Nat.le_refl _
        · rw [kept.2.1, filledBounds.2.1]
          exact Nat.le_refl _
        · intro claim included
          rcases List.mem_append.mp (List.mem_filter.mp included).1 with parent | supplied
          · obtain ⟨owner, _, rfl⟩ := List.mem_map.mp parent
            trivial
          · exact treeBounds.2 _ supplied
      simp only [stored]
      split
      · exact written.refreshContainerPayloads_valid slot tree.data good
      · exact good

theorem State.placeWhole_valid (s : State) (F : Form) (target : Slot) (tree : Tree)
    (wave : Nat) (withdrawMissing : Bool) (valid : s.Valid) :
    (s.placeWhole F target tree wave withdrawMissing).state.Valid :=
  s.placeWholeAt_valid F _ _ wave withdrawMissing valid

private theorem State.recordArrayPayload_valid (s before : State) (array : Slot) (valid : s.Valid) :
    (s.recordArrayPayload before array).Valid :=
  (congrArg State.Valid (s.recordArrayPayload_frame before array)).symm ▸ valid

theorem State.installInitial_valid (s : State) (target : Slot) (tree : Tree)
    (orders : Slot → List Nat) (cause wave : Nat) (allow : Slot × Content → Bool)
    (record : Slot → Bool) (bounded : s.Bounded) (date : cause ≤ s.clock)
    (known : ∀ array, (Content.array (orders array)).Valid s.nextItem) :
    (s.installInitial target tree orders cause wave allow record).state.Valid := by
  have allocation := tree.claimsWithin_allocated orders target s.nextItem known
  unfold State.installInitial
  dsimp only
  apply State.endUnlisted_valid
  let next := (tree.claimsWithin orders target s.nextItem).2
  let grown : State := { s with nextItem := next }
  have book := bounded.raise next s.clock allocation.1 (Nat.le_refl _)
  apply (State.install_bounds grown _ cause wave book date ?_).1
  intro entry listed
  exact allocation.2 entry (List.mem_filter.mp listed).1

theorem State.placeInsert_valid (s : State) (F : Form) (array : Slot) (index : Nat) (tree : Tree)
    (within : index ≤ (s.members array).length) (valid : s.Valid) :
    (s.placeInsert F array index tree).state.Valid := by
  let reserved : State := { s with clock := s.clock + 1, nextItem := s.nextItem + 1 }
  let order := Content.array ((s.members array).insertIdx index s.nextItem)
  let rooted := reserved.claim array order (s.clock + 1) 0
  have book : rooted.Bounded :=
    reserved.claim_bounded
      (valid.bounded.raise reserved.nextItem reserved.clock (Nat.le_succ _) (Nat.le_succ _))
      array order (s.clock + 1) 0 (Nat.le_refl _)
      (inserted_allocation (s.members_bounded valid.bounded array) (Nat.lt_succ_self _) within)
  have prepared := rooted.installInitial_valid (.item array s.nextItem) tree.normalized (fun _ => [])
    (s.clock + 1) 0 (fun _ => true) (fun _ => true) book
    (by unfold rooted; rw [State.claim_clock]; exact Nat.le_refl _)
    (fun _ => by simp [Content.Valid])
  unfold State.placeInsert
  apply State.refreshContainerPayloads_valid
  apply State.recordArrayPayload_valid
  exact release_valid _ _ _ _ prepared

theorem State.placeRemove_valid (s : State) (F : Form) (array : Slot) (index : Nat) (valid : s.Valid) :
    (s.placeRemove F array index).state.Valid := by
  unfold State.placeRemove
  split
  · exact valid
  · rename_i number found
    apply State.refreshContainerPayloads_valid
    apply State.recordArrayPayload_valid
    exact release_valid _ _ _ _ (s.removeStorage_valid valid array number
      (List.contains_iff_mem.mpr (List.mem_of_getElem? found)))

private theorem placeMergePart_valid (F : Form) (part : MergePart) (placed : Placement) (valid : placed.state.Valid) :
    (State.placeMergePart F placed part).state.Valid := by
  unfold State.placeMergePart
  cases part <;> dsimp only <;> split <;> first | exact valid | exact State.placeWhole_valid _ _ _ _ _ _ valid

theorem State.placeValue_valid (s : State) (F : Form) (slot : Slot) (tree : Tree) (mode : MergeMode)
    (valid : s.Valid) : (s.placeValue F slot tree mode).state.Valid := by
  let timed := { s with clock := s.clock + 1 }
  have raised : timed.Valid := by
    apply State.Bounded.valid
    · exact valid.bounded.raise s.nextItem (s.clock + 1) (Nat.le_refl _) (Nat.le_succ_of_le (Nat.le_refl _))
    · intro e member
      exact (Bool.and_eq_true_iff.mp (List.all_eq_true.mp valid.2 _ member)).2
  unfold State.placeValue
  cases mode
  · dsimp only
    split
    · exact valid
    · exact timed.placeWhole_valid F slot tree.normalized 0 true raised
  · have visit (parts : List MergePart) (placed : Placement) (h : placed.state.Valid) :
        (parts.foldl (State.placeMergePart F) placed).state.Valid := by
      induction parts generalizing placed with
      | nil => exact h
      | cons part rest ih => exact ih _ (placeMergePart_valid F part placed h)
    dsimp only
    split
    · exact valid
    · exact visit _ { state := timed } raised

private theorem State.placeEdit_valid (s : State) (F : Form) (edit : Edit) (valid : s.Valid) :
    (s.placeEdit F edit).state.Valid := by
  cases edit with
  | merge slot tree => exact s.placeValue_valid F slot tree .merge valid
  | update slot updater mode => exact s.placeValue_valid F slot (s.resolveUpdate slot updater) mode valid
  | push array tree => exact s.placeInsert_valid F array (s.members array).length tree (Nat.le_refl _) valid
  | pop array => exact s.placeRemove_valid F array _ valid
  | clear array =>
    simp only [State.placeEdit]
    split
    · exact valid
    · exact s.placeValue_valid F array (.arr []) .replace valid

private theorem State.compactTerminalTemplates_valid (s : State) (F : Form) (valid : s.Valid) :
    (s.compactTerminalTemplates F).Valid := by
  unfold State.compactTerminalTemplates
  split
  · exact valid
  · apply State.endUnlisted_valid
    exact ⟨(List.filter_sublist.map Prod.fst).nodup valid.1,
      fun item mem => valid.bounded.cells item (List.mem_filter.mp mem).1⟩

private theorem State.begin_valid (s : State) (F : Form) (target : Slot) (tree : Tree) (valid : s.Valid) :
    (s.begin F target tree).state.Valid := by
  let base := s.cleanStart target
  have bounded : base.Bounded := by
    unfold base State.cleanStart
    split
    · exact ⟨by simp, by simp⟩
    · refine ⟨valid.1.sublist (List.filter_sublist.map Prod.fst), ?_⟩
      intro e he
      have old := valid.bounded.cells e (List.mem_filter.mp he).1
      exact ⟨Nat.le_succ_of_le old.1, old.2⟩
  have clock : base.clock = s.clock + 1 := by unfold base State.cleanStart; split <;> rfl
  have numbers : base.nextItem = s.nextItem := by unfold base State.cleanStart; split <;> rfl
  have installed := base.installInitial_valid target tree.normalized s.members (s.clock + 1) 0
    (fun _ => true) (fun _ => true) bounded (by rw [clock]; exact Nat.le_refl _)
    (fun a => by rw [numbers]; exact s.members_bounded valid.bounded a)
  unfold State.begin
  dsimp only
  by_cases whole : (target == .root) = true
  · simp only [whole, ite_true]
    exact State.compactTerminalTemplates_valid _ _ installed
  · have different : (target == .root) = false := Bool.eq_false_iff.mpr whole
    simp only [different, Bool.false_eq_true, ite_false]
    apply State.refreshContainerPayloads_valid
    exact installed

theorem State.place_valid (s : State) (F : Form) (i : Input) (valid : s.Valid) :
    (s.place F i).Valid := by
  induction i with
  | load tree =>
    unfold State.place State.placeInput
    split
    · exact valid
    · exact s.begin_valid F .root tree valid
  | restore part =>
    unfold State.place State.placeInput
    split
    · exact valid
    · exact s.begin_valid F part (s.originalAt part).toTree valid
  | automatic enabled input ih =>
    unfold State.place State.placeInput
    split
    · exact valid
    · exact ih
  | write slot tree =>
    unfold State.place State.placeInput
    split
    · exact valid
    · exact s.placeValue_valid F slot tree .replace valid
  | insert array index tree =>
    unfold State.place State.placeInput
    split
    · exact valid
    · rename_i placed
      have refused : s.refuses (.insert array index tree) = false := by
        cases flag : s.refuses (.insert array index tree) <;> simp_all
      exact s.placeInsert_valid F array index tree (s.insert_refusal_bounds array index tree refused) valid
  | remove array index =>
    unfold State.place State.placeInput
    split
    · exact valid
    · exact s.placeRemove_valid F array index valid
  | context key value =>
    unfold State.place State.placeInput
    split
    · exact valid
    · apply State.Bounded.valid
      · have raised := valid.bounded.raise s.nextItem (s.clock + 1) (Nat.le_refl _) (Nat.le_succ_of_le (Nat.le_refl _))
        exact ⟨raised.1, raised.2⟩
      · intro e he
        exact (Bool.and_eq_true_iff.mp (List.all_eq_true.mp valid.2 _ he)).2
  | edit command =>
    unfold State.place State.placeInput
    split
    · exact valid
    · exact s.placeEdit_valid F command valid

private theorem openingMembers_listed (s : State) (host array : Slot) (id : Nat)
    (listed : id ∈ openingMembers s host array) : id ∈ s.members array := by
  unfold openingMembers at listed
  split at listed
  · contradiction
  · exact listed

private theorem openingMembers_bounded (s : State) (host array : Slot) (valid : s.Bounded) :
    (Content.array (openingMembers s host array)).Valid s.nextItem := by
  unfold openingMembers
  split
  · simp [Content.Valid]
  · exact s.members_bounded valid array

private theorem State.openingDate_bounded (s : State) (host : Slot) (valid : s.Valid) :
    ((s.cell host).getD ⟨.scalar none, 0, 0, none⟩).cause ≤ s.clock := by
  cases stored : s.cell host with
  | none => exact Nat.zero_le _
  | some source => exact s.cell_le_clock valid stored

private theorem Placement.prepareOpening_valid (placed : Placement) (host : Lifetime)
    (valid : placed.state.Valid) : (placed.prepareOpening host).state.Valid := by
  unfold Placement.prepareOpening
  split
  · exact valid
  · dsimp only
    let state := placed.state
    let held := state.cell host.slot
    let source := held.getD ⟨.scalar none, 0, 0, none⟩
    let tree := (state.rawOwn host.slot (held.map Cell.forReading)).toTree
    apply State.installInitial_valid state host.slot tree (openingMembers state host.slot)
      source.cause source.wave _ (· != host.slot) valid.bounded
    · exact state.openingDate_bounded host.slot valid
    · exact fun array => openingMembers_bounded state host.slot array valid.bounded

theorem State.workPlacement_valid (s : State) (F : Form) (i : Input) (valid : s.Valid) :
    (s.workPlacement F i).state.Valid := by
  have direct : (s.placeInput F i).state.Valid := s.place_valid F i valid
  unfold State.workPlacement State.preparePlacement
  split
  · exact direct
  · generalize (s.lifetimes.filter (!F.terminalByDeclaration ·.pattern)) = hosts
    generalize s.placeInput F i = placed at direct ⊢
    induction hosts generalizing placed with
    | nil => exact direct
    | cons host rest ih => exact ih _ (placed.prepareOpening_valid host direct)

private theorem Placement.prepareOpening_flow (placed : Placement) (host : Lifetime)
    (valid : placed.state.Valid) : ClaimFlow placed.state (placed.prepareOpening host).state := by
  unfold Placement.prepareOpening
  split
  · exact ClaimFlow.refl _
  · dsimp only
    let state := placed.state
    let held := state.cell host.slot
    let source := held.getD ⟨.scalar none, 0, 0, none⟩
    let tree := (state.rawOwn host.slot (held.map Cell.forReading)).toTree
    let offered := tree.claimsWithin (openingMembers state host.slot) host.slot state.nextItem
    let missing := offered.1.filter fun (slot, content) =>
      if slot == host.slot then source.content != content else (state.cell slot).isNone
    let grown := { state with nextItem := offered.2 }
    let seeded := grown.install missing source.cause source.wave
    have allocated := (tree.claimsWithin_allocated (openingMembers state host.slot) host.slot state.nextItem
      (fun array => openingMembers_bounded state host.slot array valid.bounded)).1
    have respects : EntriesRespect grown.members state.nextItem missing := by
      intro array ids listed id member
      exact (tree.claimsWithin_respect (openingMembers state host.slot) host.slot state.nextItem
        (fun array => openingMembers_bounded state host.slot array valid.bounded) _ _
        (List.mem_filter.mp listed).1 id member).imp
          (openingMembers_listed state host.slot array id) (fun h => h)
    have step : ClaimFlow state seeded := by
      refine ⟨?_, grown.install_noReuse missing source.cause source.wave state.nextItem respects, ?_⟩
      · rw [show seeded.nextItem = grown.nextItem by exact grown.install_nextItem _ _ _]
        exact allocated
      · intro slot old stored
        exact Or.inl (grown.install_keeps_claims missing source.cause source.wave slot old stored)
    exact ClaimFlow.trans valid step seeded.endUnlisted_claimFlow

private theorem Placement.prepareOpening_clock (placed : Placement) (host : Lifetime) :
    (placed.prepareOpening host).state.clock = placed.state.clock := by
  unfold Placement.prepareOpening
  split
  · rfl
  · exact State.install_clock _ _ _ _

theorem State.workPlacement_clock (s : State) (F : Form) (i : Input) :
    (s.workPlacement F i).state.clock = (s.place F i).clock := by
  unfold State.workPlacement State.preparePlacement State.place
  split
  · rfl
  · generalize (s.lifetimes.filter (!F.terminalByDeclaration ·.pattern)) = hosts
    generalize s.placeInput F i = placed
    induction hosts generalizing placed with
    | nil => rfl
    | cons host rest ih => exact (ih _).trans (placed.prepareOpening_clock host)

theorem State.workPlacement_flow (s : State) (F : Form) (i : Input) (valid : s.Valid) :
    ClaimFlow (s.place F i) (s.workPlacement F i).state := by
  have direct : (s.placeInput F i).state.Valid := s.place_valid F i valid
  unfold State.workPlacement State.preparePlacement State.place
  split
  · exact ClaimFlow.refl _
  · generalize (s.lifetimes.filter (!F.terminalByDeclaration ·.pattern)) = hosts
    generalize s.placeInput F i = placed at direct ⊢
    induction hosts generalizing placed with
    | nil => exact ClaimFlow.refl _
    | cons host rest ih =>
      exact ClaimFlow.trans direct (placed.prepareOpening_flow host direct)
        (ih (placed.prepareOpening host) (placed.prepareOpening_valid host direct))

/-- The next input's leaf claim has a strictly later cause than every stored source. -/
theorem input_stands (s : State) (slot : Slot) (value : Reading) (valid : s.Valid) :
    ((s.claim slot (.scalar value) (s.clock + 1) 0).cell slot).map
      (fun c => (c.content, c.cause, c.wave)) = some (.scalar value, s.clock + 1, 0) ∧
    ∀ other old, s.cell other = some old → old.cause < s.clock + 1 := by
  have later : ∀ other old, s.cell other = some old → old.cause < s.clock + 1 :=
    fun _ _ h => Nat.lt_succ_of_le (State.cell_le_clock valid h)
  refine ⟨?_, later⟩
  cases hc : s.cell slot with
  | none =>
    unfold State.claim
    rw [hc]
    unfold State.cell at hc ⊢
    dsimp only
    simp [List.lookup_append, hc]
  | some old =>
    exact (claim_stands_iff s slot (.scalar value) (s.clock + 1) 0 old hc).1
      (by simp [Cell.admits, later slot old hc])

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.input_stands' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.input_stands
/-- info: 'AutomatonModel.Engine.State.place_valid' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.State.place_valid
