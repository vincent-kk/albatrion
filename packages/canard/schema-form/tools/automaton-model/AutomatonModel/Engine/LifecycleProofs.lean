import AutomatonModel.Engine.PublicationProofs

namespace AutomatonModel.Engine

private theorem settleWithin_opens (F : Form) (fuel : Nat) (w next : Work)
    (h : settleWithin F fuel w = .ok next) : next.state.isOpen = true := by
  induction fuel generalizing w with
  | zero => simp [settleWithin] at h
  | succ fuel ih =>
    unfold settleWithin at h
    simp only [bind, Except.bind, pure, Except.pure] at h
    split at h
    · contradiction
    · split at h
      · contradiction
      · split at h
        · split at h
          · contradiction
          · exact ih _ h
        · split at h
          · exact ih _ h
          · split at h
            · contradiction
            · split at h
              · split at h
                · contradiction
                · cases h; rfl
              · exact ih _ h

private theorem settle_opens (F : Form) (w next : Work)
    (h : settle F w = .ok next) : next.state.isOpen = true :=
  settleWithin_opens _ _ _ _ h

/-- Every finished input has a complete calculation that opened the form. -/
theorem finished_opens (F : Form) (s : State) (i : Input)
    (h : (step F s i).outcome = .finished) : (step F s i).state.isOpen = true := by
  by_cases refused : s.refuses i = true
  · simp [step, refused] at h
  · cases done : settle F (s.inputWork F i) with
    | error => simp [step, refused, done] at h
    | ok result => simpa [step, refused, done] using settle_opens F _ result done

theorem step_keeps_open (F : Form) (s : State) (i : Input) (opened : s.isOpen = true) :
    (step F s i).state.isOpen = true := by
  cases h : (step F s i).outcome with
  | finished => exact finished_opens F s i h
  | failed => rw [(failure_keeps_state F s i h).1, opened]
  | refused =>
    by_cases refused : s.refuses i = true
    · simp [step, refused, opened]
    · cases done : settle F (s.inputWork F i) <;>
        simp [step, refused, done] at h

theorem play_keeps_open (F : Form) (s : State) (inputs : List Input) (opened : s.isOpen = true) :
    (play F inputs s).isOpen = true := by
  induction inputs generalizing s with
  | nil => exact opened
  | cons input rest ih => exact ih _ (step_keeps_open F s input opened)

/-- This records a completed run, without assuming it is a fixed point of another calculation. -/
def State.HasCompletedSettlement (F : Form) (s : State) : Prop :=
  ∃ work settled, settle F work = .ok settled ∧ s = settled.state

theorem step_preserves_completion (F : Form) (s : State) (i : Input)
    (prior : s.isOpen = true → s.HasCompletedSettlement F) :
    (step F s i).state.isOpen = true → (step F s i).state.HasCompletedSettlement F := by
  by_cases refused : s.refuses i = true
  · simpa [step, refused] using prior
  · cases done : settle F (s.inputWork F i) with
    | error => simpa [step, refused, done] using prior
    | ok result =>
      intro _
      exact ⟨_, result, done, by simp [step, refused, done]⟩

theorem reachable_open_has_completed_settlement (F : Form) (inputs : List Input)
    (opened : (play F inputs).isOpen = true) : (play F inputs).HasCompletedSettlement F := by
  have preserve : ∀ (s : State) (history : List Input),
      (s.isOpen = true → s.HasCompletedSettlement F) →
      (play F history s).isOpen = true → (play F history s).HasCompletedSettlement F := by
    intro s history
    induction history generalizing s with
    | nil => exact fun prior opened => prior opened
    | cons i rest ih =>
      intro prior opened
      exact ih _ (step_preserves_completion F s i prior) opened
  exact preserve {} inputs (by simp) opened

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.finished_opens' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.finished_opens
/-- info: 'AutomatonModel.Engine.step_keeps_open' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.step_keeps_open
/-- info: 'AutomatonModel.Engine.reachable_open_has_completed_settlement' depends on axioms: [propext,
 Classical.choice,
 Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.reachable_open_has_completed_settlement
