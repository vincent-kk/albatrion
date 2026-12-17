import AutomatonModel.Engine.ProvisionalProofs
import AutomatonModel.Engine.LayerProofs

namespace AutomatonModel.Engine
open Shape (Slot)

private theorem Form.attachedAnswers_width (F : Form) (places : List Place) (member : AttachedRule)
    (attached : member ∈ F.attachedRules places) (width : Nat) (responses : F.AnswersFit width) :
    ∀ inputs value, member.rule.formula.run inputs = .set (some value) → value.toTree.FitsWidth width := by
  unfold Form.attachedRules at attached
  obtain ⟨⟨d, index⟩, inForm, present⟩ := List.mem_flatMap.mp attached
  obtain ⟨p, _, here⟩ := List.mem_flatMap.mp present
  dsimp only at here
  split at here
  · obtain ⟨⟨rule, order⟩, inRules, chosen⟩ := List.mem_filterMap.mp here
    dsimp only at chosen
    split at chosen
    · cases chosen
      have declared : d ∈ F.declarations := by
        have h := (List.mem_map (f := Prod.fst)).mpr ⟨_, inForm, rfl⟩
        rwa [List.zipIdx_map_fst] at h
      have belongs : rule ∈ d.rules := by
        have h := (List.mem_map (f := Prod.fst)).mpr ⟨_, inRules, rfl⟩
        rwa [List.zipIdx_map_fst] at h
      exact responses d declared rule belongs
    · contradiction
  · contradiction

private theorem defaultAnswer_source (w : Work) (places : List Place) (head member : AttachedRule) (value : Data)
    (done : defaultAnswer w places head = .ok (some (member, value))) :
    member = head ∧ ∃ inputs, member.rule.formula.run inputs = .set (some value) := by
  unfold defaultAnswer at done
  dsimp only at done
  simp only [bind, Except.bind, pure, Except.pure] at done
  cases given : head.rule.formula.run (head.rule.formula.reads.map (w.read places head.place.slot)) with
  | threw | keep => simp [given, Answer.checked] at done
  | set reading =>
    cases reading with
    | none => simp [given, Answer.checked] at done
    | some data =>
      simp only [given, Answer.checked] at done
      split at done
      · cases Except.ok.inj done
      · split at done
        · simp at done
        · obtain ⟨rfl, rfl⟩ := Prod.mk.inj (Option.some.inj (Except.ok.inj done))
          exact ⟨rfl, _, given⟩

private theorem nextDefault_selected (F : Form) (w tested : Work) (places : List Place)
    (member : AttachedRule) (value : Data)
    (h : nextDefault F w places = .ok (tested, some (member, value))) :
    member ∈ F.attachedRules places ∧ ∃ inputs, member.rule.formula.run inputs = .set (some value) := by
  have first (ready : List AttachedRule) (working : Work)
      (run : firstDefault places ready working = .ok (tested, some (member, value))) :
      member ∈ ready ∧ ∃ inputs, member.rule.formula.run inputs = .set (some value) := by
    induction ready generalizing working with
    | nil => simp [firstDefault] at run
    | cons head rest ih =>
      unfold firstDefault at run
      simp only [bind, Except.bind, pure, Except.pure] at run
      split at run
      · contradiction
      · split at run
        · rename_i eq found success
          have same : eq = some (member, value) := (Prod.mk.inj (Except.ok.inj run)).2
          rw [same] at found
          obtain ⟨rfl, reads⟩ := defaultAnswer_source working places head member value found
          exact ⟨List.mem_cons_self, reads⟩
        · obtain ⟨belongs, reads⟩ := ih _ run
          exact ⟨List.mem_cons_of_mem _ belongs, reads⟩
  unfold nextDefault at h
  dsimp only at h
  split at h
  · simp [pure, Except.pure] at h
  split at h
  · simp [pure, Except.pure] at h
  split at h
  · obtain ⟨listed, reads⟩ := first _ _ h
    obtain ⟨index, _, selected⟩ := List.mem_filterMap.mp (List.mem_filter.mp listed).1
    rcases List.mem_append.mp (List.mem_of_getElem? selected) with ready | pending
    · exact ⟨(List.mem_filter.mp ready).1, reads⟩
    · have excluded := (List.mem_filter.mp pending).2
      have active := (List.mem_filter.mp listed).2
      simp [active] at excluded
  · contradiction

private theorem Work.inheritWrite_width (before after : Work) (places : List Place)
    (ancestry : Ancestry) (width : Nat) (within : after.ArraysWithin width) :
    (before.inheritWrite after places ancestry).ArraysWithin width := by
  unfold Work.inheritWrite Work.inheritSolved
  split <;> exact within

private theorem Work.finishDefault_width (working written : Work) (slot : Slot) (width : Nat)
    (within : written.ArraysWithin width) : (working.finishDefault written slot).ArraysWithin width := by
  unfold Work.finishDefault
  dsimp only
  split <;> exact within

theorem offerDefault_preserves_source_width (F : Form) (w tested next : Work)
    (member : AttachedRule) (value : Data) (width : Nat) (within : w.ArraysWithin width)
    (authored : F.positionWidth ≤ width) (responses : F.AnswersFit width)
    (found : nextDefault F w (w.project F) = .ok (tested, some (member, value)))
    (done : offerDefault F tested (w.project F) member value = .ok next) :
    next.ArraysWithin width := by
  obtain ⟨attached, inputs, answer⟩ := nextDefault_selected F w tested _ _ _ found
  have atPlace := F.project_positions w.state w.overlay member.place (F.attached_place _ member attached)
  have fits := F.attachedAnswers_width _ member attached width responses inputs value answer
  have testedWithin : tested.ArraysWithin width := by
    rw [nextDefault_attempts F w tested _ _ found]
    exact within
  unfold offerDefault at done
  cases admitted : tested.admit (w.project F) [member] with
  | error => simp [admitted, bind, Except.bind] at done
  | ok allowed =>
    simp only [admitted, bind, Except.bind, pure, Except.pure, Except.ok.injEq] at done
    subst next
    apply Work.inheritWrite_width
    have allowedWithin : allowed.ArraysWithin width := by
      rw [tested.admit_eq allowed _ _ admitted]
      exact testedWithin
    let caller := (member.place.slot, member.id)
    let working := { allowed.report (.default caller) with
      defaulted := (member.place.slot, member.place.pattern, member.place.kind) :: allowed.defaulted }
    apply Work.finishDefault_width
    exact working.writeAnswer_width (w.project F) member.place.slot value
      allowed.state.clock width (.default caller) allowedWithin
      (SlotPositionsWithin.mono _ _ _ atPlace authored) fits

private theorem SlotPositionsWithin.climb (n : Nat) (slot : Slot) (width : Nat)
    (within : SlotPositionsWithin width slot) : SlotPositionsWithin width (climb n slot) := by
  induction n generalizing slot with
  | zero => exact within
  | succ n ih =>
    apply ih
    cases slot <;> simp_all [ownerOf, SlotPositionsWithin]

private theorem SlotPositionsWithin.descend (slot : Slot) (path : List String) (width : Nat)
    (within : SlotPositionsWithin width slot) : SlotPositionsWithin width (descend slot path) := by
  induction path generalizing slot with
  | nil => exact within
  | cons key rest ih => exact ih (.prop slot key) within

private theorem gatherInjection_targets (F : Form) (w : Work) (layer next : InjectionLayer)
    (member : AttachedRule) (attached : member ∈ F.injections (w.project F))
    (width : Nat) (answers : F.AnswersFit width)
    (past : ∀ e ∈ layer.entries, SlotPositionsWithin F.positionWidth e.slot ∧ e.value.toTree.FitsWidth width)
    (done : gatherInjection w (w.project F) layer member = .ok next) :
    ∀ e ∈ next.entries, SlotPositionsWithin F.positionWidth e.slot ∧ e.value.toTree.FitsWidth width := by
  unfold gatherInjection InjectionSnapshot.gather at done
  split at done
  · dsimp only at done
    split at done
    · cases done
      exact past
    · simp only [bind, Except.bind, pure, Except.pure] at done
      split at done
      · contradiction
      · rename_i result asked
        split at done
        · cases done
          intro e listed
          rcases List.mem_append.mp listed with older | new
          · exact past e older
          · cases List.mem_singleton.mp new
            have known := (List.mem_filter.mp attached).1
            refine ⟨?_, ?_⟩
            · apply SlotPositionsWithin.descend
              apply SlotPositionsWithin.climb
              apply F.project_positions
              exact F.attached_place _ member known
            · change (RuleAnswer.set (some _)).FitsWidth width
              exact Answer.checked_width _ member.rule.formula.run _ _ width
                (F.attachedAnswers_width _ member known width answers) asked
        · cases done
          exact past
  · cases done
    exact past

private theorem collectInjections_targets (F : Form) (w : Work) (layer : InjectionLayer)
    (width : Nat) (answers : F.AnswersFit width) (finish : (F.injections (w.project F)).foldlM (gatherInjection w (w.project F))
      {working := w} = .ok layer) : ∀ e ∈ layer.entries, SlotPositionsWithin F.positionWidth e.slot ∧ e.value.toTree.FitsWidth width := by
  let members := F.injections (w.project F)
  have scan (group : List AttachedRule) (start finish : InjectionLayer)
      (included : ∀ member ∈ group, member ∈ members)
      (past : ∀ e ∈ start.entries, SlotPositionsWithin F.positionWidth e.slot ∧ e.value.toTree.FitsWidth width)
      (done : group.foldlM (gatherInjection w (w.project F)) start = .ok finish) :
      ∀ e ∈ finish.entries, SlotPositionsWithin F.positionWidth e.slot ∧ e.value.toTree.FitsWidth width := by
    induction group generalizing start with
    | nil => cases done; exact past
    | cons member rest ih =>
      simp only [List.foldlM_cons] at done
      cases one : gatherInjection w (w.project F) start member with
      | error => simp [one, bind, Except.bind] at done
      | ok next =>
        simp only [one, bind, Except.bind] at done
        exact ih next (fun rule mem => included rule (List.mem_cons_of_mem _ mem))
          (gatherInjection_targets F w start next member (included member List.mem_cons_self) width answers past one) done
  exact scan members _ layer (fun _ h => h) (by simp) finish

private theorem collectLayer_targets (F : Form) (w tested fired : Work) (entries : List ProposedWrite)
    (width : Nat) (answers : F.AnswersFit width) (testedFrom : nextDefault F w (w.project F) = .ok (tested, none))
    (done : collectLayer F (w.project F) tested = .ok (fired, entries)) :
    ∀ e ∈ entries, SlotPositionsWithin F.positionWidth e.slot ∧ e.value.toTree.FitsWidth width := by
  unfold collectLayer at done
  generalize eq : tested.admit (w.project F) _ = admitted at done
  cases admitted with
  | error => contradiction
  | ok working =>
    simp only [bind, Except.bind, collectInjections, Work.snapshot_gather] at done
    have same : w.project F = working.project F := by
      rw [tested.admit_eq working _ _ eq, nextDefault_attempts F w tested _ _ testedFrom]
      rfl
    rw [same] at done
    generalize scan : (F.injections (working.project F)).foldlM (gatherInjection working (working.project F))
      {working := working} = collected at done
    cases collected with
    | error => contradiction
    | ok layer =>
      simp only [pure, Except.pure, Except.ok.injEq, Prod.mk.injEq] at done
      rw [← done.2]
      exact collectInjections_targets F working layer width answers scan

theorem applyInjections_preserves_source_width (F : Form) (w tested fired : Work)
    (entries : List ProposedWrite) (width : Nat) (within : w.ArraysWithin width)
    (authored : F.positionWidth ≤ width) (responses : F.AnswersFit width)
    (testedFrom : nextDefault F w (w.project F) = .ok (tested, none))
    (collected : collectLayer F (w.project F) tested = .ok (fired, entries)) :
    (applyInjections F (w.project F) fired entries).ArraysWithin width := by
  have firedWithin : fired.ArraysWithin width := by
    rw [collectLayer_records F tested fired _ entries collected,
      nextDefault_attempts F w tested _ _ testedFrom]
    exact within
  have applyAll (xs : List ProposedWrite) (start : Work) (initial : start.ArraysWithin width)
      (targets : ∀ e ∈ xs, SlotPositionsWithin F.positionWidth e.slot ∧ e.value.toTree.FitsWidth width) :
      (applyInjections F (w.project F) start xs).ArraysWithin width := by
    induction xs generalizing start with
    | nil => exact initial
    | cons entry rest ih =>
      refine ih _ ?_ (fun e mem => targets e (List.mem_cons_of_mem _ mem))
      unfold applyInjection
      apply Work.inheritWrite_width
      have bound := targets entry List.mem_cons_self
      exact start.writeAnswer_width _ _ _ _ _ _ initial
        (SlotPositionsWithin.mono _ _ _ bound.1 authored) bound.2
  exact applyAll entries fired firedWithin (collectLayer_targets F w tested fired entries width responses testedFrom collected)

theorem settleWithin_bounded_width (F : Form) (fuel : Nat) (w next : Work) (width : Nat)
    (within : w.ArraysWithin width) (baseline : w.baseline.ArraysWithin width)
    (authored : F.positionWidth ≤ width) (responses : F.AnswersFit width) (valid : w.state.Valid)
    (done : settleWithin F fuel w = .ok next) : next.ArraysWithin width := by
  induction fuel generalizing w with
  | zero => contradiction
  | succ fuel ih =>
    unfold settleWithin at done
    cases solved : solve F w with
    | error => simp [solved, bind, Except.bind] at done
    | ok current =>
      simp only [solved, bind, Except.bind] at done
      let places := current.project F
      have solvedWidth := solve_preserves_source_width F w current width within authored responses solved
      have flow := solve_valid F w current valid solved
      cases chosen : nextDefault F current places with
      | error => simp [chosen, places] at done
      | ok answer =>
        obtain ⟨tested, candidate⟩ := answer
        change (nextDefault F current places >>= _) = .ok next at done
        simp only [chosen, bind, Except.bind] at done
        have tried := nextDefault_attempts F current tested places candidate chosen
        have testedValid : tested.state.Valid := by rw [tried]; exact flow.valid
        cases candidate with
        | some candidate =>
          obtain ⟨member, value⟩ := candidate
          change (offerDefault F tested places member value >>= _) = .ok next at done
          cases given : offerDefault F tested places member value with
          | error => simp [given, bind, Except.bind] at done
          | ok credited =>
            simp only [given, bind, Except.bind] at done
            have creditedWidth := offerDefault_preserves_source_width F current tested credited member value
              width solvedWidth authored responses chosen given
            let advance := { credited with previousSolve := some ⟨current.state, current.overlay⟩ }
            have defaultFlow := offerDefault_valid F tested credited places member value testedValid given
            have baselineWidth : advance.baseline.ArraysWithin width := by
              change credited.baseline.ArraysWithin width
              rw [defaultFlow.baseline, tried, flow.baseline]
              exact baseline
            exact ih advance creditedWidth baselineWidth
              defaultFlow.valid done
        | none =>
          dsimp only at done
          split at done
          · exact ih _ (by rw [tried]; exact solvedWidth) (by rw [tried, flow.baseline]; exact baseline)
              (by rw [tried]; exact flow.valid) done
          · change (collectLayer F places tested >>= _) = .ok next at done
            cases layer : collectLayer F places tested with
            | error => simp [layer, bind, Except.bind] at done
            | ok batch =>
              obtain ⟨fired, entries⟩ := batch
              simp only [layer, bind, Except.bind] at done
              have applied := applyInjections_preserves_source_width F current tested fired entries width
                solvedWidth authored responses chosen layer
              have firedSame := collectLayer_records F tested fired places entries layer
              have firedValid : fired.state.Valid := by rw [firedSame, tried]; exact flow.valid
              have applyFlow := applyInjections_valid F places entries fired firedValid
              have appliedBaseline : (applyInjections F places fired entries).baseline.ArraysWithin width := by
                rw [applyFlow.baseline, firedSame, tried, flow.baseline]
                exact baseline
              split at done
              · change (applyDepartures F (applyInjections F places fired entries) places >>= _) = .ok next at done
                cases departed : applyDepartures F (applyInjections F places fired entries) places with
                | error => simp [departed, bind, Except.bind] at done
                | ok endpoint =>
                  simp only [departed, bind, Except.bind, pure, Except.pure, Except.ok.injEq] at done
                  subst next
                  have same := applyDepartures_records F _ endpoint places departed
                  refine ⟨?_, ?_⟩
                  · exact endpoint.publish_width _ _ (by rw [same]; exact applied)
                      (by rw [same]; exact appliedBaseline)
                  · rw [same]
                    exact applied.2
              · let written := applyInjections F places fired entries
                let advance := { written with
                  wave := written.wave + 1
                  freshDefault := none
                  previousSolve := some ⟨current.state, current.overlay⟩ }
                exact ih advance applied appliedBaseline applyFlow.valid done

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.settleWithin_bounded_width' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.settleWithin_bounded_width
