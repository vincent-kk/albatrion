import AutomatonModel.Engine.SettlementBudgetProofs

namespace AutomatonModel.Engine

private def NoBudgetError (result : Except FailureCause α) : Prop :=
  ∀ reports, result ≠ .error (.reactionLimit reports)

private theorem noBudget_bind (before : Except FailureCause α) (next : α → Except FailureCause β)
    (safe : NoBudgetError before) (rest : ∀ x, NoBudgetError (next x)) :
    NoBudgetError (before >>= next) := by
  cases before with
  | error cause =>
    intro reports h
    exact safe reports (congrArg Except.error (Except.error.inj h))
  | ok value => exact rest value

private theorem noBudget_fold {α β : Type} (items : List α) (apply : β → α → Except FailureCause β)
    (safe : ∀ before item, NoBudgetError (apply before item)) (initial : β) :
    NoBudgetError (items.foldlM apply initial) := by
  induction items generalizing initial with
  | nil => intro reports; simp [pure, Except.pure]
  | cons item rest ih =>
    exact noBudget_bind _ _ (safe initial item) ih

private theorem checked_no_budget (answer : Answer) (key : EquationKey) :
    NoBudgetError (answer.checked key) := by
  cases answer <;> intro reports failure <;> simp [Answer.checked] at failure

private theorem charge_no_budget (frame : SolveFrame) (cyclic : Bool) (key : EquationKey)
    (seen : List Reading) (limit : Nat) : NoBudgetError (frame.charge cyclic key seen limit) := by
  intro reports h
  unfold SolveFrame.charge at h
  dsimp only at h
  repeat' (first | contradiction | split at h)
  all_goals simp at h

private theorem propose_no_budget (F : Form) (e : Equation) (cyclic : Bool) (frame : SolveFrame) :
    NoBudgetError (e.propose F cyclic frame) := by
  unfold Equation.propose
  dsimp only
  split
  · rename_i failure _
    intro reports h
    exact failure.property reports (Except.error.inj h)
  split
  · split
    · intro reports; simp [pure, Except.pure]
    · apply noBudget_bind _ _ (charge_no_budget _ _ _ _ _)
      intro charged
      split <;> (intro reports; simp [pure, Except.pure])
  · split
    · intro reports; simp [pure, Except.pure]
    · apply noBudget_bind _ _ (charge_no_budget _ _ _ _ _)
      intro charged
      split
      · intro reports; simp [pure, Except.pure]
      · split
        · split
          · intro reports; simp [pure, Except.pure]
          · apply noBudget_bind _ _ (checked_no_budget _ _)
            intro answer reports
            simp [pure, Except.pure]
        · split <;> (intro reports; simp [pure, Except.pure])
  · intro reports; simp [pure, Except.pure]

private theorem sweep_no_budget (F : Form) (members : List Equation) (fuel : Nat) (frame : SolveFrame) :
    NoBudgetError (sweep F members fuel frame) := by
  induction fuel generalizing frame with
  | zero => intro reports; simp [sweep]
  | succ fuel ih =>
    unfold sweep
    apply noBudget_bind _ _
      (noBudget_fold members _ (fun before item => propose_no_budget F item true before) frame)
    intro next
    dsimp only
    split
    · intro reports; simp [pure, Except.pure]
    · exact ih _

private theorem solveComponent_no_budget (F : Form) (equations : Array Equation) (rows : Array (List Nat))
    (frame : SolveFrame) (group : List Nat) :
    NoBudgetError (solveComponent F equations rows frame group) := by
  unfold solveComponent
  dsimp only
  split
  · exact sweep_no_budget _ _ _ _
  · exact noBudget_fold _ _ (fun before item => propose_no_budget F item false before) _

private theorem solveLayout_no_budget (F : Form) (fuel : Nat) (frame : SolveFrame) :
    NoBudgetError (solveLayout F fuel frame) := by
  induction fuel generalizing frame with
  | zero => intro reports; simp [solveLayout]
  | succ fuel ih =>
    unfold solveLayout
    dsimp only
    split
    · rename_i failure _
      intro reports h
      exact failure.property reports (Except.error.inj h)
    split
    · split
      · intro reports; simp [pure, Except.pure]
      · exact ih _
    · split
      · split
        · exact noBudget_bind _ _ (solveComponent_no_budget F _ _ _ _) (fun _ => ih _)
        · intro reports; simp
      · intro reports; simp

private theorem solve_no_budget (F : Form) (w : Work) : NoBudgetError (solve F w) := by
  intro reports found
  unfold solve at found
  cases done : solveLayout F (solveBudget F w) (SolveFrame.forOperation F w) with
  | error cause =>
    simp only [done, Except.map, Except.error.injEq] at found
    exact solveLayout_no_budget F _ _ reports (done.trans (congrArg Except.error found))
  | ok solved => simp [done, Except.map] at found

private theorem default_no_budget (F : Form) (w : Work) (places : List Place) :
    NoBudgetError (nextDefault F w places) := by
  have answer (w : Work) (member : AttachedRule) : NoBudgetError (defaultAnswer w places member) := by
    unfold defaultAnswer
    apply noBudget_bind _ _ (checked_no_budget _ _)
    intro candidate
    split
    · dsimp only
      split
      · intro reports; simp [pure, Except.pure]
      · split <;> (intro reports; simp [pure, Except.pure])
    · intro reports; simp [pure, Except.pure]
  have scan : ∀ rules current, NoBudgetError (firstDefault places rules current) := by
    intro rules
    induction rules with
    | nil => intro current reports; simp [firstDefault]
    | cons member rest ih =>
      intro current
      unfold firstDefault
      apply noBudget_bind _ _ (answer current member)
      intro answer
      split
      · intro reports; simp [pure, Except.pure]
      · exact ih _
  unfold nextDefault
  dsimp only
  split
  · intro reports; simp [pure, Except.pure]
  split
  · intro reports; simp [pure, Except.pure]
  split
  · exact scan _ _
  · intro reports; simp

private theorem injections_no_budget (F : Form) (w : Work) (places : List Place) :
    NoBudgetError (collectInjections F places w) := by
  have fire : ∀ layer member, NoBudgetError (gatherInjection w places layer member) := by
    intro layer member
    unfold gatherInjection InjectionSnapshot.gather
    split
    · dsimp only
      split
      · intro reports; simp [pure, Except.pure]
      · apply noBudget_bind _ _ (checked_no_budget _ _)
        intro answer
        split <;> (intro reports; simp [pure, Except.pure])
    · intro reports; simp
  unfold collectInjections
  apply noBudget_bind _ _ (noBudget_fold _ _ fire _)
  intro layer reports
  simp [pure, Except.pure]

private theorem departure_no_budget (F : Form) (w : Work) (places : List Place) :
    NoBudgetError (applyDepartures F w places) := by
  have leave : ∀ before member, NoBudgetError (oneDeparture before member) := by
    intro before member
    unfold oneDeparture
    split
    · apply noBudget_bind _ _ (checked_no_budget _ _)
      intro answer reports
      simp [pure, Except.pure]
    · intro reports; simp
  unfold applyDepartures
  dsimp only
  split
  · intro reports; simp
  · exact noBudget_fold _ _ leave _

private def NamedBudgetError (result : Except FailureCause α) : Prop :=
  ∀ reports, result = .error (.reactionLimit reports) →
    ∃ (budget : Budget) (requests : List Reaction), budget.admit requests = .error reports

private theorem named_of_no (r : Except FailureCause α) (safe : NoBudgetError r) : NamedBudgetError r :=
  fun reports h => False.elim (safe reports h)

private theorem named_bind (before : Except FailureCause α) (next : α → Except FailureCause β)
    (first : NamedBudgetError before) (last : ∀ value, NamedBudgetError (next value)) :
    NamedBudgetError (before >>= next) := by
  cases before with
  | error cause =>
    intro reports h
    exact first reports (congrArg Except.error (Except.error.inj h))
  | ok actual => exact last actual

private theorem admit_named (w : Work) (places : List Place) (members : List AttachedRule) :
    NamedBudgetError (w.admit places members) := by
  intro reports failure
  unfold Work.admit at failure
  split at failure
  · contradiction
  · rename_i violations refused
    cases failure
    exact ⟨w.budget, members.map (·.reaction w places), refused⟩

private theorem settleWithin_named (F : Form) (fuel : Nat) (w : Work) :
    NamedBudgetError (settleWithin F fuel w) := by
  induction fuel generalizing w with
  | zero => intro reports failure; simp [settleWithin] at failure
  | succ fuel ih =>
    unfold settleWithin
    apply named_bind _ _ (named_of_no _ (solve_no_budget F w))
    intro solved
    apply named_bind _ _ (named_of_no _ (default_no_budget F solved (solved.project F)))
    rintro ⟨tested, candidate⟩
    cases candidate with
    | some candidate =>
      obtain ⟨member, given⟩ := candidate
      apply named_bind _ _ ?_ (fun _ => ih _)
      unfold offerDefault
      apply named_bind _ _ (admit_named _ _ _)
      intro admitted reports failure
      contradiction
    | none =>
      dsimp only
      split
      · exact ih _
      · refine named_bind _ _ ?head ?tail
        case head =>
          unfold collectLayer
          exact named_bind _ _ (admit_named _ _ _) (fun admitted => named_of_no _ (injections_no_budget _ _ _))
        case tail =>
          rintro ⟨fired, entries⟩
          dsimp only
          split
          · apply named_bind _ _ (named_of_no _ (departure_no_budget F _ _))
            intro endpoint reports failure
            contradiction
          · exact ih _

theorem reaction_failure_names_rule (F : Form) (s : State) (i : Input) (reports : List BudgetViolation)
    (failed : (step F s i).failure = some (.reactionLimit reports)) :
    ∃ (budget : Budget) (requests : List Reaction), budget.admit requests = .error reports ∧ reports ≠ [] := by
  by_cases refused : s.refuses i = true
  · simp [step, refused] at failed
  · cases done : settle F (s.inputWork F i) with
    | ok _ => simp [step, refused, done] at failed
    | error cause =>
      simp only [step, refused, Bool.false_eq_true, ite_false, done] at failed
      cases failed
      obtain ⟨budget, requests, refused⟩ := settleWithin_named F _ _ reports done
      exact ⟨budget, requests, refused, (budget.refusal_names_overflow requests reports refused).1⟩

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.reaction_failure_names_rule' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.reaction_failure_names_rule
