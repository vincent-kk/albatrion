import AutomatonModel.Engine.SolveProofs
import AutomatonModel.Engine.BoundaryProofs

namespace AutomatonModel.Engine
open Shape (Slot)

private theorem oneDeparture_valid (w next : Work) (member : AttachedRule) (valid : w.state.Valid)
    (done : oneDeparture w member = .ok next) : w.Advances next := by
  unfold oneDeparture at done
  split at done
  · simp only [bind, Except.bind, pure, Except.pure] at done
    split at done
    · simp at done
    · cases done
      exact ⟨valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
  · cases done
    exact Work.Advances.refl _ valid

private theorem departures_valid (F : Form) (w next : Work) (places : List Place)
    (valid : w.state.Valid) (done : applyDepartures F w places = .ok next) :
    w.Advances next := by
  have all : ∀ (members : List AttachedRule) (start : Work), start.state.Valid →
      members.foldlM oneDeparture start = .ok next → start.Advances next := by
    intro members
    induction members with
    | nil =>
      intro start ok finished
      cases finished
      exact Work.Advances.refl _ ok
    | cons m rest ih =>
      intro start ok finished
      simp only [List.foldlM_cons] at finished
      cases found : oneDeparture start m with
      | error => simp [found, bind, Except.bind] at finished
      | ok working =>
        simp only [found, bind, Except.bind] at finished
        have one := oneDeparture_valid start working m ok found
        exact Work.Advances.trans ok one (ih working one.valid finished)
  unfold applyDepartures at done
  dsimp only at done
  split at done
  · cases done
    exact ⟨valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
  · have progress := all _ { w with departed := [] } valid done
    exact ⟨progress.valid, progress.clock, progress.claims, progress.baseline, progress.sources, progress.continuedPause, progress.history, progress.lifetimes⟩

private theorem firstDefault_valid (places : List Place) (members : List AttachedRule)
    (w tested : Work) (candidate : Option (AttachedRule × Data)) (valid : w.state.Valid)
    (h : firstDefault places members w = .ok (tested, candidate)) : w.Advances tested := by
  induction members generalizing w with
  | nil =>
    cases h
    exact Work.Advances.refl _ valid
  | cons member rest ih =>
    unfold firstDefault at h
    simp only [bind, Except.bind, pure, Except.pure] at h
    split at h
    · simp at h
    · split at h
      · cases h
        exact ⟨valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
      · have advanced := ih _ ?_ h
        · exact ⟨advanced.valid, advanced.clock, advanced.claims, advanced.baseline, advanced.sources, advanced.continuedPause, advanced.history, advanced.lifetimes⟩
        · exact valid

private theorem nextDefault_valid (F : Form) (w tested : Work) (places : List Place)
    (candidate : Option (AttachedRule × Data)) (valid : w.state.Valid)
    (h : nextDefault F w places = .ok (tested, candidate)) : w.Advances tested := by
  unfold nextDefault at h
  dsimp only at h
  split at h
  · cases h
    exact Work.Advances.refl _ valid
  split at h
  · cases h
    exact Work.Advances.refl _ valid
  split at h
  · exact firstDefault_valid _ _ _ _ _ valid h
  · simp at h

private theorem giveDefault_valid (w : Work) (places : List Place) (member : AttachedRule)
    (value : Data) (valid : w.state.Valid) : w.Advances (giveDefault w places member value) := by
  let working := { w.report (.default (member.place.slot, member.id)) with
    defaulted := (member.place.slot, member.place.pattern, member.place.kind) :: w.defaulted }
  have advanced := working.writeAnswer_valid places member.place.slot value w.state.clock
    valid (Nat.le_refl _) (.default (member.place.slot, member.id))
  unfold giveDefault Work.finishDefault
  dsimp only
  split <;> exact ⟨advanced.valid, advanced.clock, advanced.claims, advanced.baseline, advanced.sources, advanced.continuedPause, advanced.history, advanced.lifetimes⟩

theorem Work.admit_eq (w admitted : Work) (places : List Place) (members : List AttachedRule)
    (h : w.admit places members = .ok admitted) :
    admitted = { w with budget := admitted.budget, caused := [] } := by
  unfold Work.admit at h
  split at h
  · cases h; rfl
  · contradiction

theorem offerDefault_valid (F : Form) (w next : Work) (places : List Place)
    (member : AttachedRule) (value : Data) (valid : w.state.Valid)
    (h : offerDefault F w places member value = .ok next) : w.Advances next := by
  unfold offerDefault at h
  cases done : w.admit places [member] with
  | error => simp [done, bind, Except.bind] at h
  | ok admitted =>
    simp only [done, bind, Except.bind, pure, Except.pure, Except.ok.injEq] at h
    subst next
    have allocated := w.admit_eq admitted places [member] done
    have earlier : w.Advances admitted := by
      rw [allocated]
      exact ⟨valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
    have wrote := giveDefault_valid admitted places member value earlier.valid
    have all := Work.Advances.trans valid earlier wrote
    unfold Work.inheritWrite
    split <;> exact ⟨all.valid, all.clock, all.claims, all.baseline, all.sources, all.continuedPause, all.history, all.lifetimes⟩

private theorem gather_state (snapshot : Work) (places : List Place) (layer next : InjectionLayer)
    (member : AttachedRule) (h : gatherInjection snapshot places layer member = .ok next) :
    next.working.state = layer.working.state ∧ next.working.baseline = layer.working.baseline ∧
      next.working.overlay = layer.working.overlay ∧ next.working.pauseCells = layer.working.pauseCells ∧ next.working.log = layer.working.log := by
  unfold gatherInjection InjectionSnapshot.gather at h
  split at h
  · dsimp only at h
    split at h
    · cases h
      exact ⟨rfl, rfl, rfl, rfl, rfl⟩
    · simp only [bind, Except.bind, pure, Except.pure] at h
      split at h
      · simp at h
      · split at h <;> cases h <;> exact ⟨rfl, rfl, rfl, rfl, rfl⟩
  · cases h
    exact ⟨rfl, rfl, rfl, rfl, rfl⟩

private theorem collect_valid (F : Form) (w fired : Work) (places : List Place)
    (entries : List ProposedWrite) (valid : w.state.Valid)
    (h : collectInjections F places w = .ok (fired, entries)) : w.Advances fired := by
  have gather : ∀ (members : List AttachedRule) (start finish : InjectionLayer),
      members.foldlM (gatherInjection w places) start = .ok finish →
      finish.working.state = start.working.state ∧
      finish.working.baseline = start.working.baseline ∧ finish.working.overlay = start.working.overlay ∧ finish.working.pauseCells = start.working.pauseCells ∧ finish.working.log = start.working.log := by
    intro members
    induction members with
    | nil =>
      intro start finish done
      cases done
      exact ⟨rfl, rfl, rfl, rfl, rfl⟩
    | cons member rest ih =>
      intro start finish done
      simp only [List.foldlM_cons] at done
      cases found : gatherInjection w places start member with
      | error => simp [found, bind, Except.bind] at done
      | ok layer =>
        simp only [found, bind, Except.bind] at done
        have tail := ih layer finish done
        have head := gather_state _ _ _ _ _ found
        exact ⟨tail.1.trans head.1, tail.2.1.trans head.2.1, tail.2.2.1.trans head.2.2.1, tail.2.2.2.1.trans head.2.2.2.1, tail.2.2.2.2.trans head.2.2.2.2⟩
  unfold collectInjections at h
  simp only [Work.snapshot_gather] at h
  cases found : (F.injections places).foldlM (gatherInjection w places) { working := w } with
  | error => simp [found, bind, Except.bind] at h
  | ok layer =>
    simp only [found, bind, Except.bind, pure, Except.pure, Except.ok.injEq, Prod.mk.injEq] at h
    obtain ⟨eq, _⟩ := h
    subst fired
    obtain ⟨same, baseline, overlay, pauseCells_eq, logEq⟩ := gather _ _ _ found
    dsimp only at same baseline overlay pauseCells_eq
    refine ⟨?_, ?_, ?_, baseline, ?_, ⟨[], pauseCells_eq⟩, ?_, ?_⟩
    · change layer.working.state.Valid
      rw [same]
      exact valid
    · change layer.working.state.clock = w.state.clock
      exact congrArg State.clock same
    · apply ClaimFlow.of_cells
      · change layer.working.state.cells = w.state.cells
        exact congrArg State.cells same
      · change w.state.nextItem ≤ layer.working.state.nextItem
        rw [same]
        exact Nat.le_refl _
    · intro bounded
      refine ⟨?_, ?_⟩
      · intro source mem
        dsimp only at mem ⊢
        rw [overlay] at mem
        rw [same]
        exact bounded.1 source mem
      · intro entry listed cell value
        dsimp only at listed ⊢
        rw [same]
        rw [pauseCells_eq] at listed
        exact bounded.2 entry listed cell value
    · have sameCells : layer.working.state.cells = w.state.cells := congrArg State.cells same
      exact Work.ClaimHistory.of_same sameCells pauseCells_eq logEq
    · intro life member
      change life ∈ layer.working.state.lifetimes at member
      rwa [same] at member

private theorem collectLayer_valid (F : Form) (w fired : Work) (places : List Place)
    (entries : List ProposedWrite) (valid : w.state.Valid)
    (h : collectLayer F places w = .ok (fired, entries)) : w.Advances fired := by
  unfold collectLayer at h
  let members := F.firingInjections w places
  change (w.admit places members >>= _) = _ at h
  cases found : w.admit places members with
  | error => simp [found, bind, Except.bind] at h
  | ok admitted =>
    simp only [found, bind, Except.bind] at h
    have before : w.Advances admitted := by
      rw [w.admit_eq admitted places members found]
      exact ⟨valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
    exact Work.Advances.trans valid before (collect_valid F admitted fired places entries before.valid h)

theorem applyInjections_valid (F : Form) (places : List Place) (entries : List ProposedWrite) (w : Work)
    (valid : w.state.Valid) : w.Advances (applyInjections F places w entries) := by
  induction entries generalizing w with
  | nil => exact Work.Advances.refl w valid
  | cons entry rest ih =>
    let next := applyInjection F places w entry
    have writes := w.writeAnswer_valid places entry.slot entry.value w.state.clock
      valid (Nat.le_refl _) (.injection entry.rule)
    have one : w.Advances next := by
      unfold next applyInjection Work.inheritWrite
      dsimp only
      split <;> exact ⟨writes.valid, writes.clock, writes.claims, writes.baseline, writes.sources, writes.continuedPause, writes.history, writes.lifetimes⟩
    exact Work.Advances.trans valid one (ih next one.valid)

structure SettlementEnd (F : Form) (result : Work) where
  beforeSolve : Work
  solved : Work
  tested : Work
  fired : Work
  entries : List ProposedWrite
  endpoint : Work
  solution : solve F beforeSolve = .ok solved
  defaults : nextDefault F solved (solved.project F) = .ok (tested, none)
  noDeferred : tested.deferred.isEmpty = true
  injections : collectLayer F (solved.project F) tested = .ok (fired, entries)
  dry : (applyInjections F (solved.project F) fired entries).log.length = fired.log.length
  departures : applyDepartures F (applyInjections F (solved.project F) fired entries) (solved.project F) = .ok endpoint
  committed : result = { endpoint with state := endpoint.publish (solved.project F) }

private theorem settleWithin_last_layer (F : Form) (fuel : Nat) (w next : Work) (valid : w.state.Valid)
    (h : settleWithin F fuel w = .ok next) :
    ∃ last : SettlementEnd F next, w.Advances last.endpoint := by
  induction fuel generalizing w with
  | zero => simp [settleWithin] at h
  | succ fuel ih =>
    have extend : ∀ middle, w.Advances middle → settleWithin F fuel middle = .ok next →
        ∃ last : SettlementEnd F next, w.Advances last.endpoint := by
      intro middle advances done
      obtain ⟨last, flow⟩ := ih middle advances.valid done
      exact ⟨last, Work.Advances.trans valid advances flow⟩
    unfold settleWithin at h
    cases done : solve F w with
    | error => simp [done, bind, Except.bind] at h
    | ok solved =>
      simp only [done, bind, Except.bind, pure, Except.pure] at h
      have solvedFlow := solve_valid F w solved valid done
      let places := solved.project F
      cases chosen : nextDefault F solved places with
      | error => simp [places, chosen] at h
      | ok pair =>
        obtain ⟨tested, candidate⟩ := pair
        have testedFlow := nextDefault_valid F solved tested places candidate solvedFlow.valid chosen
        have flow := Work.Advances.trans valid solvedFlow testedFlow
        change (nextDefault F solved places >>= _) = .ok next at h
        simp only [chosen, bind, Except.bind] at h
        cases candidate with
        | some candidate =>
          obtain ⟨member, value⟩ := candidate
          change (offerDefault F tested places member value >>= _) = .ok next at h
          cases given : offerDefault F tested places member value with
          | error => simp [given, bind, Except.bind] at h
          | ok current =>
            simp only [given, bind, Except.bind] at h
            have advanced := Work.Advances.trans valid flow
              (offerDefault_valid F tested current places member value testedFlow.valid given)
            refine extend _ ?_ h
            exact ⟨advanced.valid, advanced.clock, advanced.claims, advanced.baseline, advanced.sources, advanced.continuedPause, advanced.history, advanced.lifetimes⟩
        | none =>
          dsimp only at h
          split at h
          · refine extend _ ?_ h
            exact ⟨flow.valid, flow.clock, flow.claims, flow.baseline, flow.sources, flow.continuedPause, flow.history, flow.lifetimes⟩
          · rename_i waiting
            change (collectLayer F places tested >>= _) = .ok next at h
            cases collected : collectLayer F places tested with
            | error => simp [collected, bind, Except.bind] at h
            | ok pair =>
              obtain ⟨fired, entries⟩ := pair
              simp only [collected, bind, Except.bind] at h
              have layer := collectLayer_valid F tested fired places entries testedFlow.valid collected
              have writes := applyInjections_valid F places entries fired layer.valid
              have applied := Work.Advances.trans valid flow (Work.Advances.trans flow.valid layer writes)
              split at h
              · change (applyDepartures F (applyInjections F places fired entries) places >>= _) = .ok next at h
                cases departed : applyDepartures F (applyInjections F places fired entries) places with
                | error => simp [departed, bind, Except.bind] at h
                | ok endpoint =>
                  simp only [departed, bind, Except.bind, Except.ok.injEq] at h
                  have stableDefaults : tested.deferred.isEmpty = true := by
                    cases empty : tested.deferred.isEmpty <;> simp [empty] at waiting ⊢
                  refine ⟨⟨w, solved, tested, fired, entries, endpoint, done, chosen, stableDefaults, collected,
                    ?_, departed, h.symm⟩, Work.Advances.trans valid applied
                      (departures_valid F _ endpoint places applied.valid departed)⟩
                  rename_i effective
                  exact beq_iff_eq.mp effective
              · refine extend _ ?_ h
                exact ⟨applied.valid, applied.clock, applied.claims, applied.baseline, applied.sources, applied.continuedPause, applied.history, applied.lifetimes⟩

theorem settle_last_layer (F : Form) (w next : Work) (valid : w.state.Valid)
    (h : settle F w = .ok next) :
    ∃ last : SettlementEnd F next, w.Advances last.endpoint :=
  settleWithin_last_layer F (F.settlementBound w) w next valid h

theorem settle_boundary (F : Form) (w next : Work) (valid : w.state.Valid)
    (h : settle F w = .ok next) :
    ∃ endpoint places, w.Advances endpoint ∧ next = { endpoint with state := endpoint.publish places } := by
  obtain ⟨last, advances⟩ := settle_last_layer F w next valid h
  exact ⟨last.endpoint, last.solved.project F, advances, last.committed⟩

theorem settle_valid (F : Form) (w next : Work) (valid : w.state.Valid)
    (baseline : w.baseline.Bounded) (sources : w.SourcesBounded)
    (h : settle F w = .ok next) : next.state.Valid := by
  obtain ⟨endpoint, places, advances, eq⟩ := settle_boundary F w next valid h
  rw [eq]
  exact endpoint.publish_valid places advances.valid (by rw [advances.baseline]; exact baseline)
    (advances.sources sources)

/-- Causality of the calculation precedes the separate endpoint policy for paused places. -/
theorem finish_advances_claims (F : Form) (w next : Work) (valid : w.state.Valid)
    (h : settle F w = .ok next) :
    ∃ (before : Work) (places : List Place), next.state = before.publish places ∧ Follows w.state before.state := by
  obtain ⟨endpoint, places, advances, eq⟩ := settle_boundary F w next valid h
  exact ⟨endpoint, places, congrArg Work.state eq, advances.claims.follows valid⟩

theorem State.inputWork_state (s : State) (F : Form) (i : Input) :
    (s.inputWork F i).state = (s.workPlacement F i).state := rfl

theorem State.inputWork_baseline (s : State) (F : Form) (i : Input) :
    (s.inputWork F i).baseline = if i.startScope.isSome then s.place F i else s := rfl

theorem State.inputWork_sources (s : State) (F : Form) (i : Input) (valid : s.Valid) :
    (s.inputWork F i).SourcesBounded := by
  refine ⟨by simp [State.inputWork], ?_⟩
  intro entry listed cell found
  have placed := (s.place_valid F i valid).bounded
  have prepared := (s.workPlacement_valid F i valid).bounded
  have advances := s.workPlacement_flow F i valid
  have date : (s.workPlacement F i).state.clock = (s.place F i).clock :=
    s.workPlacement_clock F i
  rcases List.mem_append.mp listed with before | opening
  · obtain ⟨p, _, rfl⟩ := List.mem_map.mp before
    change ((s.place F i).cell p.slot).map _ = some cell at found
    cases raw : (s.place F i).cell p.slot with
    | none => simp [raw] at found
    | some saved =>
      simp only [raw, Option.map_some, Option.some.injEq] at found
      rw [← found]
      have bounds := placed.cells _ (lookup_member raw)
      exact ⟨date.symm ▸ bounds.1, bounds.2.raise advances.allocation⟩
  · obtain ⟨slot, _, rfl⟩ := List.mem_map.mp opening
    exact prepared.cells _ (lookup_member found)

theorem step_valid (F : Form) (s : State) (i : Input) (valid : s.Valid) :
    (step F s i).state.Valid := by
  unfold step
  split
  · exact valid
  · split
    · exact valid
    · rename_i result h
      apply settle_valid _ _ result ?_ ?_ (s.inputWork_sources F i valid) h
      · rw [State.inputWork_state]
        exact s.workPlacement_valid F i valid
      · rw [State.inputWork_baseline]
        split
        · exact (s.place_valid F i valid).bounded
        · exact valid.bounded

theorem play_valid (F : Form) (inputs : List Input) (s : State) (valid : s.Valid) :
    (play F inputs s).Valid := by
  induction inputs generalizing s with
  | nil => exact valid
  | cons i inputs ih => exact ih _ (step_valid F s i valid)

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.step_valid' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.step_valid

/-- info: 'AutomatonModel.Engine.finish_advances_claims' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.finish_advances_claims
