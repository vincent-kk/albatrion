import AutomatonModel.Engine.ClaimFlow
import AutomatonModel.Engine.TransitionProofs

namespace AutomatonModel.Engine
open Shape (Slot)

private theorem Slot.within_of_in_lineage {slot owner : Slot} (member : owner ∈ lineage slot) :
    slot.isWithin owner = true := by
  induction slot with
  | root =>
    have same : owner = .root := List.mem_singleton.mp member
    subst owner
    rfl
  | prop parent key ih | item parent key ih | vacant parent key ih =>
    rcases List.mem_cons.mp member with equal | higher
    · simp [equal, Slot.isWithin]
    · simp [Slot.isWithin, ih higher]

private theorem membership_transfer (before after : Slot → List Nat) (slot : Slot)
    (listed : membershipIn before slot = true)
    (kept : ∀ array number, .item array number ∈ lineage slot →
      number ∈ before array → number ∈ after array) : membershipIn after slot = true := by
  induction slot with
  | root => rfl
  | prop owner key ih | vacant owner key ih =>
    exact ih listed (fun array number higher => kept array number (List.mem_cons_of_mem _ higher))
  | item array number ih =>
    have parts := Bool.and_eq_true_iff.mp listed
    exact Bool.and_eq_true_iff.mpr
      ⟨List.contains_iff_mem.mpr (kept array number List.mem_cons_self (List.contains_iff_mem.mp parts.1)),
        ih parts.2 (fun owner n higher => kept owner n (List.mem_cons_of_mem _ higher))⟩

private theorem membership_item (members : Slot → List Nat) (slot array : Slot) (number : Nat)
    (listed : membershipIn members slot = true) (among : .item array number ∈ lineage slot) :
    number ∈ members array := by
  induction slot with
  | root => simp [lineage] at among
  | prop owner key ih | vacant owner key ih =>
    exact ih listed (by simpa only [lineage, List.mem_cons, reduceCtorEq, false_or] using among)
  | item owner id ih =>
    have parts := Bool.and_eq_true_iff.mp listed
    rcases List.mem_cons.mp among with same | higher
    · cases same
      exact List.contains_iff_mem.mp parts.1
    · exact ih parts.2 higher

private theorem Slot.item_within_iff {slot array : Slot} {number : Nat} :
    slot.isWithin (.item array number) = true ↔ .item array number ∈ lineage slot := by
  induction slot with
  | root => simp [Slot.isWithin, lineage]
  | prop parent key ih | item parent key ih | vacant parent key ih =>
    simp only [Slot.isWithin, Bool.or_eq_true, beq_iff_eq, lineage, List.mem_cons, ih]

theorem State.claim_quiet (s : State) (target slot : Slot) (content : Content) (cause wave : Nat)
    (outside : slot.isWithin target = false) (listed : s.hasMembership slot = true) :
    (s.claim target content cause wave).hasMembership slot = true ∧
      (s.claim target content cause wave).cell slot = s.cell slot := by
  have different : slot ≠ target := by
    intro same
    subst target
    cases slot <;> simp [Slot.isWithin] at outside
  refine ⟨?_, claim_other s target slot content cause wave different⟩
  apply membership_transfer s.members _ slot listed
  intro array number among before
  have ne : array ≠ target := by
    intro equal
    subst array
    have inScope := Slot.within_of_in_lineage (owner_in_lineage among)
    rw [outside] at inScope
    contradiction
  have same := claim_other s target array content cause wave ne
  rwa [State.members_eq_of_content (congrArg (Option.map Cell.content) same)]

theorem State.install_quiet (s : State) (writes : List (Slot × Content)) (slot : Slot)
    (cause wave : Nat) (outside : ∀ e ∈ writes, slot.isWithin e.1 = false)
    (listed : s.hasMembership slot = true) :
    (s.install writes cause wave).hasMembership slot = true ∧
      (s.install writes cause wave).cell slot = s.cell slot := by
  induction writes generalizing s with
  | nil => exact ⟨listed, rfl⟩
  | cons head rest ih =>
    have first := s.claim_quiet head.1 slot head.2 cause wave (outside head List.mem_cons_self) listed
    have tail := ih (s.claim head.1 head.2 cause wave)
      (fun e mem => outside e (List.mem_cons_of_mem _ mem)) first.1
    exact ⟨tail.1, tail.2.trans first.2⟩

/-- Filling a vacant position can grow its array and add newly allocated item sources. -/
theorem State.fill_quiet (s filled : State) (atSlot target slot : Slot) (cause wave : Nat)
    (bounded : s.Bounded) (found : s.fill atSlot cause wave = some (filled, target))
    (outside : target.isWithin slot = false) (listed : s.hasMembership slot = true) :
    filled.hasMembership slot = true ∧ filled.cell slot = s.cell slot := by
  unfold State.fill at found
  split at found
  · rename_i array index
    dsimp only at found
    split at found
    · cases found
      exact ⟨listed, rfl⟩
    · split at found
      · contradiction
      · rename_i admitted
        have allowed : (s.cell array).all (fun c => c.admits cause wave) = true := by
          cases h : s.cell array with
          | none => rfl
          | some c => simpa [h] using admitted
        cases found
        let fresh := List.range' s.nextItem (index + 1 - (s.members array).length)
        let reserved := { s with nextItem := s.nextItem + fresh.length }
        let expanded := reserved.claim array (.array (s.members array ++ fresh)) cause wave
        have ne : slot ≠ array := by
          intro h
          subst slot
          cases array <;> simp [Slot.isWithin] at outside
        have raw : expanded.cell slot = s.cell slot :=
          claim_other reserved array slot (.array (s.members array ++ fresh)) cause wave ne
        have expandedListed : expanded.hasMembership slot = true := by
          apply membership_transfer s.members _ slot listed
          intro owner n _ member
          by_cases same : owner = array
          · subst owner
            have order := claim_content_at reserved array (.array (s.members array ++ fresh)) cause wave allowed
            change n ∈ (match expanded.held array with | some (.array ids) => ids | _ => [])
            rw [order]
            exact List.mem_append_left _ member
          · have unchanged := claim_other reserved array owner (.array (s.members array ++ fresh)) cause wave same
            rw [State.members_eq_of_content (congrArg (Option.map Cell.content) unchanged)]
            exact member
        have newOutside (entry : Slot × Content)
            (mem : entry ∈ fresh.map (fun n => (.item array n, .scalar none))) :
            slot.isWithin entry.1 = false := by
          obtain ⟨number, freshNumber, rfl⟩ := List.mem_map.mp mem
          cases within : slot.isWithin (.item array number) with
          | false => rfl
          | true =>
            have oldMember := membership_item s.members slot array number listed (Slot.item_within_iff.mp within)
            have oldBound := of_decide_eq_true (List.all_eq_true.mp (s.members_bounded bounded array).2 number oldMember)
            obtain ⟨offset, _, equation⟩ := List.mem_range'.mp freshNumber
            omega
        have result := expanded.install_quiet _ slot cause wave newOutside expandedListed
        exact ⟨result.1, result.2.trans raw⟩
  · cases found
    exact ⟨listed, rfl⟩

theorem State.claim_keeps_lifetimes (s : State) (key : Slot) (content : Content) (cause wave : Nat) :
    (s.claim key content cause wave).lifetimes = s.lifetimes := by
  unfold State.claim
  split
  · rfl
  · split <;> rfl

theorem State.fill_keeps_lifetimes (s : State) (slot : Slot) (cause wave : Nat) (filled : State)
    (target : Slot) (found : s.fill slot cause wave = some (filled, target)) :
    filled.lifetimes = s.lifetimes := by
  have install (keys : List (Slot × Content)) (a : State) :
      (a.install keys cause wave).lifetimes = a.lifetimes := by
    induction keys generalizing a with
    | nil => rfl
    | cons key rest ih =>
      exact (ih _).trans (a.claim_keeps_lifetimes key.1 key.2 cause wave)
  unfold State.fill at found
  split at found
  · dsimp only at found
    split at found
    · cases found
      rfl
    · split at found
      · contradiction
      · cases found
        exact (install _ _).trans (State.claim_keeps_lifetimes _ _ _ cause wave)
  · cases found
    rfl

theorem State.install_keeps_lifetimes (s : State) (keys : List (Slot × Content)) (cause wave : Nat) :
    (s.install keys cause wave).lifetimes = s.lifetimes := by
  induction keys generalizing s with
  | nil => rfl
  | cons key rest ih => exact (ih _).trans (s.claim_keeps_lifetimes key.1 key.2 cause wave)

theorem State.materialize_lifetimes (s filled : State) (slot target : Slot) (cause wave : Nat)
    (found : s.materialize cause wave slot = some (filled, target)) : filled.lifetimes = s.lifetimes := by
  induction slot generalizing s filled target with
  | root => cases found; rfl
  | prop parent key ih | item parent key ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave parent with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.map_some, Option.some.injEq, Prod.mk.injEq] at found
      obtain ⟨rfl, rfl⟩ := found
      exact ih s intermediate owner outer
  | vacant array index ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave array with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.bind_some] at found
      exact (intermediate.fill_keeps_lifetimes (.vacant owner index) cause wave filled target found).trans
        (ih s intermediate owner outer)

private theorem State.placeWholeAt_keeps_lifetimes (s : State) (F : Form) (slot : Slot) (tree : Tree)
    (wave : Nat) (withdrawMissing : Bool) :
    (s.placeWholeAt F slot tree wave withdrawMissing).state.lifetimes ⊆ s.lifetimes := by
  have withdrawing (places : List Place) (a : State) :
      (places.foldl (fun work p => work.withdraw p.slot) a).lifetimes = a.lifetimes := by
    induction places generalizing a with
    | nil => rfl
    | cons head rest ih => exact ih (a.withdraw head.slot)
  unfold State.placeWholeAt WholePlan.make
  split
  · exact fun _ h => h
  · rename_i filled target found
    dsimp only
    split
    ·
      have same (source : State) : (source.refreshContainerPayloads target tree.data).lifetimes = source.lifetimes :=
        by
          have frame := congrArg State.lifetimes (source.refreshContainerPayloads_frame target tree.data)
          exact frame
      intro life member
      simp only [same] at member
      have held := (List.mem_filter.mp member).1
      rw [State.install_keeps_lifetimes, withdrawing, State.materialize_lifetimes _ _ _ _ _ _ found] at held
      exact held
    · intro life member
      have held := (List.mem_filter.mp member).1
      rw [State.install_keeps_lifetimes, withdrawing, State.materialize_lifetimes _ _ _ _ _ _ found] at held
      exact held

private theorem State.placeWhole_keeps_lifetimes (s : State) (F : Form) (slot : Slot) (tree : Tree)
    (wave : Nat) (withdrawMissing : Bool) :
    (s.placeWhole F slot tree wave withdrawMissing).state.lifetimes ⊆ s.lifetimes :=
  s.placeWholeAt_keeps_lifetimes F _ _ wave withdrawMissing

private theorem State.placeValue_keeps_lifetimes (s : State) (F : Form) (slot : Slot) (tree : Tree)
    (mode : MergeMode) : (s.placeValue F slot tree mode).state.lifetimes ⊆ s.lifetimes := by
  unfold State.placeValue
  cases mode
  · dsimp only
    split
    · exact fun _ h => h
    · exact State.placeWhole_keeps_lifetimes _ _ _ _ _ _
  · have visit (parts : List MergePart) (placed : Placement) :
        (parts.foldl (State.placeMergePart F) placed).state.lifetimes ⊆ placed.state.lifetimes := by
      induction parts generalizing placed with
      | nil => exact fun _ h => h
      | cons part rest ih =>
        intro life member
        have earlier := ih _ member
        unfold State.placeMergePart at earlier
        cases part <;> dsimp only at earlier <;> split at earlier
        all_goals first | exact earlier | exact State.placeWhole_keeps_lifetimes _ _ _ _ _ _ earlier
    dsimp only
    split
    · exact fun _ h => h
    · exact visit _ _

private theorem State.installInitial_keeps_lifetimes (base : State) (target : Slot) (tree : Tree)
    (orders : Slot → List Nat) (cause wave : Nat) (allow : Slot × Content → Bool)
    (record : Slot → Bool) :
    (base.installInitial target tree orders cause wave allow record).state.lifetimes ⊆ base.lifetimes := by
  intro life member
  have kept := (List.mem_filter.mp member).1
  rwa [State.install_keeps_lifetimes] at kept

private theorem State.placeInsert_keeps_lifetimes (s : State) (F : Form) (array : Slot) (index : Nat)
    (tree : Tree) : (s.placeInsert F array index tree).state.lifetimes ⊆ s.lifetimes := by
  let reserved : State := { s with clock := s.clock + 1, nextItem := s.nextItem + 1 }
  let order := Content.array ((s.members array).insertIdx index s.nextItem)
  let rooted := reserved.claim array order (s.clock + 1) 0
  let initial := rooted.installInitial (.item array s.nextItem) tree.normalized (fun _ => []) (s.clock + 1) 0
  have frame : initial.state.lifetimes ⊆ rooted.lifetimes :=
    rooted.installInitial_keeps_lifetimes _ _ _ _ _ (fun _ => true) (fun _ => true)
  intro life kept
  have same (base : State) (payload : Data) :
      ((base.recordArrayPayload s array).refreshContainerPayloads array payload).lifetimes = base.lifetimes := by
    have packed : (base.recordArrayPayload s array).lifetimes = base.lifetimes := by
      have frame := congrArg State.lifetimes (base.recordArrayPayload_frame s array)
      exact frame
    exact (congrArg State.lifetimes ((base.recordArrayPayload s array).refreshContainerPayloads_frame array payload)).trans packed
  simp only [State.placeInsert, State.rememberOriginal, same] at kept
  have prior := frame (List.mem_filter.mp kept).1
  have unchanged : rooted.lifetimes = s.lifetimes :=
    reserved.claim_keeps_lifetimes array order (s.clock + 1) 0
  rwa [unchanged] at prior

private theorem State.placeRemove_keeps_lifetimes (s : State) (F : Form) (array : Slot) (index : Nat) :
    (s.placeRemove F array index).state.lifetimes ⊆ s.lifetimes := by
  unfold State.placeRemove
  split
  · exact fun _ h => h
  · intro life kept
    have same (base : State) (payload : Data) :
        ((base.recordArrayPayload s array).refreshContainerPayloads array payload).lifetimes = base.lifetimes := by
      have packed : (base.recordArrayPayload s array).lifetimes = base.lifetimes := by
        have frame := congrArg State.lifetimes (base.recordArrayPayload_frame s array)
        exact frame
      exact (congrArg State.lifetimes ((base.recordArrayPayload s array).refreshContainerPayloads_frame array payload)).trans packed
    simp only [same] at kept
    exact (List.mem_filter.mp (List.mem_filter.mp kept).1).1

private theorem State.compactTerminalTemplates_keeps_lifetimes (s : State) (F : Form) :
    (s.compactTerminalTemplates F).lifetimes ⊆ s.lifetimes := by
  unfold State.compactTerminalTemplates
  split
  · exact fun _ h => h
  · exact List.filter_sublist.subset

private theorem State.begin_keeps_lifetimes (s : State) (F : Form) (part : Slot) (tree : Tree) :
    (s.begin F part tree).state.lifetimes ⊆ s.lifetimes := by
  let base := s.cleanStart part
  let supplied := base.installInitial part tree.normalized s.members (s.clock + 1) 0
  let held := supplied.state.rememberOriginal part tree.normalized
  let loaded := { held with seeds := supplied.offered.map Prod.fst ++ held.seeds }
  have suppliedLives : supplied.state.lifetimes ⊆ base.lifetimes :=
    base.installInitial_keeps_lifetimes part tree.normalized s.members (s.clock + 1) 0
      (fun _ => true) (fun _ => true)
  have beforeLives : base.lifetimes ⊆ s.lifetimes := by
    unfold base State.cleanStart
    split
    · exact List.nil_subset _
    · exact List.filter_sublist.subset
  have frame : loaded.lifetimes ⊆ s.lifetimes := suppliedLives.trans beforeLives
  have frame2 : (loaded.refreshContainerPayloads part tree.normalized.data).lifetimes = loaded.lifetimes := by
    have same := congrArg State.lifetimes (loaded.refreshContainerPayloads_frame part tree.normalized.data)
    exact same
  cases whole : (part == .root)
  · have restored : (loaded.refreshContainerPayloads part tree.normalized.data).lifetimes ⊆ s.lifetimes := by
      rw [frame2]
      exact frame
    simpa only [State.begin, whole, Bool.false_eq_true, ite_false] using restored
  · simpa only [State.begin, whole, ite_true] using
      (loaded.compactTerminalTemplates_keeps_lifetimes F).trans frame

theorem State.place_keeps_lifetimes (s : State) (F : Form) (i : Input) (ordinary : i.isLoad = false) :
    (s.place F i).lifetimes ⊆ s.lifetimes := by
  induction i with
  | load => contradiction
  | restore part =>
    unfold State.place State.placeInput
    split
    · exact fun _ h => h
    · exact s.begin_keeps_lifetimes F part _
  | automatic enabled input ih =>
    unfold State.place State.placeInput
    split
    · exact fun _ h => h
    · exact ih ordinary
  | context =>
    unfold State.place State.placeInput
    split <;> exact fun _ h => h
  | write target tree =>
    unfold State.place State.placeInput
    split
    · exact fun _ h => h
    · exact s.placeValue_keeps_lifetimes F target tree .replace
  | insert array index tree =>
    unfold State.place State.placeInput
    split
    · exact fun _ h => h
    · exact s.placeInsert_keeps_lifetimes F array index tree
  | remove array index =>
    unfold State.place State.placeInput
    split
    · exact fun _ h => h
    · exact s.placeRemove_keeps_lifetimes F array index
  | edit command =>
    unfold State.place State.placeInput
    split
    · exact fun _ h => h
    · cases command with
      | merge slot tree => exact s.placeValue_keeps_lifetimes F slot tree .merge
      | update slot updater mode => exact s.placeValue_keeps_lifetimes F slot (s.resolveUpdate slot updater) mode
      | push array tree => exact s.placeInsert_keeps_lifetimes F array _ tree
      | pop array => exact s.placeRemove_keeps_lifetimes F array _
      | clear array =>
        simp only [State.placeEdit]
        split
        · exact fun _ h => h
        · exact s.placeValue_keeps_lifetimes F array (.arr []) .replace

private theorem Placement.prepareOpening_keeps_lifetimes (placed : Placement) (host : Lifetime) :
    (placed.prepareOpening host).state.lifetimes ⊆ placed.state.lifetimes := by
  unfold Placement.prepareOpening
  split
  · exact fun _ h => h
  · intro lifetime member
    have kept := (List.mem_filter.mp member).1
    rwa [State.install_keeps_lifetimes] at kept

theorem State.workPlacement_keeps_lifetimes (s : State) (F : Form) (i : Input)
    (ordinary : i.isLoad = false) : (s.workPlacement F i).state.lifetimes ⊆ s.lifetimes := by
  have directly := s.place_keeps_lifetimes F i ordinary
  unfold State.place at directly
  unfold State.workPlacement State.preparePlacement
  split
  · exact directly
  · generalize (s.lifetimes.filter (!F.terminalByDeclaration ·.pattern)) = hosts
    generalize s.placeInput F i = placed at directly ⊢
    induction hosts generalizing placed with
    | nil => exact directly
    | cons host rest ih =>
      exact ih _ (List.Subset.trans (placed.prepareOpening_keeps_lifetimes host) directly)

theorem Work.captureVisibleWrite_outside (before after : Work) (places : List Place) (target slot : Slot)
    (outside : target.isWithin slot = false) :
    (before.captureVisibleWrite after places target).pauseCells.lookup slot = after.pauseCells.lookup slot := by
  unfold Work.captureVisibleWrite
  rw [List.lookup_append]
  have absent : (List.map
      (fun p : Place =>
        (p.slot, (after.state.selectedCell after.overlay p.slot p.lineage).map (adoptCell places p.slot)))
      (places.filter fun p => before.startedVisible p && target.isWithin p.slot &&
        before.state.selectedCell before.overlay p.slot p.lineage !=
          after.state.selectedCell after.overlay p.slot p.lineage)).lookup slot = none := by
    apply List.lookup_eq_none_iff.mpr
    intro entry mem
    obtain ⟨p, live, rfl⟩ := List.mem_map.mp mem
    have occurs := (Bool.and_eq_true_iff.mp (Bool.and_eq_true_iff.mp (List.mem_filter.mp live).2).1).2
    have ne : slot ≠ p.slot := by
      intro same
      rw [← same, outside] at occurs
      contradiction
    simpa using ne
  rw [absent]
  rfl

theorem Work.startContainers_keeps_sources (w : Work) (lineage : List Lifetime) (cause : Nat) :
    (w.startContainers lineage cause).state = w.state ∧
      (w.startContainers lineage cause).pauseCells = w.pauseCells := by
  have one (work : Work) (owner : Lifetime) :
      (work.ensureContainer lineage cause owner).state = work.state ∧
        (work.ensureContainer lineage cause owner).pauseCells = work.pauseCells := by
    unfold Work.ensureContainer
    dsimp only
    split
    · exact ⟨rfl, rfl⟩
    · split
      · split <;> exact ⟨rfl, rfl⟩
      · split <;> exact ⟨rfl, rfl⟩
      · exact ⟨rfl, rfl⟩
  unfold Work.startContainers
  generalize lineage.reverse = owners
  induction owners generalizing w with
  | nil => exact ⟨rfl, rfl⟩
  | cons owner rest ih =>
    have used := one w owner
    have continued := ih (w.ensureContainer lineage cause owner)
    exact ⟨continued.1.trans used.1, continued.2.trans used.2⟩

theorem Work.fillInScope_keeps_sources (w : Work) (places : List Place) (slot : Slot) (cause : Nat) :
    (w.fillInScope places slot cause).1.state.cells = w.state.cells ∧
      (w.fillInScope places slot cause).1.pauseCells = w.pauseCells := by
  unfold Work.fillInScope
  split
  · dsimp only
    split <;> exact ⟨rfl, rfl⟩
  · exact ⟨rfl, rfl⟩

end AutomatonModel.Engine
