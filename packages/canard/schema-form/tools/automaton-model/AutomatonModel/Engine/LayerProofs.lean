import AutomatonModel.Engine.SettlementProofs
import AutomatonModel.Engine.ObservationProofs

namespace AutomatonModel.Engine
open Shape (Slot)

private theorem firstDefault_attempts (places : List Place) (members : List AttachedRule)
    (w tested : Work) (candidate : Option (AttachedRule × Data))
    (h : firstDefault places members w = .ok (tested, candidate)) :
    tested = { w with triedDefaults := tested.triedDefaults } := by
  induction members generalizing w with
  | nil => cases h; rfl
  | cons member rest ih =>
    unfold firstDefault at h
    simp only [bind, Except.bind, pure, Except.pure] at h
    split at h
    · simp at h
    · split at h
      · cases h
        rfl
      · exact ih { w with triedDefaults := (member.place.slot, member.id) :: w.triedDefaults } h

theorem nextDefault_attempts (F : Form) (w tested : Work) (places : List Place)
    (candidate : Option (AttachedRule × Data))
    (h : nextDefault F w places = .ok (tested, candidate)) :
    tested = { w with triedDefaults := tested.triedDefaults } := by
  unfold nextDefault at h
  dsimp only at h
  split at h
  · cases h
    rfl
  split at h
  · cases h
    rfl
  split at h
  · exact firstDefault_attempts _ _ _ _ _ h
  · simp at h

private theorem gather_reports (w : Work) (places : List Place) (start done : InjectionLayer)
    (member : AttachedRule) (h : gatherInjection w places start member = .ok done) :
    done.working = { start.working with evaluations := done.working.evaluations } := by
  unfold gatherInjection InjectionSnapshot.gather at h
  split at h
  · dsimp only at h
    split at h
    · cases h
      rfl
    · simp only [bind, Except.bind, pure, Except.pure] at h
      split at h
      · simp at h
      · split at h <;> cases h <;> rfl
  · cases h
    rfl

theorem collect_records (F : Form) (w fired : Work) (places : List Place)
    (entries : List ProposedWrite) (h : collectInjections F places w = .ok (fired, entries)) :
    let members := F.injections places
    fired = { w with
      state := { w.state with reactions := updateReactions w.state.reactions (w.injectionObservations places members false) }
      scopedReactions := updateReactions w.scopedReactions (w.injectionObservations places members true)
      pauseReactions := updateReactions w.pauseReactions
        ((members.filter fun member => w.startedVisible (AttachedRule.place member)).map (w.injectionMemo places))
      evaluations := fired.evaluations } := by
  have gather : ∀ (members : List AttachedRule) (start finish : InjectionLayer),
      members.foldlM (gatherInjection w places) start = .ok finish →
      finish.working = { start.working with evaluations := finish.working.evaluations } := by
    intro members
    induction members with
    | nil =>
      intro start finish done
      cases done
      rfl
    | cons member rest ih =>
      intro start finish done
      simp only [List.foldlM_cons] at done
      cases found : gatherInjection w places start member with
      | error => simp [found, bind, Except.bind] at done
      | ok layer =>
        simp only [found, bind, Except.bind] at done
        have head := gather_reports w places start layer member found
        have tail := ih layer finish done
        conv => lhs; rw [tail, head]
  unfold collectInjections at h
  simp only [Work.snapshot_gather] at h
  cases found : (F.injections places).foldlM (gatherInjection w places) { working := w } with
  | error => simp [found, bind, Except.bind] at h
  | ok layer =>
    simp only [found, bind, Except.bind, pure, Except.pure, Except.ok.injEq, Prod.mk.injEq] at h
    obtain ⟨eq, _⟩ := h
    subst fired
    have phase := gather _ _ _ found
    dsimp only at phase ⊢
    conv => lhs; rw [phase]
    rfl

theorem collectLayer_records (F : Form) (w fired : Work) (places : List Place)
    (entries : List ProposedWrite) (h : collectLayer F places w = .ok (fired, entries)) :
    let members := F.injections places
    fired = { w with
      state := { w.state with reactions := updateReactions w.state.reactions (w.injectionObservations places members false) }
      scopedReactions := updateReactions w.scopedReactions (w.injectionObservations places members true)
      pauseReactions := updateReactions w.pauseReactions
        ((members.filter fun member => w.startedVisible (AttachedRule.place member)).map (w.injectionMemo places))
      evaluations := fired.evaluations
      budget := fired.budget
      caused := [] } := by
  unfold collectLayer at h
  let members := F.firingInjections w places
  change (w.admit places members >>= _) = _ at h
  cases admitted : w.admit places members with
  | error => simp [admitted, bind, Except.bind] at h
  | ok ledger =>
    simp only [admitted, bind, Except.bind] at h
    have observed := collect_records F ledger fired places entries h
    have same := w.admit_eq ledger places members admitted
    have budget := congrArg Work.budget observed
    change fired.budget = ledger.budget at budget
    dsimp only at observed ⊢
    rw [budget]
    conv => lhs; rw [observed, same]
    rfl

private theorem gather_off (snapshot : InjectionSnapshot) (layer : InjectionLayer) (member : AttachedRule)
    (off : snapshot.work.automatic = false) : snapshot.gather layer member = .ok layer := by
  cases kind : member.rule.kind <;>
    simp [InjectionSnapshot.gather, kind, off, pure, Except.pure]

theorem collectLayer_disabled (F : Form) (w fired : Work) (places : List Place) (entries : List ProposedWrite)
    (off : w.automatic = false) (done : collectLayer F places w = .ok (fired, entries)) :
    fired.automatic = false ∧ fired.log = w.log ∧ entries = [] := by
  have empty : F.firingInjections w places = [] := by simp [Form.firingInjections, off]
  unfold collectLayer at done
  rw [empty] at done
  cases admission : w.admit places [] with
  | error => simp [admission, bind, Except.bind] at done
  | ok admitted =>
    have same := w.admit_eq admitted places [] admission
    have stillOff : admitted.automatic = false := by rw [same]; exact off
    have kept : admitted.log = w.log := by rw [same]
    simp only [admission, bind, Except.bind] at done
    unfold collectInjections at done
    have fold (members : List AttachedRule) (initial : InjectionLayer) :
        members.foldlM (admitted.injectionSnapshot places).gather initial = .ok initial := by
      induction members generalizing initial with
      | nil => rfl
      | cons member tail ih =>
        have gathered := gather_off (admitted.injectionSnapshot places) initial member stillOff
        simp only [List.foldlM_cons, gathered, bind, Except.bind]
        exact ih _
    dsimp only at done
    simp only [fold, bind, Except.bind, pure, Except.pure] at done
    cases done
    exact ⟨stillOff, kept, rfl⟩

private theorem Work.writeScalar_effect (w : Work) (places : List Place) (slot : Slot) (value : Reading)
    (cause : Nat) (owner : WriteOwner) :
    let next := w.writeScalar places slot value cause owner
    next.log.length = w.log.length + 1 ∨ next = { w with writes := next.writes } := by
  unfold Work.writeScalar
  dsimp only
  split
  · exact Or.inr rfl
  · split
    · split
      · exact Or.inr rfl
      · exact Or.inl (by simp [Work.captureVisibleWrite])
    · exact Or.inl (by simp [Work.captureVisibleWrite])

private theorem Work.writeWholeAnswer_effect (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (cause : Nat) (owner : WriteOwner) :
    let next := w.writeWholeAnswer places slot value cause owner
    w.log.length < next.log.length ∨ next = { w with writes := next.writes } := by
  unfold Work.writeWholeAnswer
  dsimp only
  split
  · exact Or.inr rfl
  · split
    · split
      · exact Or.inr rfl
      · exact Or.inl (by simp [Work.finishWholeWrite, wholeJournal])
    · exact Or.inl (by simp [Work.finishWholeWrite, wholeJournal])

private theorem Work.writeAnswerAt_effect (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (cause : Nat) (owner : WriteOwner) :
    let next := w.writeAnswerAt places slot value cause owner
    w.log.length < next.log.length ∨ next = { w with writes := next.writes } := by
  by_cases closed : places.any (·.ownsDataBelow slot) = true
  · simp [Work.writeAnswerAt, closed]
  · cases value <;> simp only [Work.writeAnswerAt, ite_eq_right closed]
    all_goals first
    | exact w.writeWholeAnswer_effect places slot _ cause owner
    | split
      · exact w.writeWholeAnswer_effect places slot _ cause owner
      · apply (w.writeScalar_effect places slot _ cause owner).imp_left
        exact fun h => h ▸ Nat.lt_succ_self _


private theorem Work.writeAnswer_effect (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (cause : Nat) (owner : WriteOwner) :
    let next := w.writeAnswer places slot value cause owner
    w.log.length < next.log.length ∨ next = { w with writes := next.writes } := by
  have visit (parts : List (Slot × Data)) (start : Work) :
      let next := parts.foldl (fun next (target, part) =>
        next.writeAnswerAt places target part cause owner) start
      start.log.length < next.log.length ∨ next = { start with writes := next.writes } := by
    induction parts generalizing start with
    | nil => exact Or.inr rfl
    | cons head rest ih =>
      let middle := start.writeAnswerAt places head.1 head.2 cause owner
      let next := rest.foldl (fun next (target, part) =>
        next.writeAnswerAt places target part cause owner) middle
      change start.log.length < next.log.length ∨ next = { start with writes := next.writes }
      have first : start.log.length < middle.log.length ∨ middle = { start with writes := middle.writes } :=
        start.writeAnswerAt_effect places head.1 head.2 cause owner
      have second : middle.log.length < next.log.length ∨ next = { middle with writes := next.writes } :=
        ih middle
      rcases first with grows | same <;> rcases second with more | final
      · exact Or.inl (Nat.lt_trans grows more)
      · exact Or.inl ((congrArg (fun work : Work => work.log.length) final).symm ▸ grows)
      · exact Or.inl ((congrArg (fun work : Work => work.log.length) same) ▸ more)
      · exact Or.inr (final.trans (congrArg (fun work : Work => { work with writes := next.writes }) same))
  exact visit _ w

private theorem applyInjection_effect (F : Form) (places : List Place) (w : Work) (e : ProposedWrite) :
    let next := applyInjection F places w e
    w.log.length < next.log.length ∨ next = { w with writes := next.writes } := by
  let written := w.writeAnswer places e.slot e.value w.state.clock (.injection e.rule)
  rcases w.writeAnswer_effect places e.slot e.value w.state.clock (.injection e.rule) with
    grows | unchanged
  · change w.log.length < written.log.length at grows
    left
    unfold applyInjection Work.inheritWrite
    dsimp only
    split <;> exact grows
  · change written = { w with writes := written.writes } at unchanged
    have same := congrArg (fun x : Work => x.log.length) unchanged
    change written.log.length = w.log.length at same
    have effect : applyInjection F places w e = written := by
      unfold applyInjection Work.inheritWrite
      change (if written.log.length == w.log.length then written else _) = written
      simp only [same, beq_self_eq_true, ite_true]
    right
    simpa only [effect] using unchanged

theorem applyInjections_dry (F : Form) (places : List Place) (w : Work) (entries : List ProposedWrite) :
    let next := applyInjections F places w entries
    w.log.length ≤ next.log.length ∧
      (next.log.length = w.log.length → next = { w with writes := next.writes }) := by
  induction entries generalizing w with
  | nil =>
    exact ⟨Nat.le_refl _, fun _ => rfl⟩
  | cons e rest ih =>
    let wrote := applyInjection F places w e
    let next := applyInjections F places wrote rest
    change w.log.length ≤ next.log.length ∧
      (next.log.length = w.log.length → next = { w with writes := next.writes })
    have restFlow := ih wrote
    rcases applyInjection_effect F places w e with
      grows | unchanged
    · change w.log.length < wrote.log.length at grows
      have monotone : wrote.log.length ≤ next.log.length := restFlow.1
      have strictly : w.log.length < next.log.length := by omega
      exact ⟨Nat.le_of_lt strictly, fun equal => False.elim (Nat.ne_of_lt strictly equal.symm)⟩
    · change wrote = { w with writes := wrote.writes } at unchanged
      have same := congrArg Work.log unchanged
      change wrote.log = w.log at same
      have monotone : wrote.log.length ≤ next.log.length := restFlow.1
      rw [same] at monotone
      refine ⟨monotone, ?_⟩
      intro noChange
      calc
        next = { wrote with writes := next.writes } :=
          restFlow.2 (noChange.trans (congrArg List.length same).symm)
        _ = { w with writes := next.writes } :=
          congrArg (fun w' : Work => { w' with writes := next.writes }) unchanged

private theorem oneDeparture_records (w done : Work) (member : AttachedRule)
    (h : oneDeparture w member = .ok done) :
    done = { w with departed := done.departed, evaluations := done.evaluations } := by
  unfold oneDeparture at h
  split at h
  · simp only [bind, Except.bind, pure, Except.pure] at h
    split at h
    · simp at h
    · cases h
      rfl
  · cases h
    rfl

theorem applyDepartures_records (F : Form) (w next : Work) (places : List Place)
    (h : applyDepartures F w places = .ok next) :
    next = { w with departed := next.departed, evaluations := next.evaluations } := by
  have scan : ∀ (members : List AttachedRule) (start done : Work),
      members.foldlM oneDeparture start = .ok done →
      done = { start with departed := done.departed, evaluations := done.evaluations } := by
    intro members
    induction members with
    | nil =>
      intro start done h
      cases h
      rfl
    | cons m rest ih =>
      intro start done h
      simp only [List.foldlM_cons] at h
      cases found : oneDeparture start m with
      | error => simp [found, bind, Except.bind] at h
      | ok current =>
        simp only [found, bind, Except.bind] at h
        have one := oneDeparture_records start current m found
        have tail := ih current done h
        exact tail.trans (congrArg (fun w' : Work =>
          { w' with departed := done.departed, evaluations := done.evaluations }) one)
  unfold applyDepartures at h
  dsimp only at h
  split at h
  · cases h
    rfl
  · exact scan _ { w with departed := [] } _ h

theorem Form.attached_place (F : Form) (places : List Place) (member : AttachedRule)
    (present : member ∈ F.attachedRules places) : member.place ∈ places := by
  unfold Form.attachedRules at present
  obtain ⟨⟨_, declaration⟩, _, declared⟩ := List.mem_flatMap.mp present
  obtain ⟨p, owned, chosen⟩ := List.mem_flatMap.mp declared
  split at chosen
  · obtain ⟨⟨rule, index⟩, _, chose⟩ := List.mem_filterMap.mp chosen
    change (if F.ruleApplies p.selected declaration index rule then
      some ⟨p, (declaration, index), rule⟩ else none) = some member at chose
    by_cases applies : F.ruleApplies p.selected declaration index rule = true
    · simp only [applies, ite_true, Option.some.injEq] at chose
      rw [← chose]
      exact owned
    · simp [applies] at chose
  · simp at chosen

private theorem oneDeparture_names (w done : Work) (member : AttachedRule) (slot : Slot)
    (h : oneDeparture w member = .ok done) (ended : slot ∈ done.departed) :
    slot ∈ w.departed ∨ slot = member.place.slot := by
  unfold oneDeparture at h
  split at h
  · simp only [bind, Except.bind, pure, Except.pure] at h
    split at h
    · contradiction
    · cases h
      rcases List.mem_cons.mp ended with here | prior
      · exact Or.inr here
      · exact Or.inl prior
  · cases h; exact Or.inl ended

theorem applyDepartures_names (F : Form) (w done : Work) (places : List Place) (slot : Slot)
    (h : applyDepartures F w places = .ok done) (ended : slot ∈ done.departed) :
    ∃ p ∈ w.baseline.live, p.slot = slot ∧ places.find? (·.slot == slot) = none := by
  have scan : ∀ (rules : List AttachedRule) (before next : Work),
      rules.foldlM oneDeparture before = .ok next → slot ∈ next.departed →
      slot ∈ before.departed ∨ ∃ rule ∈ rules, slot = rule.place.slot := by
    intro rules
    induction rules with
    | nil => intro before next finished member; cases finished; exact Or.inl member
    | cons rule rest ih =>
      intro before next finished member
      simp only [List.foldlM_cons] at finished
      cases advanced : oneDeparture before rule with
      | error => simp [advanced, bind, Except.bind] at finished
      | ok middle =>
        simp only [advanced, bind, Except.bind] at finished
        rcases ih middle next finished member with existing | ⟨found, foundIn, same⟩
        · rcases oneDeparture_names before middle rule slot advanced existing with old | current
          · exact Or.inl old
          · exact Or.inr ⟨rule, List.mem_cons_self, current⟩
        · exact Or.inr ⟨found, List.mem_cons_of_mem _ foundIn, same⟩
  unfold applyDepartures at h
  dsimp only at h
  split at h
  · cases h; cases ended
  · rcases scan _ _ _ h ended with impossible | ⟨rule, listed, same⟩
    · cases impossible
    · have vanished := F.attached_place _ rule listed
      have found := List.mem_filter.mp vanished
      have absent := (Bool.and_eq_true_iff.mp (Bool.and_eq_true_iff.mp found.2).1).1
      refine ⟨rule.place, found.1, same.symm, List.find?_eq_none.mpr ?_⟩
      intro p present
      rw [same]
      have missing : places.any (·.slot == rule.place.slot) = false := by
        cases test : places.any (·.slot == rule.place.slot) <;> simp_all
      exact List.any_eq_false.mp missing p present

theorem SettlementEnd.tested_eq (last : SettlementEnd F result) :
    last.tested = { last.solved with triedDefaults := last.tested.triedDefaults } :=
  nextDefault_attempts F _ _ _ _ last.defaults

theorem SettlementEnd.endpoint_eq (last : SettlementEnd F result) :
    let w := last.solved
    let places := w.project F
    let members := F.injections places
    last.endpoint = { w with
      state := { w.state with reactions := updateReactions w.state.reactions (w.injectionObservations places members false) }
      scopedReactions := updateReactions w.scopedReactions (w.injectionObservations places members true)
      pauseReactions := updateReactions w.pauseReactions
        ((members.filter fun member => w.startedVisible (AttachedRule.place member)).map (w.injectionMemo places))
      triedDefaults := last.tested.triedDefaults
      evaluations := last.endpoint.evaluations
      departed := last.endpoint.departed
      writes := last.endpoint.writes
      budget := last.fired.budget
      caused := [] } := by
  have phase := collectLayer_records F last.tested last.fired (last.solved.project F) last.entries last.injections
  have dry := (applyInjections_dry F (last.solved.project F) last.fired last.entries).2 last.dry
  have endPhase := applyDepartures_records F _ _ _ last.departures
  let update := fun w : Work => { w with
    writes := last.endpoint.writes
    departed := last.endpoint.departed
    evaluations := last.endpoint.evaluations }
  let places := last.solved.project F
  let members : List AttachedRule := F.injections places
  let firedUpdate := fun w : Work => { w with
    state := { w.state with reactions := updateReactions w.state.reactions (w.injectionObservations places members false) }
    scopedReactions := updateReactions w.scopedReactions (w.injectionObservations places members true)
    pauseReactions := updateReactions w.pauseReactions
      ((members.filter fun member => w.startedVisible (AttachedRule.place member)).map (w.injectionMemo places))
    evaluations := last.fired.evaluations
    budget := last.fired.budget
    caused := [] }
  have writes := congrArg Work.writes endPhase
  change last.endpoint.writes = (applyInjections F (last.solved.project F) last.fired last.entries).writes at writes
  calc
    last.endpoint = update (applyInjections F (last.solved.project F) last.fired last.entries) := by
      unfold update
      rw [writes]
      exact endPhase
    _ = update last.fired := by
      have mapped := congrArg update dry
      exact mapped
    _ = update (firedUpdate last.tested) := congrArg update phase
    _ = _ := by
      have mapped := congrArg (fun w' => update (firedUpdate w')) last.tested_eq
      exact mapped

end AutomatonModel.Engine
