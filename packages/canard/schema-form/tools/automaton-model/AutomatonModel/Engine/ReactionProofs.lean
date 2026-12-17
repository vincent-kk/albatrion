import AutomatonModel.Engine.LayerProofs

namespace AutomatonModel.Engine

theorem Form.injection_place (F : Form) (places : List Place) (m : AttachedRule)
    (member : m ∈ F.injections places) : m.place ∈ places :=
  F.attached_place places m (List.mem_filter.mp member).1

private theorem observations_record (F : Form) (w : Work) (places : List Place)
    (unique : (places.map Place.slot).Nodup) (m : AttachedRule) (member : m ∈ F.injections places)
    (replacement : Bool) (eligible : (!(w.state.replacementScope m.place.lineage).isEmpty) = replacement)
    (before : List Memo) :
    ((updateReactions before (w.injectionObservations places (F.injections places) replacement)).find?
      (·.matches m.place m.id)).any (·.seen == (w.injectionMemo places m).seen) = true := by
  let observed := w.injectionObservations places (F.injections places) replacement
  have recorded : w.injectionMemo places m ∈ observed := by
    apply List.mem_map.mpr
    refine ⟨m, List.mem_filter.mpr ⟨member, ?_⟩, rfl⟩
    simp [Work.injectionSnapshot, eligible]
  have accepted : (w.injectionMemo places m).matches m.place m.id = true := by
    simp [Work.injectionMemo, InjectionSnapshot.memo, Memo.matches, Memo.forPlace]
  have same (memo : Memo) (present : memo ∈ observed) (matches_m : memo.matches m.place m.id = true) :
      memo.seen = (w.injectionMemo places m).seen := by
    obtain ⟨other, otherMem, rfl⟩ := List.mem_map.mp present
    have his := F.injection_place places other (List.mem_filter.mp otherMem).1
    have mine := F.injection_place places m member
    simp only [InjectionSnapshot.memo, Memo.forPlace, Memo.matches, Bool.and_eq_true, beq_iff_eq] at matches_m
    have hisFind := findPlace_of_mem unique his
    rw [matches_m.1.1.1, findPlace_of_mem unique mine] at hisFind
    have eq := Option.some.inj hisFind
    simp [Work.injectionMemo, InjectionSnapshot.memo, Memo.forPlace, eq]
  have matchesSubscription : (fun old : Memo => old.subscription == (w.injectionMemo places m).subscription) =
      (·.matches m.place m.id) := by
    funext old
    apply Bool.eq_iff_iff.mpr
    simp [Memo.subscription, Memo.matches, Work.injectionMemo, InjectionSnapshot.memo, Memo.forPlace,
      Bool.and_eq_true, beq_iff_eq, and_assoc]
  unfold updateReactions
  change ((if observed.all (Memo.alreadyRecorded before) then before else observed ++ _).find? _).any _ = true
  split
  · rename_i current
    have old := beq_iff_eq.mp (List.all_eq_true.mp current _ recorded)
    change before.find? (fun old => old.subscription == (w.injectionMemo places m).subscription) =
      some (w.injectionMemo places m) at old
    rw [matchesSubscription] at old
    simp [old]
  · rw [List.find?_append]
    cases chosen : observed.find? (·.matches m.place m.id) with
    | none => exact False.elim (List.find?_eq_none.mp chosen _ recorded accepted)
    | some memo =>
      have matched := List.find?_some chosen
      have val := same memo (List.mem_of_find?_eq_some chosen) matched
      simp [val, Option.or]

theorem SettlementEnd.reactions_current (last : SettlementEnd F result)
    (unique : ((last.solved.project F).map Place.slot).Nodup) (m : AttachedRule)
    (member : m ∈ F.injections (last.solved.project F)) :
    last.endpoint.injectionCurrent (last.solved.project F) m = true := by
  rw [last.endpoint_eq]
  dsimp only
  unfold Work.injectionCurrent InjectionSnapshot.current Work.oldReaction InjectionSnapshot.memo
  dsimp only
  split
  · rename_i notReplaced
    change (last.solved.state.replacementScope m.place.lineage).isEmpty = true at notReplaced
    have old : (!(last.solved.state.replacementScope m.place.lineage).isEmpty) = false := by
      rw [notReplaced]
      rfl
    exact observations_record F last.solved (last.solved.project F) unique m member false old _
  · rename_i replaced
    change ¬(last.solved.state.replacementScope m.place.lineage).isEmpty = true at replaced
    have fresh : (!(last.solved.state.replacementScope m.place.lineage).isEmpty) = true := by
      cases h : (last.solved.state.replacementScope m.place.lineage).isEmpty <;> simp [h] at replaced ⊢
    exact observations_record F last.solved (last.solved.project F) unique m member true fresh _

theorem Work.publication_injection_current (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (m : AttachedRule)
    (member : m ∈ F.injections (w.project F)) :
    ((w.publish (w.project F)).startWork false).injectionCurrent (w.project F) m = w.injectionCurrent (w.project F) m := by
  have place := F.injection_place (w.project F) m member
  have found := w.published_reaction_lookup F unique m.place place m.id
  have noReplacement := w.published_no_replacement F unique m.place place
  have prior : ((w.publish (w.project F)).startWork false).oldReaction m.place m.id =
      w.oldReaction m.place m.id := by
    unfold Work.oldReaction
    change (if ((w.publish (w.project F)).replacementScope m.place.lineage).isEmpty then
      (w.publish (w.project F)).reactions else []).find? (·.matches m.place m.id) = _
    rw [noReplacement]
    exact found
  have reading := w.publication_read F unique m.place.slot (.value 0 [])
  unfold Work.injectionCurrent InjectionSnapshot.current InjectionSnapshot.memo Work.injectionSnapshot
  dsimp only
  rw [prior]
  change (w.oldReaction m.place m.id).any
    (·.seen == (Memo.forPlace m.place m.id [(w.publish (w.project F)).read (w.project F) m.place.slot (.value 0 [])]).seen) = _
  rw [reading]
  rfl

theorem collectInjections_idle (F : Form) (w : Work) (places : List Place)
    (current : ∀ m ∈ F.injections places, w.injectionCurrent places m = true) :
    let members := F.injections places
    collectInjections F places w = .ok
      ({ w with
        state := { w.state with reactions := updateReactions w.state.reactions (w.injectionObservations places members false) }
        scopedReactions := updateReactions w.scopedReactions (w.injectionObservations places members true)
        pauseReactions := updateReactions w.pauseReactions
          ((members.filter fun member => w.startedVisible member.place).map (w.injectionMemo places)) }, []) := by
  dsimp only
  have gather : ∀ (members : List AttachedRule),
      (∀ member ∈ members, member ∈ F.injections places) →
      members.foldlM (gatherInjection w places) { working := w } = .ok { working := w } := by
    intro members
    induction members with
    | nil => intro _; rfl
    | cons m rest ih =>
      intro included
      have member := included m List.mem_cons_self
      have inject : ∃ ref, m.rule.kind = .inject ref := by
        unfold Form.injections at member
        have yes := (List.mem_filter.mp member).2
        split at yes
        · exact ⟨_, by assumption⟩
        · simp at yes
      obtain ⟨target, isInjection⟩ := inject
      have keep := current m member
      simp only [List.foldlM_cons, gatherInjection, InjectionSnapshot.gather, isInjection, Work.snapshot_current,
        keep, Bool.or_true, ite_true, pure, Except.pure,
        bind, Except.bind]
      exact ih (fun k hk => included k (List.mem_cons_of_mem _ hk))
  unfold collectInjections
  simp only [Work.snapshot_gather, gather _ (fun _ h => h), bind, Except.bind, pure, Except.pure]
  rfl

end AutomatonModel.Engine
