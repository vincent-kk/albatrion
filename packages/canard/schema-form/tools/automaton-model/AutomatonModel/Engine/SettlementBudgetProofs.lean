import AutomatonModel.Engine.BudgetProofs
import AutomatonModel.Engine.ReactionProofs

namespace AutomatonModel.Engine
open Shape (Slot)

private theorem foldl_projects {α β γ : Type} (xs : List α) (step : β → α → β) (view : β → γ)
    (agrees : ∀ s x, view (step s x) = view s) (start : β) :
    view (xs.foldl step start) = view start := by
  induction xs generalizing start with
  | nil => rfl
  | cons a rest ih => exact (ih (step start a)).trans (agrees start a)

theorem Work.inheritSolved_history (w : Work) (places : List Place) :
    (w.inheritSolved places).budget.history = w.budget.history := by
  unfold Work.inheritSolved
  dsimp only
  apply foldl_projects
  intro ledger p
  split <;> rfl

theorem Work.inheritWrite_history (before after : Work) (places : List Place) (ancestry : Ancestry) :
    (before.inheritWrite after places ancestry).budget.history = after.budget.history := by
  unfold Work.inheritWrite
  split
  · rfl
  · rw [Work.inheritSolved_history]

private theorem Work.ensureContainer_history (lineage : List Lifetime) (cause : Nat)
    (w : Work) (owner : Lifetime) : (w.ensureContainer lineage cause owner).budget.history = w.budget.history := by
  unfold Work.ensureContainer
  dsimp only
  split
  · rfl
  · split
    · split <;> rfl
    · split <;> rfl
    · rfl

private theorem Work.startContainers_history (w : Work) (lineage : List Lifetime) (cause : Nat) :
    (w.startContainers lineage cause).budget.history = w.budget.history :=
  foldl_projects _ _ (Budget.history ∘ Work.budget) (Work.ensureContainer_history lineage cause) w

private theorem Work.fillInScope_history (w : Work) (places : List Place) (slot : Slot) (cause : Nat) :
    (w.fillInScope places slot cause).1.budget.history = w.budget.history := by
  unfold Work.fillInScope
  split
  · dsimp only
    split <;> rfl
  · rfl

theorem Work.writeScalar_history (w : Work) (places : List Place) (slot : Slot) (value : Reading)
    (cause : Nat) (owner : WriteOwner) :
    (w.writeScalar places slot value cause owner).budget.history = w.budget.history := by
  unfold Work.writeScalar
  dsimp only
  split
  · rfl
  · split
    · split <;> rfl
    · simp only [Work.captureVisibleWrite, Work.stageSource, Work.fillInScope_history, Work.startContainers_history]

theorem Work.writeWholeAnswer_history (w : Work) (places : List Place) (slot : Slot)
    (value : Data) (cause : Nat) (owner : WriteOwner) :
    (w.writeWholeAnswer places slot value cause owner).budget.history = w.budget.history := by
  unfold Work.writeWholeAnswer
  dsimp only
  split
  · rfl
  · split
    · split <;> rfl
    · have stage (claims : List (Shape.Slot × Content)) (start : Work) (scope : List Lifetime) :
          (claims.foldl (fun current (key, content) => current.stageSource scope key content cause)
            start).budget.history = start.budget.history := by
        induction claims generalizing start with
        | nil => rfl
        | cons head tail ih => exact ih (start.stageSource scope head.1 head.2 cause)
      simp only [Work.finishWholeWrite, stage, Work.fillInScope_history, Work.startContainers_history]

theorem Work.writeAnswerAt_history (w : Work) (places : List Place) (slot : Slot)
    (value : Data) (cause : Nat) (owner : WriteOwner) :
    (w.writeAnswerAt places slot value cause owner).budget.history = w.budget.history := by
  by_cases closed : places.any (·.ownsDataBelow slot) = true
  · simp only [Work.writeAnswerAt, ite_eq_left closed]
  · cases value <;> simp only [Work.writeAnswerAt, ite_eq_right closed]
    all_goals first
    | exact w.writeWholeAnswer_history places slot _ cause owner
    | split
      · exact w.writeWholeAnswer_history places slot _ cause owner
      · exact w.writeScalar_history places slot _ cause owner


theorem Work.writeAnswer_history (w : Work) (places : List Place) (slot : Slot)
    (value : Data) (cause : Nat) (owner : WriteOwner) :
    (w.writeAnswer places slot value cause owner).budget.history = w.budget.history := by
  have visit (parts : List (Slot × Data)) (start : Work) :
      (parts.foldl (fun next (target, part) =>
        next.writeAnswerAt places target part cause owner) start).budget.history = start.budget.history := by
    induction parts generalizing start with
    | nil => rfl
    | cons head rest ih =>
      rw [List.foldl_cons, ih, Work.writeAnswerAt_history]
  exact visit _ w

private theorem FormulaRegister.install_history (w : Work) (r : FormulaRegister) :
    (r.install w).budget.history = w.budget.history := by
  unfold FormulaRegister.install
  split
  · rfl
  · unfold Work.rememberFormula; dsimp only; split <;> split <;> rfl
  · unfold Work.applyFormula Work.finishFormula
    dsimp only
    split
    · split <;> rw [Work.writeAnswer_history] <;>
        (unfold Work.rememberFormula; dsimp only; split <;> split <;> rfl)
    · unfold Work.rememberFormula; dsimp only; split <;> split <;> rfl

theorem solve_history (F : Form) (w solved : Work) (h : solve F w = .ok solved) :
    solved.budget.history = w.budget.history := by
  unfold solve at h
  cases found : solveLayout F (solveBudget F w) (SolveFrame.forOperation F w) with
  | error => simp [found, Except.map] at h
  | ok tentative =>
    simp only [found, Except.map, Except.ok.injEq] at h
    subst solved
    rw [Work.inheritSolved_history]
    obtain ⟨final, held, rfl, _⟩ := solveLayout_result _ _ _ _ found
    let seeded := { final.held with state := { final.held.state with gates := final.gates } }
    have history := foldl_projects final.formulas _ (Budget.history ∘ Work.budget)
      FormulaRegister.install_history seeded
    refine history.trans ?_
    change final.held.budget.history = w.budget.history
    rw [held]
    rfl

theorem Work.admit_history (w admitted : Work) (places : List Place) (members : List AttachedRule)
    (done : w.admit places members = .ok admitted) :
    admitted.budget.history = (members.map (fun m => w.budget.prepare (m.reaction w places))) ++
      w.budget.history := by
  unfold Work.admit at done
  split at done
  · rename_i budget valid
    cases done
    rw [w.budget.admit_history budget _ valid, List.map_map]
    rfl
  · contradiction

theorem Work.admit_validBudget (w admitted : Work) (places : List Place) (members : List AttachedRule)
    (valid : w.budget.WithinLimits) (h : w.admit places members = .ok admitted) :
    admitted.budget.WithinLimits := by
  unfold Work.admit at h
  split at h
  · rename_i ledger ok
    cases h
    exact w.budget.admit_within ledger _ valid ok
  · contradiction

private theorem giveDefault_history (w : Work) (places : List Place) (member : AttachedRule) (value : Data) :
    (giveDefault w places member value).budget.history = w.budget.history := by
  unfold giveDefault Work.finishDefault
  dsimp only
  split <;> rw [Work.writeAnswer_history] <;> rfl

private theorem offerDefault_validBudget (F : Form) (w next : Work) (places : List Place)
    (member : AttachedRule) (value : Data) (valid : w.budget.WithinLimits)
    (h : offerDefault F w places member value = .ok next) : next.budget.WithinLimits := by
  unfold offerDefault at h
  cases done : w.admit places [member] with
  | error => simp [done, bind, Except.bind] at h
  | ok admitted =>
    simp only [done, bind, Except.bind, pure, Except.pure, Except.ok.injEq] at h
    subst next
    unfold Budget.WithinLimits
    rw [Work.inheritWrite_history, giveDefault_history]
    exact w.admit_validBudget admitted places [member] valid done

private theorem collectLayer_validBudget (F : Form) (w next : Work) (places : List Place)
    (entries : List ProposedWrite) (valid : w.budget.WithinLimits)
    (h : collectLayer F places w = .ok (next, entries)) : next.budget.WithinLimits := by
  unfold collectLayer at h
  let members := F.firingInjections w places
  change (w.admit places members >>= _) = _ at h
  cases admitted : w.admit places members with
  | error => simp [admitted, bind, Except.bind] at h
  | ok ledger =>
    simp only [admitted, bind, Except.bind] at h
    have history := congrArg (Budget.history ∘ Work.budget) (collect_records F ledger next places entries h)
    change next.budget.history = ledger.budget.history at history
    unfold Budget.WithinLimits
    rw [history]
    exact w.admit_validBudget ledger places members valid admitted

private theorem applyInjections_history (F : Form) (places : List Place) (w : Work) (entries : List ProposedWrite) :
    (applyInjections F places w entries).budget.history = w.budget.history := by
  unfold applyInjections
  apply (foldl_projects _ _ (Budget.history ∘ Work.budget))
  intro work entry
  unfold applyInjection
  dsimp only [Function.comp_apply]
  rw [Work.inheritWrite_history, Work.writeAnswer_history]

theorem offerDefault_charges_one (F : Form) (w next : Work) (places : List Place)
    (member : AttachedRule) (value : Data)
    (done : offerDefault F w places member value = .ok next) :
    next.budget.history.length = w.budget.history.length + 1 := by
  unfold offerDefault at done
  cases admitted : w.admit places [member] with
  | error => simp [admitted, bind, Except.bind] at done
  | ok credited =>
    simp only [admitted, bind, Except.bind, pure, Except.pure, Except.ok.injEq] at done
    subst next
    rw [Work.inheritWrite_history, giveDefault_history, w.admit_history _ _ _ admitted]
    simp

theorem effective_layer_charges (F : Form) (w fired : Work) (places : List Place)
    (entries : List ProposedWrite) (collected : collectLayer F places w = .ok (fired, entries))
    (effective : (applyInjections F places fired entries).log.length ≠ fired.log.length) :
    w.budget.history.length < (applyInjections F places fired entries).budget.history.length := by
  have enabled : w.automatic = true := by
    cases mode : w.automatic with
    | true => rfl
    | false =>
      obtain ⟨_, _, rfl⟩ := collectLayer_disabled F w fired places entries mode collected
      exact (effective rfl).elim
  let members := F.firingInjections w places
  have nonempty : members ≠ [] := by
    intro empty
    have old (member : AttachedRule) (attached : member ∈ F.injections places) :
        w.injectionCurrent places member = true := by
      have absent (bad : w.injectionCurrent places member = false) : member ∈ members := by
        unfold members Form.firingInjections
        simp only [enabled, ite_true]
        exact List.mem_filter.mpr ⟨attached, by simp [bad]⟩
      cases current : w.injectionCurrent places member
      · simpa [empty] using absent current
      · rfl
    unfold collectLayer at collected
    change (w.admit places members >>= _) = .ok (fired, entries) at collected
    rw [empty] at collected
    have neutral : w.admit places [] = .ok { w with caused := [] } := by
      simp [Work.admit, Budget.admit]
    have seen : ∀ m ∈ F.injections places, ({ w with caused := [] } : Work).injectionCurrent places m = true :=
      fun m mem => old m mem
    have same := collectInjections_idle F { w with caused := [] } places seen
    rw [neutral] at collected
    simp only [bind, Except.bind] at collected
    rw [same] at collected
    have entriesEmpty := (Prod.mk.inj (Except.ok.inj collected)).2
    subst entries
    exact effective rfl
  unfold collectLayer at collected
  change (w.admit places members >>= _) = .ok (fired, entries) at collected
  cases admitted : w.admit places members with
  | error => simp [admitted, bind, Except.bind] at collected
  | ok credited =>
    simp only [admitted, bind, Except.bind] at collected
    have returned := congrArg (Budget.history ∘ Work.budget) (collect_records F credited fired places entries collected)
    change fired.budget.history = credited.budget.history at returned
    rw [applyInjections_history, returned, w.admit_history _ _ _ admitted, List.length_append, List.length_map]
    have positive := List.length_pos_iff.mpr nonempty
    omega

private theorem settleWithin_validBudget (F : Form) (fuel : Nat) (w next : Work)
    (valid : w.budget.WithinLimits) (h : settleWithin F fuel w = .ok next) :
    next.budget.WithinLimits := by
  induction fuel generalizing w with
  | zero => simp [settleWithin] at h
  | succ fuel ih =>
    unfold settleWithin at h
    cases done : solve F w with
    | error => simp [done, bind, Except.bind] at h
    | ok solved =>
      simp only [done, bind, Except.bind, pure, Except.pure] at h
      let places := solved.project F
      have ready : solved.budget.WithinLimits := by
        unfold Budget.WithinLimits
        rw [solve_history F w solved done]
        exact valid
      change (nextDefault F solved places >>= _) = .ok next at h
      cases chosen : nextDefault F solved places with
      | error => simp [chosen, bind, Except.bind] at h
      | ok pair =>
        obtain ⟨tested, candidate⟩ := pair
        simp only [chosen, bind, Except.bind] at h
        have tried : tested.budget.WithinLimits := by
          have history := congrArg (Budget.history ∘ Work.budget)
            (nextDefault_attempts F solved tested places candidate chosen)
          change tested.budget.history = solved.budget.history at history
          unfold Budget.WithinLimits
          rw [history]
          exact ready
        cases candidate with
        | some item =>
          obtain ⟨member, value⟩ := item
          change (offerDefault F tested places member value >>= _) = .ok next at h
          cases given : offerDefault F tested places member value with
          | error => simp [given, bind, Except.bind] at h
          | ok result =>
            simp only [given, bind, Except.bind] at h
            refine ih _ ?_ h
            exact offerDefault_validBudget F tested result places member value tried given
        | none =>
          dsimp only at h
          split at h
          · refine ih _ ?_ h
            exact tried
          · change (collectLayer F places tested >>= _) = .ok next at h
            cases collected : collectLayer F places tested with
            | error => simp [collected, bind, Except.bind] at h
            | ok result =>
              obtain ⟨fired, entries⟩ := result
              simp only [collected, bind, Except.bind] at h
              let applied := applyInjections F places fired entries
              have allowed : applied.budget.WithinLimits := by
                unfold Budget.WithinLimits
                rw [applyInjections_history]
                exact collectLayer_validBudget F tested fired places entries tried collected
              split at h
              · change (applyDepartures F applied places >>= _) = .ok next at h
                cases closed : applyDepartures F applied places with
                | error => simp [closed, bind, Except.bind] at h
                | ok endpoint =>
                  simp only [closed, bind, Except.bind, Except.ok.injEq] at h
                  subst next
                  have history := congrArg (Budget.history ∘ Work.budget)
                    (applyDepartures_records F applied endpoint places closed)
                  change endpoint.budget.history = applied.budget.history at history
                  change endpoint.budget.WithinLimits
                  unfold Budget.WithinLimits
                  rw [history]
                  exact allowed
              · refine ih _ ?_ h
                exact allowed

theorem finished_within_reaction_limits (F : Form) (s : State) (i : Input)
    (finished : (step F s i).outcome = .finished) :
    ∃ w, settle F (s.inputWork F i) = .ok w ∧ w.budget.WithinLimits := by
  by_cases refused : s.refuses i = true
  · simp [step, refused] at finished
  · cases done : settle F (s.inputWork F i) with
    | error => simp [step, refused, done] at finished
    | ok w =>
      refine ⟨w, rfl, settleWithin_validBudget F _ _ _ ?_ done⟩
      intro _ listed
      cases listed

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.finished_within_reaction_limits' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.finished_within_reaction_limits

/-- info: 'AutomatonModel.Engine.offerDefault_charges_one' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.offerDefault_charges_one

/-- info: 'AutomatonModel.Engine.effective_layer_charges' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.effective_layer_charges
