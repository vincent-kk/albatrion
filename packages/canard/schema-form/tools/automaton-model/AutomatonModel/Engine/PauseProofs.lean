import AutomatonModel.Engine.FixedProofs

namespace AutomatonModel.Engine
open Shape (Slot)

structure PlaceMemory where
  cell : Option Cell
  lifetimes : List Lifetime
  awaitingLoad : Bool
  formulas : List Memo
  reactions : List Memo
  deriving DecidableEq, Repr

/-- Gate registers decide admission, while these records belong to the admitted lifetime. -/
def State.memoryAt (s : State) (slot : Slot) : PlaceMemory :=
  ⟨s.cell slot, s.lifetimes.filter (·.slot == slot), s.seeds.contains slot,
    s.memos.filter (·.slot == slot), s.reactions.filter (·.slot == slot)⟩

def Work.pauses (w : Work) (places : List Place) (slot : Slot) : Prop :=
  places.find? (·.slot == slot) = none ∧ w.ended places slot = false ∧
    (w.publicationStore places).hasMembership slot = true ∧ w.openingAt places slot = false

private theorem filter_when_matching {α : Type} (items : List α) (want keep : α → Bool)
    (kept : Bool) (agrees : ∀ x ∈ items, want x = true → keep x = kept) :
    (items.filter keep).filter want = if kept then items.filter want else [] := by
  induction items with
  | nil => cases kept <;> rfl
  | cons x rest ih =>
    have tail := ih (fun y hy => agrees y (List.mem_cons_of_mem _ hy))
    cases found : want x with
    | false =>
      cases k : keep x <;>
        simp only [List.filter_cons, found, k, Bool.false_eq_true, ite_true, ite_false, tail]
    | true =>
      have selected := agrees x List.mem_cons_self found
      cases kept <;>
        simp only [List.filter_cons, found, selected, Bool.false_eq_true, ite_true, ite_false, tail]

private theorem Work.paused_memos (w : Work) (places : List Place) (slot : Slot)
    (paused : w.pauses places slot) (before working replacements : List Memo) :
    ((w.publishedMemos places before working replacements).filter
      (fun m => (w.publicationStore places).hasMembership m.slot)).filter (·.slot == slot) =
      before.filter (·.slot == slot) := by
  have membership : ∀ m ∈ w.publishedMemos places before working replacements,
      (m.slot == slot) = true → (w.publicationStore places).hasMembership m.slot = true := by
    intro m _ found
    rw [beq_iff_eq.mp found]
    exact paused.2.2.1
  rw [filter_when_matching _ _ _ true membership]
  unfold Work.publishedMemos
  simp only [ite_true, List.filter_append]
  have old : ∀ m ∈ working, (m.slot == slot) = true →
      ((places.find? (·.slot == m.slot)).any fun p => (w.state.replacementScope p.lineage).isEmpty) =
        false := by
    intro m _ found
    rw [beq_iff_eq.mp found, paused.1]
    rfl
  have new : ∀ m ∈ replacements, (m.slot == slot) = true →
      ((places.find? (·.slot == m.slot)).any fun p =>
        p.kind == m.kind && !(w.state.replacementScope p.lineage).isEmpty) = false := by
    intro m _ found
    rw [beq_iff_eq.mp found, paused.1]
    rfl
  have keep : ∀ m ∈ before, (m.slot == slot) = true →
      (!(places.find? (·.slot == m.slot)).isSome && !w.ended places m.slot) = true := by
    intro m _ found
    rw [beq_iff_eq.mp found, paused.1, paused.2.1]
    rfl
  rw [filter_when_matching _ _ _ false old, filter_when_matching _ _ _ false new]
  rw [filter_when_matching _ _ _ true keep]
  rfl

theorem Work.publish_paused_snapshot (w : Work) (places : List Place) (slot : Slot)
    (paused : w.pauses places slot) :
    (w.publish places).memoryAt slot =
      ⟨w.pausedCell slot, w.baseline.lifetimes.filter (·.slot == slot), w.baseline.seeds.contains slot,
        w.heldFormulas.filter (·.slot == slot), w.heldReactions.filter (·.slot == slot)⟩ := by
  have absent : ∀ p ∈ places, ¬(p.slot == slot) = true := List.find?_eq_none.mp paused.1
  have hidden : places.any (·.slot == slot) = false := List.any_eq_false.mpr absent
  have cell : (w.publish places).cell slot = w.pausedCell slot := by
    unfold Work.publish
    rw [State.cell_endUnlisted, paused.2.2.1, Work.cell_publicationStore, Work.chosenCell, paused.1, paused.2.1, paused.2.2.2]
    rfl
  have lifetime :
      ((w.publish places).lifetimes.filter (·.slot == slot)) = w.baseline.lifetimes.filter (·.slot == slot) := by
    change (((w.publicationStore places).lifetimes.filter
      (fun m => (w.publicationStore places).hasMembership m.slot)).filter (·.slot == slot)) = _
    have exists_ : ∀ l ∈ (w.publicationStore places).lifetimes, (l.slot == slot) = true →
        (w.publicationStore places).hasMembership l.slot = true := by
      intro l _ found
      rw [beq_iff_eq.mp found]
      exact paused.2.2.1
    rw [filter_when_matching _ _ _ true exists_]
    simp only [ite_true, Work.publicationStore, List.filter_append]
    have absent' : ((places.map Place.lifetime).filter (·.slot == slot)) = [] := by
      apply List.filter_eq_nil_iff.mpr
      intro l member
      obtain ⟨p, present, rfl⟩ := List.mem_map.mp member
      exact absent p present
    have kept : ∀ l ∈ w.baseline.lifetimes, (l.slot == slot) = true →
        (!(places.any (·.slot == l.slot)) && !w.ended places l.slot) = true := by
      intro l _ found
      rw [beq_iff_eq.mp found, hidden, paused.2.1]
      rfl
    rw [absent', filter_when_matching _ _ _ true kept]
    rfl
  have seeds :
      ((w.publish places).seeds.contains slot) = w.baseline.seeds.contains slot := by
    apply Bool.eq_iff_iff.mpr
    rw [List.contains_iff_mem, List.contains_iff_mem]
    change slot ∈ (((w.baseline.seeds ++ w.openingSeeds.filter (w.openingAt places)).filter
      (fun key => !places.any (·.slot == key) && !w.ended places key)).filter
      (w.publicationStore places).hasMembership) ↔ _
    simp [List.mem_filter, hidden, paused.2.1, paused.2.2.1, paused.2.2.2]
  unfold State.memoryAt
  rw [cell, lifetime, seeds]
  congr 1
  · exact w.paused_memos places slot paused _ _ _
  · exact w.paused_memos places slot paused _ _ _

/-- Closing retires the child cell and memories even if the child was already hidden. -/
theorem Work.terminal_retires_descendant (w : Work) (places : List Place) (p : Place) (slot : Slot)
    (present : p ∈ places) (owns : p.ownsDataBelow slot = true)
    (closing : w.baseline.holdsTerminal p.slot = false)
    (notAField : places.find? (·.slot == slot) = none) :
    (w.publish places).memoryAt slot = ⟨none, [], false, [], []⟩ := by
  have ended : w.ended places slot = true := by
    have found : (places.any fun q =>
        (slot.isWithin q.slot && w.baseline.replaces q.lifetime) ||
        (q.ownsDataBelow slot && !w.baseline.holdsTerminal q.slot)) = true :=
      List.any_eq_true.mpr ⟨p, present, by simp [owns, closing]⟩
    simp [Work.ended, Place.endsSource, found]
  have hidden : places.any (·.slot == slot) = false :=
    List.any_eq_false.mpr (List.find?_eq_none.mp notAField)
  have cell : (w.publish places).cell slot = none := by
    unfold Work.publish
    rw [State.cell_endUnlisted, Work.cell_publicationStore, Work.chosenCell, notAField, ended]
    split <;> rfl
  have noLifetime : ((w.publish places).lifetimes.filter (·.slot == slot)) = [] := by
    apply List.filter_eq_nil_iff.mpr
    intro life member equal
    have atSlot := beq_iff_eq.mp equal
    have kept := (List.mem_filter.mp member).1
    change life ∈ places.map Place.lifetime ++
      w.baseline.lifetimes.filter (fun old => !(places.any (·.slot == old.slot)) && !w.ended places old.slot) at kept
    rcases List.mem_append.mp kept with here | old
    · obtain ⟨q, shown, rfl⟩ := List.mem_map.mp here
      exact List.find?_eq_none.mp notAField q shown (beq_iff_eq.mpr atSlot)
    · have omitted := (List.mem_filter.mp old).2
      simp [atSlot, ended] at omitted
  have noSeed : (w.publish places).seeds.contains slot = false := by
    apply Bool.eq_false_iff.mpr
    intro anySeed
    have kept := (List.mem_filter.mp (List.contains_iff_mem.mp anySeed)).1
    have retained := (List.mem_filter.mp kept).2
    simp [ended] at retained
  have noMemo (before working replacing : List Memo) :
      (((w.publishedMemos places before working replacing).filter
        (fun m => (w.publicationStore places).hasMembership m.slot)).filter (·.slot == slot)) = [] := by
    apply List.filter_eq_nil_iff.mpr
    intro memo member equal
    have listed := (List.mem_filter.mp member).1
    have same := beq_iff_eq.mp equal
    unfold Work.publishedMemos at listed
    simp only [List.mem_append, List.mem_filter, same, notAField, Option.any_none,
      Bool.false_eq_true, Bool.not_true, ended, Bool.and_false, and_false, or_false] at listed
  unfold State.memoryAt
  rw [cell, noLifetime, noSeed]
  change PlaceMemory.mk none [] false
      (((w.publishedMemos places w.heldFormulas w.state.memos w.scopedMemos).filter _).filter _)
      (((w.publishedMemos places w.heldReactions w.state.reactions w.scopedReactions).filter _).filter _) = _
  rw [noMemo, noMemo]

theorem Work.publish_paused_unchanged (w : Work) (places : List Place) (slot : Slot)
    (paused : w.pauses places slot) (undrawn : w.baseline.live.find? (·.slot == slot) = none) :
    (w.publish places).memoryAt slot = w.baseline.memoryAt slot := by
  have unseen : w.baseline.live.any (·.slot == slot) = false :=
    List.any_eq_false.mpr (List.find?_eq_none.mp undrawn)
  rw [w.publish_paused_snapshot places slot paused]
  unfold State.memoryAt
  have cell : w.pausedCell slot = w.baseline.cell slot := by simp [Work.pausedCell, unseen]
  rw [cell]
  congr 1
  · unfold Work.heldFormulas
    rw [List.filter_append, filter_when_matching _ _ _ false, filter_when_matching _ _ _ true]
    · rfl
    · intro m _ found
      rw [beq_iff_eq.mp found, unseen]
      rfl
    · intro m _ found
      rw [beq_iff_eq.mp found, unseen]
      rfl
  · unfold Work.heldReactions
    rw [List.filter_append, filter_when_matching _ _ _ false, filter_when_matching _ _ _ true]
    · rfl
    · intro m _ found
      rw [beq_iff_eq.mp found, unseen]
      rfl
    · intro m _ found
      rw [beq_iff_eq.mp found, unseen]

/-- A paused holder retains its type record. Ending a holder removes that previous type. -/
def State.typesRetained (before after : State) (slot : Slot) : Prop :=
  (∀ old ∈ before.lifetimes, slot.isWithin old.slot = true →
    ∃ current ∈ after.lifetimes, current.slot = old.slot ∧ current.kind = old.kind) ∧
  ∀ p ∈ after.live, slot ≠ p.slot → slot.isWithin p.slot = true →
    p.wholeContainer = before.holdsTerminal p.slot

private theorem Work.publishedLifetime_origin (w : Work) (places : List Place) (life : Lifetime)
    (kept : life ∈ (w.publish places).lifetimes) :
    life ∈ places.map Place.lifetime ∨ (life ∈ w.baseline.lifetimes ∧
      places.any (·.slot == life.slot) = false ∧ w.ended places life.slot = false) := by
  change life ∈ ((places.map Place.lifetime ++ w.baseline.lifetimes.filter (fun old =>
    !places.any (·.slot == old.slot) && !w.ended places old.slot)).filter
      (fun p => (w.publicationStore places).hasMembership p.slot)) at kept
  rcases List.mem_append.mp (List.mem_filter.mp kept).1 with active | paused
  · exact Or.inl active
  · have facts := List.mem_filter.mp paused
    have kept := Bool.and_eq_true_iff.mp facts.2
    exact Or.inr ⟨facts.1, by simpa using kept.1, by simpa using kept.2⟩

private theorem slot_within_self (slot : Slot) : slot.isWithin slot = true := by
  cases slot <;> simp [Slot.isWithin]

private theorem Work.keepsTypeAtLive (w : Work) (places : List Place)
    (unique : (places.map Place.slot).Nodup) (p : Place) (visible : p ∈ places)
    (life : Lifetime) (known : life ∈ (w.publish places).lifetimes) (same : life.slot = p.slot) :
    life.kind = p.kind := by
  have present : places.any (·.slot == life.slot) = true :=
    List.any_eq_true.mpr ⟨p, visible, by simp [same]⟩
  rcases w.publishedLifetime_origin places life known with live | old
  · obtain ⟨q, held, rfl⟩ := List.mem_map.mp live
    have located := findPlace_of_mem unique held
    change q.slot = p.slot at same
    rw [same, findPlace_of_mem unique visible] at located
    exact congrArg Place.kind (Option.some.inj located).symm
  · rw [present] at old
    cases old.2.1

private theorem Work.preservesHiddenLifetime (w : Work) (places : List Place) (slot : Slot)
    (unique : (places.map Place.slot).Nodup)
    (typeMemory : w.baseline.typesRetained (w.publish places) slot)
    (layout : (w.publish places).live = places)
    (departed : ∀ owner ∈ w.departed, (∃ old ∈ w.baseline.lifetimes, old.slot = owner) ∧
      places.find? (·.slot == owner) = none) : w.ended places slot = false := by
  unfold Work.ended Place.endsSource
  apply Bool.eq_false_iff.mpr
  intro yes
  rcases Bool.or_eq_true_iff.mp yes with clear | changed
  · obtain ⟨owner, removed, inside⟩ := List.any_eq_true.mp clear
    obtain ⟨⟨old, before, address⟩, absent⟩ := departed owner removed
    have reaches : slot.isWithin old.slot = true := address ▸ inside
    obtain ⟨post, after, same, _⟩ := typeMemory.1 old before reaches
    have ownerEq : post.slot = owner := same.trans address
    rcases w.publishedLifetime_origin places post after with appears | paused
    · obtain ⟨q, visible, rfl⟩ := List.mem_map.mp appears
      have selected : (q.slot == owner) = true := beq_iff_eq.mpr ownerEq
      exact List.find?_eq_none.mp absent q visible selected
    · have ends : w.ended places post.slot = true := by
        unfold Work.ended Place.endsSource
        apply Bool.or_eq_true_iff.mpr
        exact Or.inl (List.any_eq_true.mpr ⟨owner, removed, by rw [ownerEq, slot_within_self]⟩)
      rw [ends] at paused
      cases paused.2.2
  · obtain ⟨p, visible, applies⟩ := List.any_eq_true.mp changed
    rcases Bool.or_eq_true_iff.mp applies with replaced | closed
    · have parts := Bool.and_eq_true_iff.mp replaced
      obtain ⟨old, before, beforeType⟩ := List.any_eq_true.mp parts.2
      simp only [Bool.and_eq_true, beq_iff_eq, bne_iff_ne] at beforeType
      have reaches : slot.isWithin old.slot = true := beforeType.1.1 ▸ parts.1
      obtain ⟨post, after, same, kind⟩ := typeMemory.1 old before reaches
      have presentKind := w.keepsTypeAtLive places unique p visible post after (same.trans beforeType.1.1)
      exact beforeType.2 (kind.symm.trans presentKind)
    · have parts := Bool.and_eq_true_iff.mp closed
      have below := (Bool.and_eq_true_iff.mp parts.1)
      have owns := Bool.and_eq_true_iff.mp below.1
      have inResult : p ∈ (w.publish places).live := by rwa [layout]
      have agree := typeMemory.2 p inResult (bne_iff_ne.mp owns.2) below.2
      have held : w.baseline.holdsTerminal p.slot = true := by rw [← agree, owns.1]
      simp [held] at closed

private theorem Work.preservesPausedStrategy (w : Work) (places : List Place) (slot : Slot)
    (alreadyListed : w.baseline.hasMembership slot = true) (typeMemory : w.baseline.typesRetained (w.publish places) slot)
    (layout : (w.publish places).live = places) : w.openingAt places slot = false := by
  apply Bool.eq_false_iff.mpr
  intro opened
  have targets := (Bool.and_eq_true_iff.mp opened).2
  simp only [alreadyListed, Bool.not_true, Bool.false_and, Bool.false_or] at targets
  obtain ⟨p, listed, entered⟩ := List.any_eq_true.mp targets
  simp only [Bool.and_eq_true, bne_iff_ne] at entered
  have old := List.any_eq_true.mp entered.2
  obtain ⟨life, remembered, wasTerminal⟩ := old
  have yes := Bool.and_eq_true_iff.mp wasTerminal
  have held : w.baseline.holdsTerminal p.slot = true :=
    List.any_eq_true.mpr ⟨life, remembered, Bool.and_eq_true_iff.mpr
      ⟨(Bool.and_eq_true_iff.mp yes.1).1, yes.2⟩⟩
  have inResult : p ∈ (w.publish places).live := by rwa [layout]
  have same := typeMemory.2 p inResult entered.1.1.2 entered.1.2
  cases terminal : p.output.terminal
  · simp [Place.wholeContainer, held, terminal] at same
  · simp [terminal] at entered

theorem finished_pause (F : Form) (s : State) (i : Input) (slot : Slot)
    (valid : s.Valid) (known : s.Settled F) (ordinary : i.startScope = none)
    (beforeListed : s.hasMembership slot = true)
    (stillHidden : (step F s i).state.live.find? (·.slot == slot) = none)
    (stillListed : (step F s i).state.hasMembership slot = true)
    (sameTypes : s.typesRetained (step F s i).state slot)
    (finished : (step F s i).outcome = .finished) :
    ∃ (work : Work) (last : SettlementEnd F work), settle F (s.inputWork F i) = .ok work ∧
      (step F s i).state = last.endpoint.publish (last.solved.project F) ∧
      last.endpoint.baseline = s ∧ (s.inputWork F i).Advances last.endpoint ∧
      last.endpoint.pauses (last.solved.project F) slot := by
  have refused : ¬s.refuses i = true := by
    intro h
    simp [step, h] at finished
  cases done : settle F (s.inputWork F i) with
  | error => simp [step, refused, done] at finished
  | ok work =>
    have placed : (s.inputWork F i).state.Valid := by
      rw [State.inputWork_state]
      exact s.workPlacement_valid F i valid
    obtain ⟨last, advances⟩ := settle_last_layer F _ work placed done
    let places := last.solved.project F
    have baseline : last.endpoint.baseline = s := by
      rw [advances.baseline, State.inputWork_baseline, ordinary]
      rfl
    have eq := last.endpoint_layout
    have unique := F.project_unique last.endpoint advances.valid (advances.sources (s.inputWork_sources F i valid))
    have listed := last.endpoint.publication_live F unique
    rw [eq] at unique listed
    have published : (step F s i).state = last.endpoint.publish places := by
      simp only [step, refused, Bool.false_eq_true, ite_false, done, last.committed]
      rfl
    have after : places.find? (·.slot == slot) = none := by
      change (step F s i).state.live.find? (·.slot == slot) = none at stillHidden
      rw [published, listed] at stillHidden
      exact stillHidden
    have membership : (last.endpoint.publicationStore places).hasMembership slot = true := by
      change (step F s i).state.hasMembership slot = true at stillListed
      rw [published] at stillListed
      exact State.endUnlisted_membership_subset _ _ stillListed
    have retained : last.endpoint.baseline.typesRetained (last.endpoint.publish places) slot := by
      change s.typesRetained (step F s i).state slot at sameTypes
      rw [published] at sameTypes
      unfold State.typesRetained at sameTypes ⊢
      rw [baseline]
      exact sameTypes
    have departed : ∀ owner ∈ last.endpoint.departed,
        (∃ old ∈ last.endpoint.baseline.lifetimes, old.slot = owner) ∧
          places.find? (·.slot == owner) = none := by
      intro owner removed
      obtain ⟨p, inPrior, address, absent⟩ :=
        applyDepartures_names F _ last.endpoint places owner last.departures removed
      have same := congrArg Work.baseline (applyDepartures_records F _ last.endpoint places last.departures)
      change last.endpoint.baseline = (applyInjections F places last.fired last.entries).baseline at same
      rw [← same, baseline] at inPrior
      have knownType := (Bool.and_eq_true_iff.mp (known.known p inPrior)).1
      obtain ⟨old, before, here⟩ := List.any_eq_true.mp knownType
      refine ⟨⟨old, ?_, (beq_iff_eq.mp here).trans address⟩, absent⟩
      rwa [baseline]
    exact ⟨work, last, rfl, published, baseline, advances, after,
      last.endpoint.preservesHiddenLifetime places slot unique retained listed departed, membership,
      last.endpoint.preservesPausedStrategy places slot (baseline.symm ▸ beforeListed) retained listed⟩

/-- Between two public boundaries, a hidden surviving lifetime keeps its complete memory. -/
theorem paused_unchanged (F : Form) (inputs : List Input) (i : Input) (slot : Slot)
    (ordinary : i.startScope = none)
    (beforeListed : (play F inputs).hasMembership slot = true)
    (undrawn : (play F inputs).live.find? (·.slot == slot) = none)
    (stillHidden : (step F (play F inputs) i).state.live.find? (·.slot == slot) = none)
    (stillListed : (step F (play F inputs) i).state.hasMembership slot = true)
    (sameTypes : (play F inputs).typesRetained (step F (play F inputs) i).state slot) :
    (step F (play F inputs) i).state.memoryAt slot = (play F inputs).memoryAt slot := by
  let s := play F inputs
  have valid : s.Valid := play_valid F inputs {} State.initial_valid
  change (step F s i).state.memoryAt slot = s.memoryAt slot
  cases done : (step F s i).outcome with
  | refused =>
    have refused : s.refuses i = true := by
      by_cases h : s.refuses i = true
      · exact h
      · cases calculation : settle F (s.inputWork F i) <;> simp [step, h, calculation] at done
    rw [(refused_keeps_state F s i refused).2.1]
  | failed => rw [(failure_keeps_state F s i done).1]
  | finished =>
    have opened : s.isOpen = true := by
      cases mode : s.isOpen with
      | true => rfl
      | false => simp [step, s.refuses_closed i mode (i.noLoad_of_noStart ordinary)] at done
    obtain ⟨work, last, calculation, published, baseline, advances, pauses⟩ :=
      finished_pause F s i slot valid (State.reachable_settled F inputs opened)
        ordinary beforeListed stillHidden stillListed sameTypes done
    rw [published, last.endpoint.publish_paused_unchanged _ _ pauses (baseline ▸ undrawn), baseline]

private theorem lookup_place_cells (places : List Place) (forPlace : Place → Option Cell) (slot : Slot) :
    (places.map (fun p => (p.slot, forPlace p))).lookup slot =
      (places.find? (·.slot == slot)).map forPlace := by
  induction places with
  | nil => rfl
  | cons p rest ih =>
    simp only [List.map_cons, List.find?_cons, lookup_step]
    by_cases equal : p.slot = slot
    · simp [equal]
    · have different : slot ≠ p.slot := Ne.symm equal
      have notFound : (p.slot == slot) = false := by simpa using equal
      simp [notFound, different, ih]

/-- An admitted mutation of a shown source becomes the leading entry for its slot. -/
theorem Work.captureVisibleWrite_records (before after : Work) (places : List Place) (target : Slot)
    (place : Place) (unique : (places.map Place.slot).Nodup) (visible : place ∈ places)
    (beganVisible : before.startedVisible place = true) (addresses : target.isWithin place.slot = true)
    (changed : before.state.selectedCell before.overlay place.slot place.lineage ≠
      after.state.selectedCell after.overlay place.slot place.lineage) :
    (before.captureVisibleWrite after places target).pauseCells.lookup place.slot =
      some ((after.state.selectedCell after.overlay place.slot place.lineage).map (adoptCell places place.slot)) := by
  let changedPlaces := places.filter fun p => before.startedVisible p && target.isWithin p.slot &&
    before.state.selectedCell before.overlay p.slot p.lineage !=
      after.state.selectedCell after.overlay p.slot p.lineage
  let held := fun p : Place =>
    (after.state.selectedCell after.overlay p.slot p.lineage).map (adoptCell places p.slot)
  change ((changedPlaces.map fun p => (p.slot, held p)) ++ after.pauseCells).lookup place.slot = _
  have captured : place ∈ changedPlaces := List.mem_filter.mpr
    ⟨visible, by simp [beganVisible, addresses, bne_iff_ne.mpr changed]⟩
  have distinct : (changedPlaces.map Place.slot).Nodup :=
    unique.sublist (List.filter_sublist.map Place.slot)
  rw [List.lookup_append, lookup_place_cells changedPlaces held,
    findPlace_of_mem distinct captured]
  rfl

theorem State.inputPause_lookup (s : State) (F : Form) (i : Input) (slot : Slot)
    (ordinary : i.startScope = none) (visible : s.live.find? (·.slot == slot) ≠ none) :
    (s.inputWork F i).pauseCells.lookup slot =
      some (((s.place F i).cell slot).map (adoptCell s.live slot)) := by
  unfold State.inputWork Work.captureInput State.startWork
  simp only [ordinary, Option.isSome_none, Bool.false_eq_true, ite_false, List.lookup_append]
  rw [lookup_place_cells s.live
    (fun p => ((s.placeInput F i).state.cell p.slot).map (adoptCell s.live p.slot)) slot]
  cases found : s.live.find? (·.slot == slot) with
  | none => exact (visible found).elim
  | some p =>
    have here := beq_iff_eq.mp (List.find?_some (p := fun q : Place => q.slot == slot) found)
    simp [here, State.place]

/-- Publishing a surviving departure uses the most recent admitted snapshot, including absence. -/
theorem stops_as_it_was (F : Form) (s : State) (i : Input) (slot : Slot)
    (settled : s.Settled F) (ordinary : i.startScope = none) (visible : s.live.find? (·.slot == slot) ≠ none)
    (hidden : (step F s i).state.live.find? (·.slot == slot) = none)
    (listed : (step F s i).state.hasMembership slot = true)
    (sameTypes : s.typesRetained (step F s i).state slot)
    (finished : (step F s i).outcome = .finished) :
    ∃ (work : Work) (last : SettlementEnd F work) (later : List (Slot × Option Cell)),
      settle F (s.inputWork F i) = .ok work ∧
      last.endpoint.pauseCells = later ++ (s.inputWork F i).pauseCells ∧
      (step F s i).state.memoryAt slot =
        ⟨(later.lookup slot).getD (((s.place F i).cell slot).map (adoptCell s.live slot)),
          s.lifetimes.filter (·.slot == slot), s.seeds.contains slot,
          last.endpoint.heldFormulas.filter (·.slot == slot),
          last.endpoint.heldReactions.filter (·.slot == slot)⟩ := by
  have beforeListed : s.hasMembership slot = true := by
    cases found : s.live.find? (·.slot == slot) with
    | none => exact (visible found).elim
    | some p =>
      have address := beq_iff_eq.mp (List.find?_some (p := fun place : Place => place.slot == slot) found)
      rw [← address]
      exact settled.listed p (List.mem_of_find?_eq_some found)
  obtain ⟨work, last, done, published, baseline, advances, paused⟩ :=
    finished_pause F s i slot settled.valid settled ordinary beforeListed hidden listed sameTypes finished
  obtain ⟨later, continued⟩ := advances.continuedPause
  refine ⟨work, last, later, done, continued, ?_⟩
  rw [published, last.endpoint.publish_paused_snapshot _ _ paused]
  have present : last.endpoint.baseline.live.any (·.slot == slot) = true := by
    rw [baseline]
    cases found : s.live.find? (·.slot == slot) with
    | none => exact (visible found).elim
    | some p =>
      have address : (p.slot == slot) = true := List.find?_some (p := fun place : Place => place.slot == slot) found
      exact List.any_eq_true.mpr ⟨p, List.mem_of_find?_eq_some found, address⟩
  rw [Work.pausedCell, ite_eq_left present, continued, List.lookup_append,
    s.inputPause_lookup F i slot ordinary visible, baseline]
  cases later.lookup slot <;> rfl

/-- A resumed lifetime publishes its provisional cell, with its content and stamps intact. -/
theorem resume_preserves_cell (F : Form) (w : Work) (valid : w.state.Valid) (sources : w.SourcesBounded)
    (p : Place) (visible : p ∈ w.project F) (compatible : w.state.replacementScope p.lineage = []) :
    ((w.publish (w.project F)).cell p.slot).map (fun c => (c.content, c.cause, c.wave)) =
      (w.state.cell p.slot).map (fun c => (c.content, c.cause, c.wave)) := by
  have unique := F.project_unique w valid sources
  have shape := w.publication_shape F unique
  have read := w.raw_cells_for_place F unique p visible
  unfold Work.publish
  rw [State.cell_endUnlisted, shape.2 p visible]
  change ((w.publicationStore (w.project F)).cell p.slot).map _ = _
  rw [read, State.selectedCell, compatible]
  cases w.state.cell p.slot <;> rfl

/-- An accepted load seed takes the first turn before default or formula candidates. -/
theorem accepted_seed_has_priority (F : Form) (w : Work) (places : List Place) (p : Place)
    (e : Equation) (index : Nat) (present : places.find? (·.slot == p.slot) = some p)
    (seed : w.baseline.seeds.contains p.slot = true) (source : w.source places p.slot = w.baseline.cell p.slot)
    (accepted : w.state.acceptsSource p w.overlay = true)
    (prior : w.priorFormula p (e.key.declaration, index) = none)
    (notOmitted : w.omitted.contains p.slot = false) :
    (w.isLoad = true → w.protects places p.slot = true) ∧
      (p.output.terminal = true → ∀ member ∈ eligibleDefaults F w places, member.place ≠ p) ∧
      (e.question w w p index places).shouldAsk = false := by
  refine ⟨?_, ?_, ?_⟩
  · intro loading
    simp [Work.protects, Work.keepsInitial, loading, List.contains_iff_mem.mp seed, source, present, accepted]
  · intro terminal member listed same
    have eligible := (List.mem_filter.mp listed).2
    cases rk : member.rule.kind <;> simp [rk, same, Work.defaultMayFill, accepted, terminal] at eligible
  · have absent : p.slot ∉ w.omitted := fun listed =>
      Bool.false_ne_true (notOmitted.symm.trans (List.contains_iff_mem.mpr listed))
    simp [Equation.question, Work.questionAt, FormulaQuestion.shouldAsk, FormulaQuestion.givenNothing,
      FormulaQuestion.readChanged, prior, accepted, absent, List.contains_iff_mem.mp seed]

/-- A scalar proposal is recorded once, under its allocated identity if it fills an array position. -/
theorem Work.writeScalar_records_once (w : Work) (places : List Place) (slot : Slot)
    (value : Reading) (cause : Nat) (owner : WriteOwner) :
    ∃ target, (w.writeScalar places slot value cause owner).writes =
      w.writes ++ [WriteAttempt.forTarget places slot target value owner] := by
  unfold Work.writeScalar
  dsimp only
  split
  · exact ⟨slot, rfl⟩
  · split
    · split
      · exact ⟨slot, rfl⟩
      · rename_i _ target _
        exact ⟨target, rfl⟩
    · exact ⟨_, rfl⟩

theorem dropped_writes_reported (F : Form) (s : State) (i : Input) (valid : s.Valid)
    (finished : (step F s i).outcome = .finished) :
    ∃ (work : Work) (last : SettlementEnd F work),
      settle F (s.inputWork F i) = .ok work ∧
      ∀ write, write ∈ (step F s i).dropped ↔
        ∃ attempt ∈ last.endpoint.writes, attempt.notice = write ∧
          (attempt.ignored = true ∨ ((∀ p ∈ work.state.live, attempt.holds p = false) ∧
            (work.state.hasMembership attempt.notice.slot = false ∨
              work.retainedDataWrite work.state.live attempt = false) ∧
            (attempt.shown = false ∨ work.startedVisibleAt attempt.notice.slot attempt.lineage = false ∨
              work.ended work.state.live attempt.notice.slot = true ∨
              work.state.hasMembership attempt.notice.slot = false))) := by
  by_cases refused : s.refuses i = true
  · simp [step, refused] at finished
  · cases done : settle F (s.inputWork F i) with
    | error => simp [step, refused, done] at finished
    | ok work =>
      have placed : (s.inputWork F i).state.Valid := by
        rw [State.inputWork_state]
        exact s.workPlacement_valid F i valid
      obtain ⟨last, _⟩ := settle_last_layer F _ work placed done
      have writes := congrArg Work.writes last.committed
      refine ⟨work, last, rfl, ?_⟩
      intro write
      simp only [step, refused, Bool.false_eq_true, ite_false, done, Work.droppedWrites, writes]
      rw [List.mem_map]
      apply exists_congr
      intro attempt
      rw [List.mem_filter]
      simp only [Work.retainsWrite, Bool.not_or, Bool.not_and, Bool.not_not, Bool.and_eq_true,
        Bool.or_eq_true, Bool.not_eq_true', List.any_eq_false]
      grind

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.paused_unchanged' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.paused_unchanged
/-- info: 'AutomatonModel.Engine.dropped_writes_reported' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.dropped_writes_reported
/-- info: 'AutomatonModel.Engine.accepted_seed_has_priority' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.accepted_seed_has_priority

/-- info: 'AutomatonModel.Engine.stops_as_it_was' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.stops_as_it_was


/-- info: 'AutomatonModel.Engine.Work.terminal_retires_descendant' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Work.terminal_retires_descendant
