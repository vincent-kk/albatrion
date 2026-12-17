import AutomatonModel.Engine.RuleWriteProofs
import AutomatonModel.Engine.TransitionProofs
import AutomatonModel.Engine.ScopedProofs
import AutomatonModel.Engine.QuietClaimProofs

namespace AutomatonModel.Engine
open Shape (Slot)

theorem Work.writeScalar_valid (w : Work) (places : List Place) (slot : Slot) (value : Reading)
    (cause : Nat) (valid : w.state.Valid) (date : cause ≤ w.state.clock) (owner : WriteOwner := .input) :
    w.Advances (w.writeScalar places slot value cause owner) := by
  unfold Work.writeScalar
  dsimp only
  split
  · exact ⟨valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
  · split
    · split
      · exact ⟨valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
      · rename_i filled target found
        have bounds := w.state.fill_bounds slot cause w.wave valid.bounded date filled target found
        have filledDate : cause ≤ filled.clock := bounds.2.1 ▸ date
        have clock := (State.claim_clock filled target (.scalar value) cause w.wave).trans bounds.2.1
        have flow := ClaimFlow.trans valid
          (w.state.fill_claimFlow slot cause w.wave valid date filled target found)
          (scalar_claimFlow filled target value cause w.wave)
        let installed := { w with
          state := (filled.claim target (.scalar value) cause w.wave).endUnlisted
          writes := w.writes ++ [WriteAttempt.forTarget places slot target value owner]
          wholeWrites := target :: w.wholeWrites
          log := w.log ++ [Claimed.mk target value cause w.wave] }
        have installedValid : installed.state.Valid :=
          State.endUnlisted_valid _ (filled.claim_bounded bounds.1 target _ cause w.wave filledDate trivial)
        let capture := w.captureVisibleWrite installed places target
        change w.Advances capture
        refine ⟨installedValid, clock, flow, rfl, ?_, ⟨_, rfl⟩, ?_, ?_⟩
        · intro scopes
          apply w.captureVisibleWrite_bounds installed places target installedValid
          refine ⟨?_, ?_⟩
          · intro source mem
            exact ⟨clock.symm ▸ (scopes.1 source mem).1, (scopes.1 source mem).2.raise flow.allocation⟩
          · intro entry listed cell found
            have fits := scopes.2 entry listed cell found
            exact ⟨clock.symm ▸ fits.1, fits.2.raise flow.allocation⟩
        · refine ⟨[Claimed.mk target value cause w.wave], rfl, ?_⟩
          intro key avoids listed
          have separate := Bool.or_eq_false_iff.mp (avoids _ (List.mem_append_right _ List.mem_cons_self))
          have quietFill := w.state.fill_quiet filled slot target key cause w.wave valid.bounded found separate.2 listed
          have quietClaim := filled.claim_quiet target key (.scalar value) cause w.wave separate.1 quietFill.1
          refine ⟨?_, ?_, w.captureVisibleWrite_outside installed places target key separate.2⟩
          · exact by
              change ((filled.claim target (.scalar value) cause w.wave).endUnlisted).hasMembership key = true
              exact State.endUnlisted_membership _ _ quietClaim.1
          · change ((filled.claim target (.scalar value) cause w.wave).endUnlisted).cell key = _
            rw [State.cell_endUnlisted, quietClaim.1]
            exact quietClaim.2.trans quietFill.2
        · intro life kept
          have records := w.state.fill_keeps_lifetimes slot cause w.wave filled target found
          rw [← records, ← filled.claim_keeps_lifetimes target (.scalar value) cause w.wave]
          exact (List.mem_filter.mp kept).1
    · let working := { w with writes := w.writes ++ [WriteAttempt.forTarget places slot slot value owner] }
      let lineage := Work.writeLineage places slot
      let started := working.startContainers (lineage.filter (·.slot != slot)) cause
      have prepared := working.startContainers_valid (lineage.filter (·.slot != slot)) cause valid date
      have prepares : w.Advances started :=
        ⟨prepared.valid, prepared.clock, prepared.claims, prepared.baseline, prepared.sources, prepared.continuedPause, prepared.history, prepared.lifetimes⟩
      let filled := started.fillInScope places slot cause
      have materialized := started.fillInScope_valid places slot cause prepares.valid (prepares.clock ▸ date)
      have prefill := Work.Advances.trans valid prepares materialized
      have entry := filled.1.stageSource_valid (w.state.replacementScope lineage) filled.2 (.scalar value) cause
        prefill.valid (prefill.clock ▸ date) trivial
      have done := Work.Advances.trans valid prefill entry
      let installed := { filled.1.stageSource (w.state.replacementScope lineage) filled.2
        (.scalar value) cause with
        writes := w.writes ++ [WriteAttempt.forTarget places slot filled.2 value owner]
        wholeWrites := filled.2 :: w.wholeWrites
        log := w.log ++ [Claimed.mk filled.2 value cause w.wave] }
      let capture := w.captureVisibleWrite installed places filled.2
      change w.Advances capture
      have prior := working.startContainers_keeps_sources (lineage.filter (·.slot != slot)) cause
      have grew := started.fillInScope_keeps_sources places slot cause
      have same : installed.state.cells = w.state.cells :=
        grew.1.trans (congrArg State.cells prior.1)
      have samePause : installed.pauseCells = w.pauseCells := grew.2.trans prior.2
      refine ⟨done.valid, done.clock, done.claims, done.baseline, ?_, ⟨_, by
        unfold capture Work.captureVisibleWrite
        dsimp only
        rw [samePause]⟩, ?_, done.lifetimes⟩
      · intro scopes
        exact w.captureVisibleWrite_bounds installed places filled.2 done.valid (done.sources scopes)
      · refine ⟨[Claimed.mk filled.2 value cause w.wave], rfl, ?_⟩
        intro key avoids listed
        have separate := Bool.or_eq_false_iff.mp (avoids _ (List.mem_append_right _ List.mem_cons_self))
        have raw : ∀ k, installed.state.cell k = w.state.cell k := by intro k; simp [State.cell, same]
        have orders : installed.state.members = w.state.members :=
          funext (fun k => State.members_eq_of_content (congrArg (Option.map Cell.content) (raw k)))
        refine ⟨?_, raw key, ?_⟩
        · change installed.state.hasMembership key = true
          simpa only [State.hasMembership, orders] using listed
        · rw [Work.captureVisibleWrite_outside _ _ _ _ _ separate.2, samePause]

theorem Work.writeAnswerAt_valid (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (cause : Nat) (valid : w.state.Valid) (date : cause ≤ w.state.clock) (owner : WriteOwner) :
    w.Advances (w.writeAnswerAt places slot value cause owner) := by
  by_cases closed : places.any (·.ownsDataBelow slot) = true
  · simpa only [Work.writeAnswerAt, ite_eq_left closed] using (Work.Advances.refl w valid)
  · cases value <;> simp only [Work.writeAnswerAt, ite_eq_right closed]
    all_goals first
    | exact w.writeWholeAnswer_valid places slot _ cause valid date owner
    | split
      · exact w.writeWholeAnswer_valid places slot _ cause valid date owner
      · exact w.writeScalar_valid places slot _ cause valid date owner


theorem Work.writeAnswer_valid (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (cause : Nat) (valid : w.state.Valid) (date : cause ≤ w.state.clock) (owner : WriteOwner) :
    w.Advances (w.writeAnswer places slot value cause owner) := by
  have visit (parts : List (Slot × Data)) (start : Work) (startValid : start.state.Valid)
      (startDate : cause ≤ start.state.clock) :
      start.Advances (parts.foldl (fun next (target, part) =>
        next.writeAnswerAt places target part cause owner) start) := by
    induction parts generalizing start with
    | nil => exact Work.Advances.refl start startValid
    | cons head rest ih =>
      let next := start.writeAnswerAt places head.1 head.2 cause owner
      have first : start.Advances next :=
        start.writeAnswerAt_valid places head.1 head.2 cause startValid startDate owner
      exact Work.Advances.trans startValid first (ih next first.valid (by rw [first.clock]; exact startDate))
  exact visit _ w valid date

private theorem Work.Advances.finishFormula {before working updated : Work}
    (done : before.Advances updated) : before.Advances (working.finishFormula updated) := by
  unfold Work.finishFormula
  split
  · exact ⟨done.valid, done.clock, done.claims, done.baseline, done.sources, done.continuedPause, done.history, done.lifetimes⟩
  · exact done

private theorem applyFormula_valid (w : Work) (places : List Place) (p : Place)
    (q : { q : FormulaQuestion // q.hasReason }) (answer : RuleAnswer) (target : Slot)
    (valid : w.state.Valid) (ranked : Bool) :
    w.Advances (w.applyFormula places p q answer target ranked) := by
  let recorded := (w.report (.formula q)).rememberFormula p q.val.id.2 q.val.seen ranked
  have remembered := Work.rememberFormula_valid (w.report (.formula q)) p q.val.id.2 q.val.seen valid ranked
  have recordedAdvance : w.Advances recorded :=
    ⟨remembered.valid, remembered.clock, remembered.claims, remembered.baseline, remembered.sources, remembered.continuedPause, remembered.history, remembered.lifetimes⟩
  cases answer with
  | keep => exact recordedAdvance
  | set reading =>
    cases reading with
    | none => exact recordedAdvance
    | some value =>
      have write := recorded.writeAnswer_valid places target value w.state.clock
        recordedAdvance.valid (recordedAdvance.clock ▸ Nat.le_refl w.state.clock) (.formula q.val.id)
      have result := Work.Advances.trans valid recordedAdvance write
      exact result.finishFormula

theorem FormulaRegister.install_valid (r : FormulaRegister) (w : Work) (valid : w.state.Valid) :
    w.Advances (r.install w) := by
  unfold FormulaRegister.install
  split
  · exact ⟨valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
  · exact w.rememberFormula_valid _ _ _ valid r.ranked
  · exact applyFormula_valid _ _ _ _ _ _ valid r.ranked

theorem SolveFrame.render_valid (frame : SolveFrame) (valid : frame.held.state.Valid) :
    frame.held.Advances frame.render := by
  have fold : ∀ (registers : List FormulaRegister) (w : Work), w.state.Valid →
      w.Advances (registers.foldl FormulaRegister.install w) := by
    intro registers
    induction registers with
    | nil => exact fun w ok => Work.Advances.refl w ok
    | cons r rest ih =>
      intro w ok
      have head := r.install_valid w ok
      exact Work.Advances.trans ok head (ih (r.install w) head.valid)
  let start := { frame.held with state := { frame.held.state with gates := frame.gates } }
  have head : frame.held.Advances start := ⟨valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
  let installed := frame.formulas.foldl FormulaRegister.install start
  have changes := Work.Advances.trans valid head (fold frame.formulas start head.valid)
  have packed : installed.Advances (installed.packClosures frame.form frame.solveBranches frame.mayClose) := by
    exact ⟨changes.valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩,
      Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩
  exact Work.Advances.trans valid changes packed

@[simp] theorem SolveFrame.setFormula_held (frame : SolveFrame) (key : EquationKey)
    (next : Option FormulaRegister) : (frame.setFormula key next).held = frame.held := by
  unfold SolveFrame.setFormula; dsimp only; split <;> rfl

@[simp] theorem SolveFrame.setGate_held (frame : SolveFrame) (key : EquationKey)
    (next : Option GateMemo) : (frame.setGate key next).held = frame.held := by
  unfold SolveFrame.setGate; dsimp only; split <;> rfl

theorem SolveFrame.charge_held (frame next : SolveFrame) (cyclic : Bool) (key : EquationKey)
    (seen : List Reading) (limit : Nat) (h : frame.charge cyclic key seen limit = .ok next) :
    next.held = frame.held := by
  unfold SolveFrame.charge at h
  dsimp only at h
  split at h
  · cases h; rfl
  · split at h
    · cases h; rfl
    · split at h
      · contradiction
      · cases h; rfl

theorem Equation.propose_held (e : Equation) (F : Form) (cyclic : Bool) (frame next : SolveFrame)
    (h : e.propose F cyclic frame = .ok next) : next.held = frame.held := by
  unfold Equation.propose at h
  simp only [bind, Except.bind, pure, Except.pure] at h
  split at h
  · contradiction
  split at h
  · split at h
    · cases h; simp
    · split at h
      · contradiction
      · rename_i charged charge
        have same := frame.charge_held charged _ _ _ _ charge
        split at h
        · contradiction
        · cases h; simpa using same
  · split at h
    · cases h; simp
    · split at h
      · contradiction
      · rename_i charged charge
        have same := frame.charge_held charged _ _ _ _ charge
        split at h
        · cases h; simpa using same
        · split at h
          · split at h
            · cases h; simpa using same
            · split at h
              · contradiction
              · cases h; simpa using same
          · split at h <;> cases h <;> simpa using same
  · cases h; rfl

private theorem proposals_held (F : Form) (cyclic : Bool) (members : List Equation)
    (frame next : SolveFrame) (h : members.foldlM (fun w e => e.propose F cyclic w) frame = .ok next) :
    next.held = frame.held := by
  induction members generalizing frame with
  | nil => cases h; rfl
  | cons e rest ih =>
    simp only [List.foldlM_cons, bind, Except.bind] at h
    cases found : e.propose F cyclic frame with
    | error => simp [found] at h
    | ok middle =>
      simp only [found] at h
      exact (ih middle h).trans (e.propose_held F cyclic frame middle found)

private theorem sweep_held (F : Form) (members : List Equation) (fuel : Nat) (frame next : SolveFrame)
    (h : sweep F members fuel frame = .ok next) : next.held = frame.held := by
  induction fuel generalizing frame with
  | zero => simp [sweep] at h
  | succ fuel ih =>
    unfold sweep at h
    cases found : members.foldlM (fun w e => e.propose F true w) frame with
    | error => simp [found, bind, Except.bind] at h
    | ok middle =>
      simp only [found, bind, Except.bind, pure, Except.pure] at h
      have same := proposals_held F true members frame middle found
      split at h
      · cases h; exact same
      · exact (ih middle h).trans same

theorem component_held (F : Form) (equations : Array Equation) (deps : Array (List Nat))
    (frame next : SolveFrame) (group : List Nat)
    (h : solveComponent F equations deps frame group = .ok next) : next.held = frame.held := by
  unfold solveComponent at h
  dsimp only at h
  split at h
  · have same := sweep_held _ _ _ _ _ h
    exact same
  · exact proposals_held _ _ _ _ _ h

theorem solveLayout_result (F : Form) (fuel : Nat) (frame : SolveFrame) (next : Work)
    (h : solveLayout F fuel frame = .ok next) :
    ∃ final : SolveFrame, final.held = frame.held ∧ next = final.render ∧
      (F.equations next.state next.overlay).all (final.equationReady F next (next.project F)) = true := by
  induction fuel generalizing frame with
  | zero => simp [solveLayout] at h
  | succ fuel ih =>
    unfold solveLayout at h
    dsimp only at h
    split at h
    · contradiction
    split at h
    · rename_i ready
      split at h
      · cases h
        exact ⟨frame, rfl, rfl, (Bool.and_eq_true_iff.mp ready).1⟩
      · obtain ⟨final, same, rendered, current⟩ := ih _ h
        exact ⟨final, same, rendered, current⟩
    · split at h
      · split at h
        · simp only [bind, Except.bind] at h
          split at h
          · contradiction
          · rename_i middle done
            have same := component_held _ _ _ _ _ _ done
            obtain ⟨final, held, rendered, current⟩ := ih _ h
            refine ⟨final, held.trans ?_, rendered, current⟩
            split <;> exact same
        · contradiction
      · contradiction

theorem solve_valid (F : Form) (w next : Work) (valid : w.state.Valid) (h : solve F w = .ok next) :
    w.Advances next := by
  unfold solve at h
  cases found : solveLayout F (solveBudget F w) (SolveFrame.forOperation F w) with
  | error => simp [found, Except.map] at h
  | ok solved =>
    simp only [found, Except.map, Except.ok.injEq] at h
    subst next
    obtain ⟨final, held, rfl, _⟩ := solveLayout_result _ _ _ _ found
    have result := final.render_valid (show final.held.state.Valid from by rw [held]; exact valid)
    rw [held] at result
    let before := final.render
    let places := before.project F
    let captured := before.captureSolved places
    have keeps : before.Advances captured := by
      refine ⟨result.valid, rfl, ClaimFlow.refl _, rfl, ?_, ⟨_, rfl⟩, ?_, fun _ mem => mem⟩
      · intro validSources
        refine ⟨validSources.1, ?_⟩
        intro entry listed cell found
        rcases List.mem_append.mp listed with added | old
        · obtain ⟨p, _, rfl⟩ := List.mem_map.mp added
          dsimp only at found
          cases raw : before.state.selectedCell before.overlay p.slot p.lineage with
          | none => simp [raw] at found
          | some source =>
            simp only [raw, Option.map_some, Option.some.injEq] at found
            rw [← found]
            exact before.selectedCell_bounds result.valid validSources p.slot p.lineage source raw
        · exact validSources.2 entry old cell found
      · refine ⟨[], by simp [captured, Work.captureSolved], ?_⟩
        intro slot quiet member
        refine ⟨member, rfl, ?_⟩
        unfold captured Work.captureSolved
        rw [List.lookup_append]
        have missing : (List.map
            (fun p : Place => (p.slot,
              (before.state.selectedCell before.overlay p.slot p.lineage).map (adoptCell places p.slot)))
            (places.filter fun p => before.startedVisible p && before.log.any (·.touches p.slot))).lookup slot = none := by
          apply List.lookup_eq_none_iff.mpr
          intro entry present
          obtain ⟨p, adopted, rfl⟩ := List.mem_map.mp present
          have near := (Bool.and_eq_true_iff.mp (List.mem_filter.mp adopted).2).2
          obtain ⟨effect, used, touches⟩ := List.any_eq_true.mp near
          have diff : slot ≠ p.slot := by
            intro same
            rw [← same, quiet effect used] at touches
            contradiction
          simpa using diff
        rw [missing]
        rfl
    have first : w.Advances before :=
      ⟨result.valid, result.clock, result.claims, result.baseline, result.sources,
        result.continuedPause, result.history, result.lifetimes⟩
    have all := Work.Advances.trans valid first keeps
    exact ⟨all.valid, all.clock, all.claims, all.baseline, all.sources, all.continuedPause, all.history, all.lifetimes⟩

theorem solve_current (F : Form) (w next : Work) (h : solve F w = .ok next) :
    (F.equations next.state next.overlay).all
      (·.isCurrent F { w with deferred := [] } next (next.project F)) = true := by
  unfold solve at h
  cases found : solveLayout F (solveBudget F w) (SolveFrame.forOperation F w) with
  | error => simp [found, Except.map] at h
  | ok solved =>
    simp only [found, Except.map, Except.ok.injEq] at h
    subst next
    obtain ⟨final, held, rendered, current⟩ := solveLayout_result _ _ _ _ found
    subst solved
    apply Array.all_eq_true.mpr
    intro index listed
    have fact := Array.all_eq_true.mp current index listed
    unfold SolveFrame.equationReady at fact
    have ready := (Bool.and_eq_true_iff.mp fact).1
    rw [held] at ready
    exact ready

/-- A finished agenda may keep a cyclic component only if its incoming facts were consumed. -/
theorem loop_keeps_only_when_unreached (F : Form) (frame : SolveFrame) (w : Work)
    (places : List Place) (equations : Array Equation) (deps : Array (List Nat))
    (groups : List (List Nat)) (group : List Nat)
    (member : group ∈ groups) (loop : cyclicGroup deps group = true)
    (kept : frame.nextComponent F w places equations deps groups = none) :
    componentStamp frame.held w places equations deps group ∈ frame.stamps := by
  have absent := List.find?_eq_none.mp kept group member
  have ready : frame.componentReady F w places equations deps group = true := by
    cases yes : frame.componentReady F w places equations deps group <;> simp_all
  unfold SolveFrame.componentReady at ready
  have reused := (Bool.and_eq_true_iff.mp ready).2
  simp [loop, ComponentStamp.reusable] at reused
  exact reused

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.loop_keeps_only_when_unreached' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.loop_keeps_only_when_unreached
