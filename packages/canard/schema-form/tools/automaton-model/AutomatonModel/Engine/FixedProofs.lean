import AutomatonModel.Engine.ReactionProofs
import AutomatonModel.Engine.CacheProofs

namespace AutomatonModel.Engine
open Shape (Slot distinctInOrder)

structure State.Settled (F : Form) (s : State) : Prop where
  layout : F.project s = s.live
  valid : s.Valid
  compatible : ∀ p ∈ s.live, s.replacementScope p.lineage = []
  typed : ∀ p ∈ s.live, ∀ c, s.cell p.slot = some c → c.kind = some p.kind
  known : ∀ p ∈ s.live, s.wasThere p = true
  terminalKnown : ∀ p ∈ s.live, p.wholeContainer = true → s.holdsTerminal p.slot = true
  consumed : (s.startWork false).observationsCurrent F
  reactions : ∀ m ∈ F.injections s.live, (s.startWork false).injectionCurrent s.live m = true
  listed : ∀ p ∈ s.live, s.hasMembership p.slot = true

theorem SettlementEnd.endpoint_layout (last : SettlementEnd F result) :
    last.endpoint.project F = last.solved.project F := by
  rw [last.endpoint_eq]
  exact F.project_reactions _ _ _

private theorem SettlementEnd.endpoint_consumed (last : SettlementEnd F result) :
    last.endpoint.observationsCurrent F := by
  have noDeferred : last.solved.deferred.isEmpty = true := by
    have same := congrArg Work.deferred last.tested_eq
    exact (congrArg List.isEmpty same).symm ▸ last.noDeferred
  have ready := solve_observations_current F last.beforeSolve last.solved last.solution noDeferred
  have layout := last.endpoint_layout
  unfold Work.observationsCurrent at ready ⊢
  have equations : F.equations last.endpoint.state last.endpoint.overlay =
      F.equations last.solved.state last.solved.overlay := by
    rw [last.endpoint_eq]
    exact F.equations_reactions _ _ _
  rw [Array.all_eq_true] at ready ⊢
  intro index bound
  have bound' : index < (F.equations last.solved.state last.solved.overlay).size := equations ▸ bound
  have e : (F.equations last.endpoint.state last.endpoint.overlay)[index] =
      (F.equations last.solved.state last.solved.overlay)[index] := by simp [equations]
  rw [e, layout]
  generalize eq : (F.equations last.solved.state last.solved.overlay)[index] = equation
  have yes := ready index bound'
  rw [eq] at yes
  have same : equation.consumed last.endpoint (last.solved.project F) =
      equation.consumed last.solved (last.solved.project F) := by
    rw [last.endpoint_eq]
    unfold Equation.consumed
    split <;> rfl
  rw [same]
  exact yes

theorem settled_after_calculation (F : Form) (w next : Work) (valid : w.state.Valid)
    (baseline : w.baseline.Bounded) (sources : w.SourcesBounded) (h : settle F w = .ok next) :
    next.state.Settled F := by
  obtain ⟨last, progress⟩ := settle_last_layer F w next valid h
  let endState := last.endpoint.publish (last.endpoint.project F)
  have state_eq : next.state = endState := by
    have committed := congrArg Work.state last.committed
    unfold endState
    rw [last.endpoint_layout]
    exact committed
  have unique := F.project_unique last.endpoint progress.valid (progress.sources sources)
  have live := last.endpoint.publication_live F unique
  rw [state_eq]
  have layout := (last.endpoint.publication_shape F unique).1.trans live.symm
  refine ⟨layout, ?_, ?_, ?_, ?_, ?_, ?_, ?_, ?_⟩
  · exact last.endpoint.publish_valid _ progress.valid (progress.baseline.symm ▸ baseline) (progress.sources sources)
  · intro p present
    change p ∈ (last.endpoint.publish (last.endpoint.project F)).live at present
    rw [live] at present
    exact last.endpoint.published_no_replacement F unique p present
  · intro p present c found
    change p ∈ (last.endpoint.publish (last.endpoint.project F)).live at present
    rw [live] at present
    have available := (last.endpoint.publication_shape F unique).2 p present
    have cell := last.endpoint.raw_cells_for_place F unique p present
    have stored : (last.endpoint.publicationStore (last.endpoint.project F)).cell p.slot = some c := by
      change ((last.endpoint.publicationStore (last.endpoint.project F)).endUnlisted).cell p.slot = _ at found
      rw [State.cell_endUnlisted, available] at found
      exact found
    rw [stored] at cell
    cases staged : last.endpoint.state.selectedCell last.endpoint.overlay p.slot p.lineage with
    | none => rw [staged] at cell; contradiction
    | some value =>
      rw [staged] at cell
      have equal : c = adoptCell (last.endpoint.project F) p.slot value := Option.some.inj cell
      rw [equal]
      simp [adoptCell, findPlace_of_mem unique present]
  · intro p present
    change p ∈ (last.endpoint.publish (last.endpoint.project F)).live at present
    rw [live] at present
    exact last.endpoint.publication_wasThere F unique p present
  · intro p present terminal
    change p ∈ (last.endpoint.publish (last.endpoint.project F)).live at present
    rw [live] at present
    have member := (last.endpoint.publication_shape F unique).2 p present
    apply List.any_eq_true.mpr
    refine ⟨p.lifetime, ?_, by simp [Place.lifetime, terminal]⟩
    exact List.mem_filter.mpr ⟨List.mem_append_left _ (List.mem_map.mpr ⟨p, present, rfl⟩), member⟩
  · unfold Work.observationsCurrent
    change (F.equations endState).all (·.consumed (endState.startWork false)
      (F.project endState)) = true
    rw [last.endpoint.publication_equations F unique, Array.all_eq_true]
    intro index bound
    rw [(last.endpoint.publication_shape F unique).1]
    let e := (F.equations last.endpoint.state last.endpoint.overlay)[index]
    have there : e ∈ (F.equations last.endpoint.state last.endpoint.overlay).toList := by
      exact List.getElem_mem (by simpa using bound)
    rw [last.endpoint.publication_equation_consumed F unique e there]
    exact Array.all_eq_true.mp last.endpoint_consumed index bound
  · intro m present
    change m ∈ F.injections (last.endpoint.publish (last.endpoint.project F)).live at present
    change ((last.endpoint.publish (last.endpoint.project F)).startWork false).injectionCurrent
      (last.endpoint.publish (last.endpoint.project F)).live m = true
    rw [live] at present ⊢
    rw [last.endpoint.publication_injection_current F unique m present]
    rw [last.endpoint_layout] at unique present ⊢
    exact last.reactions_current unique m present
  · intro p present
    change p ∈ (last.endpoint.publish (last.endpoint.project F)).live at present
    rw [live] at present
    exact (last.endpoint.publicationStore _).endUnlisted_membership p.slot
      ((last.endpoint.publication_shape F unique).2 p present)

theorem State.Settled.subscriptionsCurrent {s : State} {F : Form} (settled : s.Settled F) :
    F.subscriptionsCurrent s = true := by
  have reactions : (F.injections s.live).all ((s.startWork false).injectionCurrent s.live) = true :=
    List.all_eq_true.mpr settled.reactions
  simp [Form.subscriptionsCurrent, settled.layout, settled.consumed, reactions]

theorem settlement_subscriptions_current (F : Form) (w next : Work)
    (valid : w.state.Valid) (baseline : w.baseline.Bounded) (sources : w.SourcesBounded)
    (finished : settle F w = .ok next) :
    F.subscriptionsCurrent next.state = true :=
  (settled_after_calculation F w next valid baseline sources finished).subscriptionsCurrent

theorem step_settled (F : Form) (s : State) (i : Input) (valid : s.Valid)
    (prior : s.isOpen = true → s.Settled F) :
    (step F s i).state.isOpen = true → (step F s i).state.Settled F := by
  by_cases refused : s.refuses i = true
  · simpa [step, refused] using prior
  · cases done : settle F (s.inputWork F i) with
    | error => simpa [step, refused, done] using prior
    | ok result =>
      intro _
      have present : (s.inputWork F i).state.Valid := by
        rw [State.inputWork_state]
        exact s.workPlacement_valid F i valid
      have baseline : (s.inputWork F i).baseline.Bounded := by
        rw [State.inputWork_baseline]
        split
        · exact (s.place_valid F i valid).bounded
        · exact valid.bounded
      simpa [step, refused, done] using
        settled_after_calculation F (s.inputWork F i) result present baseline
          (s.inputWork_sources F i valid) done

/-- Each finished step records the present inputs of its live formula and reaction rules. -/
theorem finished_consumes_current_reads (F : Form) (s : State) (i : Input) (valid : s.Valid)
    (finished : (step F s i).outcome = .finished) :
    F.subscriptionsCurrent (step F s i).state = true := by
  by_cases refused : s.refuses i = true
  · simp [step, refused] at finished
  · cases done : settle F (s.inputWork F i) with
    | error => simp [step, refused, done] at finished
    | ok result =>
      have placed : (s.inputWork F i).state.Valid := by
        rw [State.inputWork_state]
        exact s.workPlacement_valid F i valid
      have baseline : (s.inputWork F i).baseline.Bounded := by
        rw [State.inputWork_baseline]
        split
        · exact (s.place_valid F i valid).bounded
        · exact valid.bounded
      simpa [step, refused, done] using
        settlement_subscriptions_current F (s.inputWork F i) result placed baseline
          (s.inputWork_sources F i valid) done

theorem State.reachable_settled (F : Form) (inputs : List Input) (open_ : (play F inputs).isOpen = true) :
    (play F inputs).Settled F := by
  have carry : ∀ (inputs : List Input) (s : State), s.Valid →
      (s.isOpen = true → s.Settled F) → (play F inputs s).isOpen = true → (play F inputs s).Settled F := by
    intro inputs
    induction inputs with
    | nil => exact fun _ _ prior opened => prior opened
    | cons i rest ih =>
      intro s valid prior opened
      exact ih _ (step_valid F s i valid) (step_settled F s i valid prior) opened
  exact carry inputs {} State.initial_valid (by simp) open_

private theorem filterMap_congr_mem {α β : Type} (xs : List α) (f g : α → Option β)
    (same : ∀ x ∈ xs, f x = g x) : xs.filterMap f = xs.filterMap g := by
  induction xs with
  | nil => rfl
  | cons a rest ih =>
    rw [List.filterMap_cons, List.filterMap_cons, same a List.mem_cons_self]
    rw [ih (fun x mem => same x (List.mem_cons_of_mem _ mem))]

private theorem cells_from_keys (cells : List (Slot × Cell))
    (unique : (cells.map Prod.fst).Nodup) :
    (cells.map Prod.fst).filterMap (fun slot => (cells.lookup slot).map (slot, ·)) = cells := by
  induction cells with
  | nil => rfl
  | cons entry rest ih =>
    obtain ⟨k, c⟩ := entry
    have parts := List.nodup_cons.mp (show (k :: rest.map Prod.fst).Nodup from unique)
    have agree : ∀ p ∈ rest.map Prod.fst,
        (((k, c) :: rest).lookup p).map (p, ·) = (rest.lookup p).map (p, ·) := by
      intro p inside
      have neq : p ≠ k := fun eq => parts.1 (eq ▸ inside)
      simp [lookup_step, neq]
    simp only [List.map_cons, List.filterMap_cons, List.lookup_cons, BEq.rfl, Option.map_some]
    congr 1
    change ((rest.map Prod.fst).filterMap (fun p => (((k, c) :: rest).lookup p).map (p, ·))) = rest
    rw [filterMap_congr_mem _ _ _ agree, ih parts.2]

private theorem Work.publish_idle_cells (F : Form) (s : State) (settled : s.Settled F) (w : Work)
    (same : w.state.cells = s.cells) (baseline : w.baseline = s) (lifetimes : w.state.lifetimes = s.lifetimes)
    (sources : w.overlay = {}) (noDepartures : w.departed = []) (noOpenings : w.openingSeeds = []) :
    (w.publicationStore s.live).cells = s.cells ∧ (w.publish s.live).cells = s.cells := by
  let extraKeys := distinctInOrder
    ((s.cells.map Prod.fst ++ w.pauseCells.map Prod.fst).filter (!(s.cells.map Prod.fst).contains ·))
  have exactKeys : w.publicationKeys = s.cells.map Prod.fst ++ extraKeys := by
    unfold Work.publicationKeys
    rw [same, baseline, sources]
    dsimp only
    rw [distinctInOrder_eq_self _ settled.valid.1]
    simp only [List.map_nil, List.append_assoc, List.nil_append, extraKeys]
  have chosen (slot : Slot) : w.chosenCell s.live slot = s.cell slot := by
    have source : w.state.cell slot = s.cell slot := by simp [State.cell, same]
    unfold Work.chosenCell
    cases found : s.live.find? (·.slot == slot) with
    | none =>
      have noReplacement : s.live.any (fun p => slot.isWithin p.slot && s.replaces p.lifetime) = false := by
        apply List.any_eq_false.mpr
        intro p present h
        have empty := settled.compatible p present
        have bad := (Bool.and_eq_true_iff.mp h).2
        have needs : p.binding ∈ s.replacementScope p.lineage :=
          List.mem_filter.mpr ⟨List.mem_cons_self, bad⟩
        simp [empty] at needs
      have hidden : s.live.any (·.slot == slot) = false := by
        apply Bool.eq_false_iff.mpr
        intro yes
        obtain ⟨p, listed, equal⟩ := List.any_eq_true.mp yes
        have somePlace : (s.live.find? (fun q => q.slot == slot)).isSome = true :=
          List.find?_isSome.mpr ⟨p, listed, equal⟩
        simp [found] at somePlace
      have unchanged : s.live.any (fun p => (slot.isWithin p.slot && s.replaces p.lifetime) ||
          (p.ownsDataBelow slot && !s.holdsTerminal p.slot)) = false := by
        apply List.any_eq_false.mpr
        intro p present ends
        rcases Bool.or_eq_true_iff.mp ends with replaced | closed
        · have bad : s.live.any (fun p => slot.isWithin p.slot && s.replaces p.lifetime) = true :=
            List.any_eq_true.mpr ⟨p, present, replaced⟩
          rw [noReplacement] at bad
          contradiction
        · have terminal : p.wholeContainer = true := by
            exact (Bool.and_eq_true_iff.mp (Bool.and_eq_true_iff.mp
              (Bool.and_eq_true_iff.mp closed).1).1).1
          simp [settled.terminalKnown p present terminal] at closed
      simp [Work.ended, Place.endsSource, unchanged, noDepartures, baseline, Work.pausedCell, hidden, Work.openingAt, noOpenings]
    | some p =>
      have present := List.mem_of_find?_eq_some found
      have located := List.find?_some found
      have location : p.slot = slot := beq_iff_eq.mp located
      have noReplacement : w.state.replacementScope p.lineage = [] := by
        unfold State.replacementScope State.replaces
        rw [lifetimes]
        exact settled.compatible p present
      simp only [State.selectedCell, noReplacement, List.isEmpty_nil, ite_true, source]
      cases original : s.cell slot with
      | none => rfl
      | some c =>
        have held := settled.typed p present c (by rwa [location])
        unfold adoptCell
        rw [found]
        change some { c with kind := some p.kind } = some c
        cases c
        simp_all
  have raw : (w.publicationStore s.live).cells = s.cells := by
    unfold Work.publicationStore
    dsimp only
    simp only [exactKeys, chosen, List.filterMap_append]
    have extras : extraKeys.filterMap (fun slot => (s.cell slot).map (slot, ·)) = [] := by
      apply List.filterMap_eq_nil_iff.mpr
      intro key mem
      have filtered := (List.mem_filter.mp ((mem_distinctInOrder _ _).mp mem)).2
      cases stored : s.cell key with
      | none => rfl
      | some cell =>
        have seen : key ∈ s.cells.map Prod.fst := List.mem_map.mpr ⟨_, lookup_member stored, rfl⟩
        rw [List.contains_iff_mem.mpr seen, Bool.not_true] at filtered
        contradiction
    rw [extras, List.append_nil]
    exact cells_from_keys s.cells settled.valid.1
  refine ⟨raw, ?_⟩
  unfold Work.publish State.endUnlisted
  dsimp only
  rw [raw]
  apply List.filter_eq_self.mpr
  intro e member
  have sameMembers : (w.publicationStore s.live).members = s.members := by
    funext slot
    simp [State.members, State.cell, raw]
  simp only [State.hasMembership, sameMembers]
  exact (Bool.and_eq_true_iff.mp (List.all_eq_true.mp settled.valid.2 _ member)).2

private theorem nextDefault_idle (F : Form) (s : State) (settled : s.Settled F)
    (captures : List (Slot × Option Cell)) (automatic : Bool) :
    let starting := { s.startWork false with pauseCells := captures, automatic }
    nextDefault F starting s.live = .ok (starting, none) := by
  dsimp only
  have empty : eligibleDefaults F { s.startWork false with pauseCells := captures, automatic } s.live = [] := by
    unfold eligibleDefaults
    apply List.filter_eq_nil_iff.mpr
    intro m listed
    have place : m.place ∈ s.live := F.attached_place _ _ listed
    have known := settled.known m.place place
    cases m.rule.kind <;> simp [State.startWork, known]
  unfold nextDefault
  cases automatic <;> simp [empty, pure, Except.pure]

theorem settle_idle_with_snapshots (F : Form) (s : State) (settled : s.Settled F)
    (captures : List (Slot × Option Cell))
    (bounded : ({ s.startWork false with pauseCells := captures } : Work).SourcesBounded)
    (automatic : Bool := true) :
    ∃ w, settle F { s.startWork false with pauseCells := captures, automatic } = .ok w ∧ w.log = [] ∧ w.asked = [] ∧
      F.project w.state = s.live ∧ w.state.cells = s.cells ∧ w.state.out = s.out ∧
      w.state.live = s.live ∧ w.state.clock = s.clock ∧ w.state.nextItem = s.nextItem ∧
      w.state.rawSources = s.rawSources ∧ w.state.context = s.context ∧
        (s.isOpen = true → s.CacheAligned → w.state = s) := by
  let starting := { s.startWork false with pauseCells := captures, automatic }
  have current : (F.equations starting.state starting.overlay).all
      (fun e => e.isCurrent F starting starting (starting.project F)) = true := by
    have consumed := settled.consumed
    unfold Work.observationsCurrent at consumed
    rw [Array.all_eq_true] at consumed ⊢
    intro index member
    have known := consumed index member
    let equation := (F.equations starting.state starting.overlay)[index]
    change equation.consumed starting (starting.project F) = true at known
    change equation.isCurrent F starting starting (starting.project F) = true
    unfold Equation.isCurrent
    cases found : equation.formulaPlace (starting.project F) <;>
      simpa [Option.any, starting, State.startWork] using known
  have cached : (starting.stamps F).all (·.reusable (starting.stamps F)) = true := by
    apply List.all_eq_true.mpr
    intro stamp member
    exact List.contains_iff_mem.mpr member
  have renderStart : (SolveFrame.forOperation F starting).render = starting := by
    change starting.packClosures F (closingSolve F) F.hasContainerStrategy = starting
    have new : ((starting.project F).filter fun p =>
        p.wholeContainer && !s.holdsTerminal p.slot && s.wasBranch p &&
        (s.replacementScope p.lineage).isEmpty) = [] := by
      apply List.filter_eq_nil_iff.mpr
      intro p present
      rw [show starting.project F = s.live from settled.layout] at present
      cases terminal : p.wholeContainer
      · simp
      · simp [settled.terminalKnown p present terminal]
    have noEnds (p : Place) (listed : p ∈ starting.project F) (slot : Slot) :
        p.retiresPacked s slot = false := by
      rw [show starting.project F = s.live from settled.layout] at listed
      have remembered := (Bool.and_eq_true_iff.mp (settled.known p listed)).1
      have retained : s.replaces p.lifetime = false := by
        apply Bool.eq_false_iff.mpr
        intro replaced
        have bad : p.binding ∈ s.replacementScope p.lineage :=
          List.mem_filter.mpr ⟨List.mem_cons_self, replaced⟩
        rw [settled.compatible p listed] at bad
        contradiction
      unfold Place.retiresPacked Place.endsSource Place.ownsDataBelow
      cases terminal : p.wholeContainer
      · simp [retained, remembered]
      · simp [retained, remembered, settled.terminalKnown p listed terminal]
    have noOld : (s.packedSources.filter (fun packed =>
        (starting.project F).any (·.retiresPacked s packed.slot))) = [] := by
      apply List.filter_eq_nil_iff.mpr
      intro record _ ended
      obtain ⟨p, listed, yes⟩ := List.any_eq_true.mp ended
      rw [noEnds p listed] at yes
      contradiction
    unfold Work.packClosures
    change { starting with overlay := _, closureFailure := _ } = starting
    simp only [show ({ starting with overlay := { starting.overlay with packs := [], endedPacks := [] } } : Work) = starting by rfl]
    simp only [show starting.baseline = s by rfl, show starting.state = s by rfl]
    by_cases candidates : (F.hasContainerStrategy || !s.packedSources.isEmpty) = true
    · simp only [candidates, ite_true, new, noOld, List.filter_nil, List.isEmpty_nil, List.map_nil]
      rfl
    · have empty : (s.packedSources.filter (fun _ => false)) = [] :=
        List.filter_eq_nil_iff.mpr (by simp)
      simp only [candidates, Bool.false_eq_true, ite_false, List.filter_nil, List.any_nil, empty,
        List.isEmpty_nil, ite_true, List.map_nil]
      rfl
  have ready : solveLayout F (solveBudget F starting) (SolveFrame.forOperation F starting) = .ok starting := by
    have enough : 0 < solveBudget F starting := by
      unfold solveBudget
      exact Nat.mul_pos (Nat.mul_pos (Nat.succ_pos _) (Nat.succ_pos _)) (Nat.succ_pos _)
    cases h : solveBudget F starting with
    | zero => omega
    | succ fuel =>
      have allReady : (F.equations starting.state starting.overlay).all
          ((SolveFrame.forOperation F starting).equationReady F starting (starting.project F)) = true := by
        apply Array.all_eq_true.mpr
        intro index member
        have past := Array.all_eq_true.mp current index member
        change (((F.equations starting.state starting.overlay)[index]).isCurrent F starting starting
          (starting.project F) && true) = true
        simp [past]
      unfold solveLayout
      simp only [renderStart]
      change (if (F.equations starting.state starting.overlay).all
          ((SolveFrame.forOperation F starting).equationReady F starting (starting.project F)) &&
          (starting.stamps F).all (·.reusable (starting.stamps F))
        then (if true then Except.ok starting else _) else _) = (Except.ok starting : Except FailureCause Work)
      simp [allReady, cached]
  have inherited : starting.inheritSolved (starting.project F) = starting := by
    have empty : ((starting.project F).filter fun p => !s.wasThere p) = [] := by
      apply List.filter_eq_nil_iff.mpr
      intro p member
      rw [show starting.project F = s.live from settled.layout] at member
      simp [settled.known p member]
    unfold Work.inheritSolved
    change { starting with
      budget := List.foldl _ starting.budget ((starting.project F).filter fun p => !s.wasThere p)
    } = starting
    rw [empty]
    rfl
  have solvable : solve F starting = .ok starting := by
    unfold solve
    rw [ready]
    have captured : starting.captureSolved (starting.project F) = starting := by
      unfold Work.captureSolved
      simp [starting, State.startWork]
    change Except.ok ((starting.captureSolved (starting.project F)).inheritSolved (starting.project F)) = _
    rw [captured, inherited]
  have injections := collectInjections_idle F starting s.live settled.reactions
  let fired := { starting with
    state := { s with reactions := updateReactions s.reactions (starting.injectionObservations s.live (F.injections s.live) false) }
    scopedReactions := updateReactions starting.scopedReactions (starting.injectionObservations s.live (F.injections s.live) true)
    pauseReactions := updateReactions starting.pauseReactions
      (((F.injections s.live).filter fun member => starting.startedVisible (AttachedRule.place member)).map (starting.injectionMemo s.live)) }
  have layer : collectLayer F s.live starting = .ok (fired, []) := by
    have empty : (F.injections s.live).filter (!starting.injectionCurrent s.live ·) = [] := by
      apply List.filter_eq_nil_iff.mpr
      intro member listed
      simp [show starting.injectionCurrent s.live member = true from settled.reactions member listed]
    have firing : F.firingInjections starting s.live = [] := by
      have mode : starting.automatic = automatic := rfl
      simp only [Form.firingInjections, mode, empty, ite_self]
    unfold collectLayer
    rw [firing]
    exact injections
  have departures : applyDepartures F fired s.live = .ok fired := by
    have none : s.live.filter (fun p =>
        !s.live.any (·.slot == p.slot) && !({ fired with departed := [] } : Work).ended s.live p.slot && fired.state.hasMembership p.slot) = [] := by
      apply List.filter_eq_nil_iff.mpr
      intro p member
      have yes : s.live.any (fun x => x.slot == p.slot) = true :=
        List.any_eq_true.mpr ⟨p, member, by simp⟩
      simp [yes]
    have stopped : (fired.isLoad || !fired.automatic) = !automatic := rfl
    unfold applyDepartures
    rw [stopped]
    change (if !automatic then .ok fired else
      (F.attachedRules (s.live.filter (fun p =>
        !s.live.any (·.slot == p.slot) && !({ fired with departed := [] } : Work).ended s.live p.slot &&
          fired.state.hasMembership p.slot))).foldlM oneDeparture fired) = .ok fired
    rw [none]
    have noRules : F.attachedRules [] = [] := by
      unfold Form.attachedRules
      simp only [List.flatMap_nil]
      generalize F.declarations.zipIdx = declarations
      induction declarations <;> simp_all [List.flatMap_cons]
    simp [noRules, pure, Except.pure]
  have shape : fired.project F = s.live := (F.project_reactions _ _ _).trans settled.layout
  have uniq : ((fired.project F).map Place.slot).Nodup :=
    F.project_unique fired settled.valid bounded
  have output := (fired.publication_shape F uniq).1
  let result := { fired with state := fired.publish s.live }
  have idleCells := fired.publish_idle_cells F s settled rfl rfl rfl rfl rfl rfl
  refine ⟨result, ?_, rfl, rfl, ?_, idleCells.2, ?_, ?_, ?_, ?_, rfl, rfl, ?_⟩
  · change settleWithin F (F.settlementBound starting) starting = .ok result
    have positive : 0 < F.settlementBound starting := by
      unfold Form.settlementBound
      apply Nat.mul_pos (Nat.succ_pos _)
      apply Nat.pow_pos
      omega
    cases amount : F.settlementBound starting with
    | zero => omega
    | succ fuel =>
      unfold settleWithin
      change (solve F starting >>= _) = .ok result
      rw [solvable]
      simp only [bind, Except.bind]
      have startLayout : starting.project F = s.live := settled.layout
      rw [startLayout]
      change (nextDefault F starting s.live >>= _) = .ok result
      rw [nextDefault_idle F s settled captures automatic]
      change (collectLayer F s.live starting >>= _) = .ok result
      rw [layer]
      change (applyDepartures F fired s.live >>= _) = .ok result
      rw [departures]
      rfl
  · change F.project (fired.publish s.live) = s.live
    simpa only [shape] using output
  · have publishedLayout := fired.publication_live F uniq
    have publishedOutput := fired.publication_outputs F uniq
    rw [shape] at publishedLayout publishedOutput
    change (fired.publish s.live).out = s.out
    unfold State.out
    rw [publishedLayout, publishedOutput]
    rfl
  · simpa only [result, shape] using fired.publication_live F uniq
  · change max s.clock s.clock = s.clock
    exact Nat.max_self _
  · change max s.nextItem s.nextItem = s.nextItem
    exact Nat.max_self _
  · intro opened cache
    have readyReactions (member : AttachedRule) (listed : member ∈ F.injections s.live) :
        Memo.alreadyRecorded s.reactions (starting.injectionMemo s.live member) = true := by
      have place := F.injection_place s.live member listed
      have old := settled.reactions member listed
      unfold Work.injectionCurrent InjectionSnapshot.current Work.oldReaction at old
      change ((if (s.replacementScope member.place.lineage).isEmpty
        then s.reactions else []).find? (·.matches member.place member.id)).any _ = true at old
      simp only [settled.compatible _ place, List.isEmpty_nil, ite_true] at old
      exact Memo.forPlace_recorded _ _ _ _ old
    have activeRecorded : (starting.injectionObservations s.live (F.injections s.live) false).all
        (Memo.alreadyRecorded s.reactions) = true := by
      apply List.all_eq_true.mpr
      intro memo stored
      obtain ⟨member, belongs, rfl⟩ := List.mem_map.mp stored
      exact readyReactions member (List.mem_filter.mp belongs).1
    have pauseRecorded : ((F.injections s.live).filter (fun member => starting.startedVisible member.place)
        |>.map (starting.injectionMemo s.live)).all (Memo.alreadyRecorded s.reactions) = true := by
      apply List.all_eq_true.mpr
      intro memo stored
      obtain ⟨member, belongs, rfl⟩ := List.mem_map.mp stored
      exact readyReactions member (List.mem_filter.mp belongs).1
    have scopesEmpty : starting.injectionObservations s.live (F.injections s.live) true = [] := by
      unfold Work.injectionObservations InjectionSnapshot.observations
      simp only [List.map_eq_nil_iff]
      apply List.filter_eq_nil_iff.mpr
      intro member listed
      have compatible := settled.compatible _ (F.injection_place s.live member listed)
      simp [Work.injectionSnapshot, starting, State.startWork, compatible]
    have liveReactions : fired.state.reactions = s.reactions := by
      simp only [fired, updateReactions, activeRecorded, ite_true]
    have pausedReactions : fired.pauseReactions = s.reactions := by
      change updateReactions s.reactions _ = s.reactions
      simp only [updateReactions, pauseRecorded, ite_true]
    have noScoped : fired.scopedReactions = [] := by
      change updateReactions [] (starting.injectionObservations s.live (F.injections s.live) true) = []
      rw [scopesEmpty]
      rfl
    have noEnd (slot : Slot) : fired.ended s.live slot = false := by
      have unchanged : s.live.any (fun p => (slot.isWithin p.slot && s.replaces p.lifetime) ||
          (p.ownsDataBelow slot && !s.holdsTerminal p.slot)) = false := by
        apply List.any_eq_false.mpr
        intro p listed h
        rcases Bool.or_eq_true_iff.mp h with replaced | closed
        · have awful := (Bool.and_eq_true_iff.mp replaced).2
          have included : p.binding ∈ s.replacementScope p.lineage :=
            List.mem_filter.mpr ⟨List.mem_cons_self, awful⟩
          rw [settled.compatible p listed] at included
          contradiction
        · have terminal : p.wholeContainer = true :=
            (Bool.and_eq_true_iff.mp (Bool.and_eq_true_iff.mp
              (Bool.and_eq_true_iff.mp closed).1).1).1
          simp [settled.terminalKnown p listed terminal] at closed
      exact unchanged
    have pausedFormulas : fired.heldFormulas = s.memos := by
      simp only [Work.heldFormulas, fired, starting, State.startWork, List.contains_nil,
        Bool.false_and, Bool.not_false, Bool.and_true]
      exact cache.formulas.symm
    have savedReactions : fired.heldReactions = s.reactions := by
      unfold Work.heldReactions
      rw [pausedReactions]
      exact cache.handlers.symm
    have store : fired.publicationStore s.live = s := by
      apply State.sameFields
      · change max s.clock s.clock = s.clock
        exact Nat.max_self _
      · change max s.nextItem s.nextItem = s.nextItem
        exact Nat.max_self _
      · rfl
      · exact idleCells.1
      · rfl
      · rfl
      · change s.live.map Place.lifetime ++ s.lifetimes.filter
          (fun old => !shownAt s.live old.slot && !fired.ended s.live old.slot) = s.lifetimes
        simp only [noEnd, Bool.not_false, Bool.and_true]
        exact cache.appearances.symm
      · change (s.seeds ++ ([] : List Slot).filter (fired.openingAt s.live)).filter
          (fun slot => !shownAt s.live slot && !fired.ended s.live slot) = s.seeds
        simp only [List.filter_nil, List.append_nil, noEnd, Bool.not_false, Bool.and_true]
        apply List.filter_eq_self.mpr
        intro key mem
        simp [cache.seedsHidden key mem]
      · change fired.publishedMemos s.live fired.heldFormulas s.memos [] = s.memos
        rw [pausedFormulas]
        exact fired.publishedMemos_idle _ _ settled.compatible noEnd cache.formulas
      · rfl
      · change fired.publishedMemos s.live fired.heldReactions fired.state.reactions fired.scopedReactions = s.reactions
        rw [savedReactions, liveReactions, noScoped]
        exact fired.publishedMemos_idle _ _ settled.compatible noEnd cache.handlers
      · exact opened.symm
      · rfl
      · have orders : (fired.publicationStore s.live).members = s.members := by
          funext slot
          simp only [State.members, State.cell, idleCells.1]
        change ((s.originals.lookup .root).map (Slot.root, ·)).toList ++ s.originals.filter
          (fun entry => entry.1 != .root && (fired.publicationStore s.live).hasMembership entry.1) = s.originals
        simp only [State.hasMembership, orders]
        exact s.publishedOriginals_idle cache
    change (fired.publicationStore s.live).endUnlisted = s
    rw [store]
    exact s.endUnlisted_of_cache settled.valid cache

theorem settle_idle_output (F : Form) (s : State) (settled : s.Settled F) :
    ∃ w, settle F (s.startWork false) = .ok w ∧ w.log = [] ∧ w.asked = [] ∧
      F.project w.state = s.live ∧ w.state.cells = s.cells ∧ w.state.out = s.out := by
  obtain ⟨w, done, log, asked, layout, cells, out, _⟩ :=
    settle_idle_with_snapshots F s settled [] (by simp [Work.SourcesBounded, State.startWork])
  exact ⟨w, done, log, asked, layout, cells, out⟩

theorem settle_idle (F : Form) (s : State) (settled : s.Settled F) :
    ∃ w, settle F (s.startWork false) = .ok w ∧ w.log = [] ∧ w.asked = [] ∧
      F.project w.state = s.live ∧ w.state.cells = s.cells := by
  obtain ⟨w, done, empty, quiet, shape, cells, _⟩ := settle_idle_output F s settled
  exact ⟨w, done, empty, quiet, shape, cells⟩

/-- Replaying settlement with no placed input leaves a reachable open solution unchanged. -/
theorem settled_is_fixed (F : Form) (inputs : List Input) (_wf : F.WellFormed) (opened : (play F inputs).isOpen = true) :
    ∃ w, settle F ((play F inputs).startWork false) = .ok w ∧ w.log = [] ∧ w.asked = [] ∧
      F.project w.state = (play F inputs).live ∧ w.state.cells = (play F inputs).cells :=
  settle_idle F (play F inputs) (State.reachable_settled F inputs opened)

theorem settled_output_is_fixed (F : Form) (inputs : List Input) (_wf : F.WellFormed)
    (opened : (play F inputs).isOpen = true) :
    ∃ w, settle F ((play F inputs).startWork false) = .ok w ∧ w.log = [] ∧ w.asked = [] ∧
      F.project w.state = (play F inputs).live ∧ w.state.cells = (play F inputs).cells ∧
      w.state.out = (play F inputs).out :=
  settle_idle_output F (play F inputs) (State.reachable_settled F inputs opened)

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.settled_is_fixed' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.settled_is_fixed
/-- info: 'AutomatonModel.Engine.settlement_subscriptions_current' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.settlement_subscriptions_current

/-- info: 'AutomatonModel.Engine.finished_consumes_current_reads' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.finished_consumes_current_reads

/-- info: 'AutomatonModel.Engine.settled_output_is_fixed' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.settled_output_is_fixed
