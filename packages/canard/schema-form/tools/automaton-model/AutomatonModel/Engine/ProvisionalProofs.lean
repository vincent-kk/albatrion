import AutomatonModel.Engine.SolveProofs
import AutomatonModel.Engine.WidthEnvelopes

namespace AutomatonModel.Engine
open Shape (Slot)

def FormulaRegister.fromHeld (r : FormulaRegister) (held : Work) : Prop :=
  match r.effect with
  | .answer question _ =>
    question.val = held.questionAt r.place (r.key.declaration, r.key.rule.getD 0) question.val.seen r.ranked
  | _ => True

def FormulaRegister.AnswersFit (register : FormulaRegister) (F : Form) : Prop :=
  ∀ width, F.AnswersFit width →
    match register.effect with
    | .answer _ answer => answer.FitsWidth width
    | _ => True

def SolveFrame.Faithful (F : Form) (frame : SolveFrame) : Prop :=
  ∀ r ∈ frame.formulas, r.fromHeld frame.held ∧ SlotPositionsWithin F.positionWidth r.target ∧ r.AnswersFit F

private theorem SolveFrame.setFormula_faithful (F : Form) (frame : SolveFrame) (key : EquationKey)
    (register : Option FormulaRegister) (valid : frame.Faithful F)
    (based : ∀ r ∈ register.toList, r.fromHeld frame.held ∧
      SlotPositionsWithin F.positionWidth r.target ∧ r.AnswersFit F) : (frame.setFormula key register).Faithful F := by
  intro r listed
  unfold SolveFrame.setFormula at listed ⊢
  dsimp only at listed ⊢
  split at listed <;> rename_i check
  · simpa [check] using valid r listed
  · simp only [ite_eq_right check] at ⊢
    split at listed
    · obtain ⟨prior, found, supplied⟩ := List.mem_flatMap.mp listed
      split at supplied
      · exact based r supplied
      · have eq := List.mem_singleton.mp supplied
        subst r
        exact valid prior found
    · rcases List.mem_append.mp listed with retained | inserted
      · exact valid r (List.mem_filter.mp retained).1
      · exact based r inserted

private theorem SolveFrame.setGate_faithful (F : Form) (frame : SolveFrame) (key : EquationKey)
    (next : Option GateMemo) (valid : frame.Faithful F) : (frame.setGate key next).Faithful F := by
  unfold SolveFrame.setGate
  dsimp only
  split <;> exact valid

private theorem SolveFrame.charge_faithful (F : Form) (frame next : SolveFrame) (cyclic : Bool) (key : EquationKey)
    (seen : List Reading) (limit : Nat) (valid : frame.Faithful F)
    (h : frame.charge cyclic key seen limit = .ok next) : next.Faithful F := by
  unfold SolveFrame.charge at h
  dsimp only at h
  split at h
  · cases h; exact valid
  · split at h
    · cases h; exact valid
    · split at h
      · contradiction
      · cases h; exact valid

private theorem Equation.propose_faithful (e : Equation) (F : Form) (cyclic : Bool) (frame next : SolveFrame)
    (valid : frame.Faithful F)
    (authored : ∀ width, F.AnswersFit width → e.AnswersFit width) (h : e.propose F cyclic frame = .ok next) : next.Faithful F := by
  let w := frame.render
  let places := w.project F
  let target := ((frame.formulas.find? (fun r => r.boundKey w places == e.key)).map (·.target)).getD e.key.slot
  have bounded (p : Place) (attached : e.attached places = some p) :
      SlotPositionsWithin F.positionWidth target := by
    unfold target
    cases found : frame.formulas.find? (fun r => r.boundKey w places == e.key) with
    | some r => exact (valid r (List.mem_of_find?_eq_some found)).2.1
    | none =>
      have member := List.mem_of_find?_eq_some attached
      have check := List.find?_some attached
      have address := beq_iff_eq.mp (Bool.and_eq_true_iff.mp check).1
      change SlotPositionsWithin F.positionWidth e.key.slot
      rw [← address]
      exact F.project_positions w.state w.overlay p member
  unfold Equation.propose at h
  simp only [bind, Except.bind, pure, Except.pure] at h
  split at h
  · contradiction
  split at h
  · split at h
    · cases h
      exact frame.setGate_faithful F _ _ valid
    · split at h
      · contradiction
      · rename_i charged charge
        have stored := frame.charge_faithful F charged _ _ _ _ valid charge
        split at h
        · contradiction
        · cases h; exact charged.setGate_faithful F _ _ stored
  · rename_i run index body keyed
    split at h
    · cases h
      exact frame.setFormula_faithful F _ _ valid (by simp)
    · rename_i p attached
      have fits := bounded p attached
      split at h
      · contradiction
      · rename_i charged charge
        have stored := frame.charge_faithful F charged _ _ _ _ valid charge
        have same := frame.charge_held charged _ _ _ _ charge
        split at h
        · cases h
          apply charged.setFormula_faithful F _ _ stored
          simpa [FormulaRegister.fromHeld, FormulaRegister.AnswersFit] using fits
        · split at h
          · split at h
            · cases h
              apply charged.setFormula_faithful F _ _ stored
              simpa [FormulaRegister.fromHeld, FormulaRegister.AnswersFit] using fits
            · split at h
              · contradiction
              · rename_i answer checked
                cases h
                apply charged.setFormula_faithful F _ _ stored
                have safe : ∀ width, F.AnswersFit width → answer.FitsWidth width := by
                  intro width bounded
                  have ruleBound := authored width bounded
                  rw [Equation.AnswersFit, body] at ruleBound
                  exact Answer.checked_width _ run _ answer width ruleBound checked
                simpa [FormulaRegister.fromHeld, FormulaRegister.AnswersFit,
                  Equation.question, Work.questionAt, same, keyed] using And.intro fits safe
          · split at h
            · cases h
              apply charged.setFormula_faithful F _ _ stored
              simpa [FormulaRegister.fromHeld, FormulaRegister.AnswersFit] using fits
            · cases h
              exact charged.setFormula_faithful F _ _ stored (by simp)
  · cases h; exact valid

private theorem proposals_faithful (F : Form) (cyclic : Bool) (members : List Equation)
    (before after : SolveFrame) (valid : before.Faithful F)
    (authored : ∀ e ∈ members, ∀ width, F.AnswersFit width → e.AnswersFit width)
    (h : members.foldlM (fun frame e => e.propose F cyclic frame) before = .ok after) :
    after.Faithful F := by
  induction members generalizing before with
  | nil => cases h; exact valid
  | cons e rest ih =>
    simp only [List.foldlM_cons, bind, Except.bind] at h
    cases found : e.propose F cyclic before with
    | error => simp [found] at h
    | ok middle =>
      simp only [found] at h
      exact ih middle (e.propose_faithful F cyclic before middle valid (authored e List.mem_cons_self) found)
        (fun e mem => authored e (List.mem_cons_of_mem _ mem)) h

private theorem sweep_faithful (F : Form) (members : List Equation) (fuel : Nat) (before after : SolveFrame)
    (valid : before.Faithful F)
    (authored : ∀ e ∈ members, ∀ width, F.AnswersFit width → e.AnswersFit width) (h : sweep F members fuel before = .ok after) : after.Faithful F := by
  induction fuel generalizing before with
  | zero => simp [sweep] at h
  | succ fuel ih =>
    unfold sweep at h
    cases found : members.foldlM (fun frame e => e.propose F true frame) before with
    | error => simp [found, bind, Except.bind] at h
    | ok middle =>
      simp only [found, bind, Except.bind, pure, Except.pure] at h
      have stored := proposals_faithful F true members before middle valid authored found
      split at h
      · cases h; exact stored
      · exact ih middle stored h

private theorem component_faithful (F : Form) (equations : Array Equation) (deps : Array (List Nat))
    (before after : SolveFrame) (group : List Nat) (valid : before.Faithful F)
    (authored : ∀ e ∈ equations.toList, ∀ width, F.AnswersFit width → e.AnswersFit width)
    (h : solveComponent F equations deps before group = .ok after) : after.Faithful F := by
  have included : ∀ e ∈ group.filterMap (equations[·]?), ∀ width, F.AnswersFit width → e.AnswersFit width := by
    intro e mem width bounds
    obtain ⟨index, _, found⟩ := List.mem_filterMap.mp mem
    have present := List.getElem?_eq_some_iff.mp (show equations.toList[index]? = some e by simpa using found)
    have inEquations : e ∈ equations.toList := present.2 ▸ List.getElem_mem present.1
    exact authored e inEquations width bounds
  unfold solveComponent at h
  dsimp only at h
  split at h
  · refine sweep_faithful _ _ _ _ _ ?_ included h
    intro register member
    exact valid register (List.mem_filter.mp member).1
  · exact proposals_faithful _ _ _ _ _ valid included h

theorem solveLayout_faithful (F : Form) (fuel : Nat) (before : SolveFrame) (next : Work)
    (valid : before.Faithful F) (h : solveLayout F fuel before = .ok next) :
    ∃ final : SolveFrame, final.Faithful F ∧ final.held = before.held ∧ next = final.render ∧
      let places := next.project F
      let equations := F.equations next.state next.overlay
      let deps := dependencyRows equations
      equations.all (final.equationReady F next places) = true ∧
        ∀ stamp ∈ componentStamps final.held next places equations deps ((components deps).getD []),
          stamp ∈ final.stamps := by
  induction fuel generalizing before with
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
        have checks := Bool.and_eq_true_iff.mp ready
        exact ⟨before, valid, rfl, rfl, checks.1,
          fun stamp listed => List.contains_iff_mem.mp (List.all_eq_true.mp checks.2 stamp listed)⟩
      · let attached := before.formulas.filter (·.stillBound before.render (before.render.project F))
        let pruned := { before with formulas := attached }
        have filtered : pruned.Faithful F := by
          intro register listed
          exact valid register (List.mem_filter.mp listed).1
        obtain ⟨final, faithful, held, rendered, current⟩ := ih pruned filtered h
        exact ⟨final, faithful, held, rendered, current⟩
    · split at h
      · split at h
        · rename_i group selected
          simp only [bind, Except.bind] at h
          split at h
          · contradiction
          · rename_i middle done
            let equations := F.equations before.render.state before.render.overlay
            let deps := dependencyRows equations
            let stamps := componentStamps before.held before.render (before.render.project F) equations deps
              ((components deps).getD [])
            let active := { before with stamps := before.stamps.filter stamps.contains }
            have stored := component_faithful F equations deps active middle group
              (show active.Faithful F from valid)
              (fun e mem width fits => F.equations_width _ _ e mem width fits) done
            have same := component_held _ _ _ _ _ _ done
            let keys := group.filterMap fun i => equations[i]?.map (·.key)
            have advanced : (if cyclicGroup (dependencyRows equations) group then
                middle.recordComponent F keys else middle).Faithful F := by
              split <;> exact stored
            obtain ⟨final, faithful, held, rendered, current⟩ := ih _ advanced h
            refine ⟨final, faithful, held.trans ?_, rendered, current⟩
            split <;> exact same
        · contradiction
      · contradiction

private theorem Work.rememberFormula_width (w : Work) (p : Place) (id : Nat × Nat)
    (seen : List Reading) (width : Nat) (bounded : w.ArraysWithin width) (ranked : Bool) :
    (w.rememberFormula p id seen ranked).ArraysWithin width := by
  unfold Work.rememberFormula
  dsimp only
  split <;> split <;> exact bounded

private theorem FormulaRegister.install_width (register : FormulaRegister) (w : Work) (width : Nat)
    (bounded : w.ArraysWithin width) (target : SlotPositionsWithin width register.target)
    (fits : match register.effect with | .answer _ answer => answer.FitsWidth width | _ => True) :
    (register.install w).ArraysWithin width := by
  unfold FormulaRegister.install
  split
  · exact bounded
  · exact w.rememberFormula_width _ _ _ _ bounded register.ranked
  · rename_i q answer selected
    rw [selected] at fits
    let report := w.report (.formula q)
    let working := report.rememberFormula register.place q.val.id.2 q.val.seen register.ranked
    have held := report.rememberFormula_width register.place q.val.id.2 q.val.seen width bounded register.ranked
    cases answer with
    | keep => exact held
    | set reading =>
      cases reading with
      | none => exact held
      | some value =>
        have after := working.writeAnswer_width register.owners register.target value
          w.state.clock width (.formula q.val.id) held target fits
        unfold Work.applyFormula Work.finishFormula
        dsimp only
        split <;> exact after

theorem solve_preserves_source_width (F : Form) (before after : Work) (width : Nat)
    (within : before.ArraysWithin width) (authored : F.positionWidth ≤ width)
    (fits : F.AnswersFit width) (done : solve F before = .ok after) : after.ArraysWithin width := by
  unfold solve at done
  cases raw : solveLayout F (solveBudget F before) (SolveFrame.forOperation F before) with
  | error => simp [raw, Except.map] at done
  | ok solved =>
    simp only [raw, Except.map, Except.ok.injEq] at done
    have faithful : (SolveFrame.forOperation F before).Faithful F := by simp [SolveFrame.Faithful, SolveFrame.forOperation, SolveFrame.start]
    obtain ⟨final, correct, held, rfl, _⟩ := solveLayout_faithful _ _ _ _ faithful raw
    subst after
    have replay (entries : List FormulaRegister) (work : Work) (bounded : work.ArraysWithin width)
        (targets : ∀ r ∈ entries, SlotPositionsWithin F.positionWidth r.target ∧ r.AnswersFit F) :
        (entries.foldl FormulaRegister.install work).ArraysWithin width := by
      induction entries generalizing work with
      | nil => exact bounded
      | cons r rest ih =>
        exact ih _ (r.install_width work width bounded
          (SlotPositionsWithin.mono _ _ _ (targets r List.mem_cons_self).1 authored)
          ((targets r List.mem_cons_self).2 width fits))
          (fun item mem => targets item (List.mem_cons_of_mem _ mem))
    change (final.render.captureSolved (final.render.project F)).ArraysWithin width
    apply Work.captureSolved_width
    apply replay
    · change final.held.ArraysWithin width
      rw [held]
      exact within
    · exact fun r member => (correct r member).2

/-- A successful Solve retains a cyclic solution only with the exact upstream facts it consumed. -/
theorem solve_keeps_only_when_unreached (F : Form) (before after : Work)
    (done : solve F before = .ok after) :
    ∃ final : SolveFrame,
      after = (final.render.captureSolved (final.render.project F)).inheritSolved (final.render.project F) ∧
      let w := final.render
      let places := w.project F
      let equations := F.equations w.state w.overlay
      let deps := dependencyRows equations
      ∀ group ∈ (components deps).getD [], cyclicGroup deps group = true →
        componentStamp final.held w places equations deps group ∈ final.stamps := by
  unfold solve at done
  cases raw : solveLayout F (solveBudget F before) (SolveFrame.forOperation F before) with
  | error => simp [raw, Except.map] at done
  | ok solved =>
    simp only [raw, Except.map, Except.ok.injEq] at done
    have faithful : (SolveFrame.forOperation F before).Faithful F := by simp [SolveFrame.Faithful, SolveFrame.forOperation, SolveFrame.start]
    obtain ⟨final, _, _, rfl, _, recorded⟩ := solveLayout_faithful _ _ _ _ faithful raw
    subst after
    refine ⟨final, rfl, ?_⟩
    dsimp only
    intro group member loop
    apply recorded
    exact List.mem_filterMap.mpr ⟨group, member, by simp [loop]⟩

def FormulaRegister.leavesClaim (r : FormulaRegister) (p : Place) : Prop :=
  ∀ w : Work, (r.install w).state.selectedCell (r.install w).overlay p.slot p.lineage =
    w.state.selectedCell w.overlay p.slot p.lineage

private theorem Work.priorFormula_sameLineage (w : Work) (p q : Place) (id : Nat × Nat)
    (same : p.lineage = q.lineage) : w.priorFormula p id = w.priorFormula q id := by
  have sameLifetime := (List.cons.inj same).1
  have sameSlot := congrArg Lifetime.slot sameLifetime
  have samePattern := congrArg Lifetime.pattern sameLifetime
  have sameKind := congrArg Lifetime.kind sameLifetime
  change p.slot = q.slot at sameSlot
  change p.pattern = q.pattern at samePattern
  change p.kind = q.kind at sameKind
  simp only [Work.priorFormula, same, State.priorFormulaSubscription, Memo.matches,
    sameSlot, samePattern, sameKind]

private theorem FormulaRegister.leavesClaim_withoutAnswer (r : FormulaRegister) (p : Place)
    (noAnswer : ∀ q value, r.effect ≠ .answer q value) : r.leavesClaim p := by
  intro w
  unfold FormulaRegister.install
  split
  · rfl
  · unfold Work.rememberFormula; dsimp only; split <;> split <;> rfl
  · rename_i q v answered
    exact False.elim (noAnswer q v answered)

private theorem registered_reason (F : Form) (frame : SolveFrame) (e : Equation) (index : Nat)
    (place : Place) (keyed : e.key.rule = some index)
    (found : e.attached (frame.render.project F) = some place)
    (ready : frame.planCurrent F frame.render (frame.render.project F) e = true)
    (faithful : frame.Faithful F) (piece : FormulaRegister) (part : piece ∈ frame.formulas)
    (sameKey : piece.boundKey frame.render (frame.render.project F) = e.key) (q : { q : FormulaQuestion // q.hasReason })
    (value : RuleAnswer) (answered : piece.effect = .answer q value) :
    q.val.prior = (frame.held.priorFormula place (e.key.declaration, index)).map Memo.seen ∧
    q.val.omitted = (frame.held.omitted.contains place.slot &&
      !frame.held.asked.contains (place.slot, e.key.declaration, index)) ∧
    q.val.seen = e.reads.map (frame.render.read (frame.render.project F) place.slot) ∧
    (q.val.switched = true → q.val.prior = none) := by
  have entry : piece ∈ frame.formulas.filter (fun r => r.boundKey frame.render (frame.render.project F) == e.key) :=
    List.mem_filter.mpr ⟨part, beq_iff_eq.mpr sameKey⟩
  have current := List.all_eq_true.mp ready piece entry
  simp only [found, Option.any, answered, Bool.and_eq_true, beq_iff_eq] at current
  have reference := (faithful piece part).1
  unfold FormulaRegister.fromHeld at reference
  rw [answered] at reference
  dsimp only at reference
  have declaration := congrArg EquationKey.declaration sameKey
  change piece.key.declaration = e.key.declaration at declaration
  have rule := (congrArg EquationKey.rule sameKey).trans keyed
  change piece.key.rule = some index at rule
  rw [declaration, rule] at reference
  change q.val = frame.held.questionAt piece.place (e.key.declaration, index) q.val.seen piece.ranked at reference
  have samePlace := current.1
  have sameSlot : place.slot = piece.place.slot := congrArg Lifetime.slot (List.cons.inj samePlace).1
  have previous := congrArg FormulaQuestion.prior reference
  have omitted := congrArg FormulaQuestion.omitted reference
  refine ⟨previous.trans ?_, omitted.trans ?_, current.2.1, ?_⟩
  · dsimp only [Work.questionAt]
    rw [frame.held.priorFormula_sameLineage _ _ _ samePlace]
  · dsimp only [Work.questionAt]
    rw [sameSlot]
  · rw [reference]
    unfold Work.questionAt
    dsimp only
    cases frame.held.priorFormula piece.place (e.key.declaration, index) <;> simp

/-- An unchanged final tuple cannot reinstall the formula's own claim. -/
theorem passing_leaves_nothing (F : Form) (before after : Work) (e : Equation) (index : Nat) (place : Place)
    (done : solve F before = .ok after) (keyed : e.key.rule = some index)
    (bound : e ∈ (F.equations after.state after.overlay).toList)
    (attached : e.attached (after.project F) = some place)
    (sameReads : (before.priorFormula place (e.key.declaration, index)).map Memo.seen =
      some (e.reads.map (after.read (after.project F) place.slot)))
    (notGivenNothing : (before.omitted.contains place.slot &&
      !before.asked.contains (place.slot, e.key.declaration, index)) = false) :
    ∃ final : SolveFrame,
      after = (final.render.captureSolved (final.render.project F)).inheritSolved (final.render.project F) ∧
      (∀ r ∈ final.formulas, r.boundKey final.render (final.render.project F) = e.key → r.leavesClaim place) ∧
      ((∀ r ∈ final.formulas, r.boundKey final.render (final.render.project F) ≠ e.key → r.leavesClaim place) →
        after.state.selectedCell after.overlay place.slot place.lineage =
          before.state.selectedCell before.overlay place.slot place.lineage) := by
  unfold solve at done
  cases raw : solveLayout F (solveBudget F before) (SolveFrame.forOperation F before) with
  | error => simp [raw, Except.map] at done
  | ok solved =>
    simp only [raw, Except.map, Except.ok.injEq] at done
    have faithful : (SolveFrame.forOperation F before).Faithful F := by simp [SolveFrame.Faithful, SolveFrame.forOperation, SolveFrame.start]
    obtain ⟨final, correct, held, rfl, current, _⟩ := solveLayout_faithful _ _ _ _ faithful raw
    subst after
    change (before.priorFormula place (e.key.declaration, index)).map Memo.seen =
      some (e.reads.map (final.render.read (final.render.project F) place.slot)) at sameReads
    have indexReady : final.equationReady F final.render (final.render.project F) e = true := by
      have found : e ∈ (F.equations final.render.state final.render.overlay).toList := bound
      obtain ⟨j, h, same⟩ := List.getElem_of_mem found
      have eq := Array.all_eq_true.mp current j (by simpa using h)
      rw [← Array.getElem_toList] at eq
      rwa [same] at eq
    have noWrite (r : FormulaRegister) (listed : r ∈ final.formulas) (same : r.boundKey final.render (final.render.project F) = e.key) :
        r.leavesClaim place := by
      apply r.leavesClaim_withoutAnswer
      intro q value answered
      obtain ⟨prior, omitted, seen, switching⟩ :=
        registered_reason F final e index place keyed attached (Bool.and_eq_true_iff.mp indexReady).2
          correct r listed same q value answered
      rw [held] at prior omitted
      change q.val.prior = (before.priorFormula place (e.key.declaration, index)).map Memo.seen at prior
      change q.val.omitted = (before.omitted.contains place.slot &&
        !before.asked.contains (place.slot, e.key.declaration, index)) at omitted
      rw [sameReads] at prior
      rw [notGivenNothing] at omitted
      have reason := q.property
      unfold FormulaQuestion.hasReason FormulaQuestion.readChanged FormulaQuestion.givenNothing at reason
      rw [prior, omitted, seen] at reason
      have impossible := switching (by simpa using reason)
      rw [prior] at impossible
      contradiction
    refine ⟨final, rfl, noWrite, ?_⟩
    intro other
    have all (r : FormulaRegister) (listed : r ∈ final.formulas) : r.leavesClaim place := by
      by_cases same : r.boundKey final.render (final.render.project F) = e.key
      · exact noWrite r listed same
      · exact other r listed same
    have fold : ∀ (xs : List FormulaRegister) (w : Work), (∀ r ∈ xs, r.leavesClaim place) →
        let output := xs.foldl FormulaRegister.install w
        output.state.selectedCell output.overlay place.slot place.lineage =
          w.state.selectedCell w.overlay place.slot place.lineage := by
      intro xs
      induction xs with
      | nil => intros; rfl
      | cons r rest ih =>
        intro w keeps
        exact (ih _ (fun item member => keeps item (List.mem_cons_of_mem _ member))).trans
          (keeps r List.mem_cons_self w)
    let start := { final.held with state := { final.held.state with gates := final.gates } }
    exact (fold final.formulas start all).trans (by dsimp only [start]; rw [held]; rfl)

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.passing_leaves_nothing' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.passing_leaves_nothing

/-- info: 'AutomatonModel.Engine.solve_keeps_only_when_unreached' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.solve_keeps_only_when_unreached
