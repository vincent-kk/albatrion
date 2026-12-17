import AutomatonModel.Engine.SettlementProofs

namespace AutomatonModel.Engine

/-- Every formula evaluation has a witness from the moment it was asked. -/
theorem asked_only_with_reason (F : Form) (s : State) (i : Input) (q : FormulaQuestion)
    (h : q ∈ (step F s i).formulaQuestions.map Subtype.val) :
    q.readChanged ∨ q.givenNothing ∨ q.switched := by
  obtain ⟨question, _, eq⟩ := List.mem_map.mp h
  rw [← eq]
  exact question.property

private theorem Work.questionWasAsked (w : Work) (q : { question : FormulaQuestion // question.hasReason })
    (h : q ∈ w.formulaQuestions) : q.val.id ∈ w.asked := by
  obtain ⟨call, occurred, same⟩ := List.mem_filterMap.mp h
  cases call with
  | formula asked =>
    cases same
    exact List.mem_map.mpr ⟨.formula q, occurred, rfl⟩
  | default | injection | departure => simp [AskedRule.question] at same

theorem formula_question_was_asked (F : Form) (s : State) (i : Input) (q : FormulaQuestion)
    (h : q ∈ (step F s i).formulaQuestions.map Subtype.val) : q.id ∈ (step F s i).asked := by
  obtain ⟨asked, occurred, equal⟩ := List.mem_map.mp h
  subst q
  by_cases refused : s.refuses i = true
  · simp [step, refused] at occurred
  · cases done : settle F (s.inputWork F i) with
    | error => simp [step, refused, done] at occurred
    | ok result =>
      simp [step, refused, done] at occurred ⊢
      exact result.questionWasAsked asked occurred

/-- Success commits a causally advanced working store. -/
theorem finished_advances_claims (F : Form) (s : State) (i : Input) (valid : s.Valid)
    (finished : (step F s i).isFinished = true) :
    ∃ (before : Work) (places : List Place), (step F s i).state = before.publish places ∧ Follows (s.place F i) before.state := by
  by_cases refused : s.refuses i = true
  · simp [step, refused, Result.isFinished] at finished
  · have placedValid := s.workPlacement_valid F i valid
    cases done : settle F (s.inputWork F i) with
    | error => simp [step, refused, done, Result.isFinished] at finished
    | ok work =>
      obtain ⟨before, places, progress, committed⟩ :=
        settle_boundary F _ work (by rwa [State.inputWork_state]) done
      have initial := s.place_valid F i valid
      have order := (ClaimFlow.trans initial (s.workPlacement_flow F i valid) progress.claims).follows initial
      exact ⟨before, places, by simp [step, refused, done, congrArg Work.state committed], order⟩

theorem refused_keeps_state (F : Form) (s : State) (i : Input) (refused : s.refuses i = true) :
    (step F s i).outcome = .refused ∧ (step F s i).state = s ∧
      (step F s i).asked = [] ∧ (step F s i).log = [] := by simp [step, refused]

/-- Every calculation error is returned with its input before any working source or trace is published. -/
theorem settlement_error (F : Form) (s : State) (i : Input) (cause : FailureCause)
    (placed : s.refuses i = false)
    (failed : settle F (s.inputWork F i) =
      .error cause) :
    (step F s i).outcome = .failed ∧ (step F s i).failure = some cause ∧
      (step F s i).rejectedInput = some i ∧ (step F s i).asked = [] := by
  simp [step, placed, failed]

/-- Success has no error report and is incompatible with a calculation error of any declaration. -/
theorem finished_has_no_failure (F : Form) (s : State) (i : Input)
    (h : (step F s i).outcome = .finished) :
    (step F s i).failure = none ∧ ∀ cause, settle F (s.inputWork F i) ≠ .error cause := by
  by_cases refused : s.refuses i = true
  · simp [step, refused] at h
  · cases done : settle F (s.inputWork F i) <;>
      simp [step, refused, done] at h ⊢

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.asked_only_with_reason' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.asked_only_with_reason

/-- info: 'AutomatonModel.Engine.finished_advances_claims' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.finished_advances_claims

/-- info: 'AutomatonModel.Engine.formula_question_was_asked' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.formula_question_was_asked

/-- info: 'AutomatonModel.Engine.settlement_error' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.settlement_error

/-- info: 'AutomatonModel.Engine.refused_keeps_state' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.refused_keeps_state

/-- info: 'AutomatonModel.Engine.finished_has_no_failure' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.finished_has_no_failure
