import AutomatonModel.Engine.LifecycleProofs

namespace AutomatonModel.Engine
open Shape (Slot)

def shownAt (places : List Place) (slot : Slot) : Bool := places.any (·.slot == slot)

theorem findPlace_shown (places : List Place) (slot : Slot) :
    (places.find? (·.slot == slot)).isSome = shownAt places slot := by
  unfold shownAt
  cases found : places.find? (·.slot == slot) with
  | none =>
    symm
    apply Bool.eq_false_iff.mpr
    intro has
    obtain ⟨p, mem, yes⟩ := List.any_eq_true.mp has
    exact List.find?_eq_none.mp found p mem yes
  | some p => exact (List.any_eq_true.mpr ⟨p, List.mem_of_find?_eq_some found, List.find?_some found⟩).symm

theorem State.endUnlisted_hasMembership (s : State) :
    s.endUnlisted.hasMembership = s.hasMembership := by
  funext slot
  cases was : s.hasMembership slot with
  | false =>
    cases after : s.endUnlisted.hasMembership slot with
    | false => rfl
    | true =>
      have yes := s.endUnlisted_membership_subset slot after
      rw [was] at yes
      contradiction
  | true => exact s.endUnlisted_membership slot was

private theorem shown_retained (base : State) (slot : Slot) (member : base.hasMembership slot = true) :
    shownAt base.endUnlisted.live slot = shownAt base.live slot := by
  unfold shownAt
  change (base.live.filter (fun p => base.hasMembership p.slot)).any (·.slot == slot) = _
  apply Bool.eq_iff_iff.mpr
  simp only [List.any_eq_true]
  constructor
  · rintro ⟨p, listed, same⟩
    exact ⟨p, (List.mem_filter.mp listed).1, same⟩
  · rintro ⟨p, listed, same⟩
    refine ⟨p, List.mem_filter.mpr ⟨listed, ?_⟩, same⟩
    rw [beq_iff_eq.mp same, member]

/-- Publication places live memories first and retains only records of still listed items. -/
structure State.CacheAligned (s : State) : Prop where
  appearances : s.lifetimes = s.live.map Place.lifetime ++ s.lifetimes.filter (!shownAt s.live ·.slot)
  formulas : s.memos = s.memos.filter (shownAt s.live ·.slot) ++ s.memos.filter (!shownAt s.live ·.slot)
  handlers : s.reactions = s.reactions.filter (shownAt s.live ·.slot) ++ s.reactions.filter (!shownAt s.live ·.slot)
  seedsHidden : ∀ key ∈ s.seeds, shownAt s.live key = false
  lifetimeMembers : ∀ old ∈ s.lifetimes, s.hasMembership old.slot = true
  seedMembers : ∀ old ∈ s.seeds, s.hasMembership old = true
  memoMembers : ∀ old ∈ s.memos, s.hasMembership old.slot = true
  handlerMembers : ∀ old ∈ s.reactions, s.hasMembership old.slot = true
  gateMembers : ∀ old ∈ s.gates, s.hasMembership old.slot = true
  originalMembers : ∀ original ∈ s.originals, s.hasMembership original.1 = true
  originalRootFirst : s.originals = ((s.originals.lookup .root).map (.root, ·)).toList ++
    s.originals.filter (·.1 != .root)

theorem State.publishedOriginals_lookup (s : State) (initialRoot : Option Data) :
    (s.publishedOriginals initialRoot).lookup .root = initialRoot := by
  unfold State.publishedOriginals
  rw [List.lookup_append, lookup_filter (fun slot => slot != .root && s.hasMembership slot) s.originals .root]
  cases initialRoot <;> simp

theorem State.publishedOriginals_idle (s : State) (cache : s.CacheAligned) :
    s.publishedOriginals (s.originals.lookup .root) = s.originals := by
  unfold State.publishedOriginals
  have filter : (s.originals.filter fun (slot, _) => slot != .root && s.hasMembership slot) =
      s.originals.filter (·.1 != .root) := by
    apply List.filter_congr
    intro entry listed
    simp [cache.originalMembers entry listed]
  rw [filter]
  exact cache.originalRootFirst.symm

private theorem ofShown (base : State) (p : Place) (mem : p ∈ base.live)
    (listed : base.hasMembership p.slot = true) : shownAt base.endUnlisted.live p.slot = true := by
  rw [shown_retained base p.slot listed]
  exact List.any_eq_true.mpr ⟨p, mem, by simp⟩

private theorem filtered_partition {α : Type} (key : α → Slot) (base : State)
    (left right : List α)
    (shown : ∀ old ∈ left, shownAt base.live (key old) = true)
    (hidden : ∀ old ∈ right, shownAt base.live (key old) = false) :
    let saved := (left ++ right).filter (base.hasMembership ∘ key)
    saved = saved.filter (shownAt base.endUnlisted.live ∘ key) ++
      saved.filter ((!shownAt base.endUnlisted.live ·) ∘ key) := by
  dsimp only
  rw [List.filter_append]
  let test := shownAt base.endUnlisted.live ∘ key
  let visible := left.filter (base.hasMembership ∘ key)
  let paused := right.filter (base.hasMembership ∘ key)
  have visibleYes : ∀ entry ∈ visible, test entry = true := by
    intro e present
    have h := List.mem_filter.mp present
    exact (shown_retained base (key e) h.2).trans (shown e h.1)
  have pausedNo : ∀ entry ∈ paused, test entry = false := by
    intro e present
    have h := List.mem_filter.mp present
    exact (shown_retained base (key e) h.2).trans (hidden e h.1)
  have visibleNo : ∀ entry ∈ visible, (!test entry) = false :=
    fun e mem => by rw [visibleYes e mem]; rfl
  have pausedYes : ∀ entry ∈ paused, (!test entry) = true :=
    fun e mem => by rw [pausedNo e mem]; rfl
  change visible ++ paused = (visible ++ paused).filter test ++ (visible ++ paused).filter (!test ·)
  have emptyPaused : paused.filter test = [] := by
    apply List.filter_eq_nil_iff.mpr
    intro e listed
    rw [pausedNo e listed]
    decide
  have emptyVisible : visible.filter (!test ·) = [] := by
    apply List.filter_eq_nil_iff.mpr
    intro e listed
    rw [visibleNo e listed]
    decide
  simp only [List.filter_append, List.filter_eq_self.mpr visibleYes, List.filter_eq_self.mpr pausedYes,
    emptyPaused, emptyVisible, List.append_nil, List.nil_append]

private theorem Work.publishedMemos_partition (w : Work) (places : List Place)
    (before working replacements : List Memo) :
    let base := w.publicationStore places
    let saved := (w.publishedMemos places before working replacements).filter (base.hasMembership ·.slot)
    saved = saved.filter (shownAt base.endUnlisted.live ·.slot) ++
      saved.filter (!shownAt base.endUnlisted.live ·.slot) := by
  dsimp only
  unfold Work.publishedMemos
  dsimp only
  apply filtered_partition Memo.slot (w.publicationStore places)
  · intro m listed
    change shownAt places m.slot = true
    rw [← findPlace_shown]
    rcases List.mem_append.mp listed with normal | replacement
    · have existsPlace := (List.mem_filter.mp normal).2
      cases found : places.find? (·.slot == m.slot) <;> simp_all
    · have existsPlace := (List.mem_filter.mp replacement).2
      cases found : places.find? (·.slot == m.slot) <;> simp_all
  · intro m listed
    have hidden := (Bool.and_eq_true_iff.mp (List.mem_filter.mp listed).2).1
    change shownAt places m.slot = false
    rw [← findPlace_shown]
    simpa using hidden

theorem Work.publish_cache_aligned (w : Work) (places : List Place) : (w.publish places).CacheAligned := by
  let base := w.publicationStore places
  let saved := base.endUnlisted
  change saved.CacheAligned
  refine ⟨?_, ?_, ?_, ?_, ?_, ?_, ?_, ?_, ?_, ?_, ?_⟩
  · let kept := (places.filter (base.hasMembership ·.slot)).map Place.lifetime
    let hidden := (w.baseline.lifetimes.filter
      (fun old => !shownAt places old.slot && !w.ended places old.slot)).filter (base.hasMembership ·.slot)
    have together : saved.lifetimes = kept ++ hidden := by
      change ((places.map Place.lifetime ++ _).filter (base.hasMembership ·.slot)) = _
      rw [List.filter_append, List.filter_map]
      rfl
    rw [together]
    change kept ++ hidden = kept ++ (kept ++ hidden).filter (!shownAt saved.live ·.slot)
    have inKept : ∀ entry ∈ kept, (!shownAt saved.live entry.slot) = false := by
      intro entry mem
      obtain ⟨p, included, rfl⟩ := List.mem_map.mp mem
      have listed := List.mem_filter.mp included
      change (!shownAt saved.live p.slot) = false
      rw [show shownAt saved.live p.slot = true from ofShown base p listed.1 listed.2]
      rfl
    have inHidden : ∀ entry ∈ hidden, (!shownAt saved.live entry.slot) = true := by
      intro entry mem
      have listed := List.mem_filter.mp mem
      have idle := (Bool.and_eq_true_iff.mp (List.mem_filter.mp listed.1).2).1
      rw [shown_retained base entry.slot listed.2]
      exact idle
    have empty : kept.filter (!shownAt saved.live ·.slot) = [] := by
      apply List.filter_eq_nil_iff.mpr
      intro e h
      rw [inKept e h]
      decide
    simp only [List.filter_append, empty, List.filter_eq_self.mpr inHidden, List.nil_append]
  · exact w.publishedMemos_partition places w.heldFormulas w.state.memos w.scopedMemos
  · exact w.publishedMemos_partition places w.heldReactions w.state.reactions w.scopedReactions
  · intro key present
    have listed := List.mem_filter.mp present
    have hidden := (Bool.and_eq_true_iff.mp (List.mem_filter.mp listed.1).2).1
    rw [shown_retained base key listed.2]
    change shownAt places key = false
    simpa [shownAt] using hidden
  · intro l h
    exact base.endUnlisted_membership l.slot (List.mem_filter.mp h).2
  · intro key h
    exact base.endUnlisted_membership key (List.mem_filter.mp h).2
  · intro memo h
    exact base.endUnlisted_membership memo.slot (List.mem_filter.mp h).2
  · intro memo h
    exact base.endUnlisted_membership memo.slot (List.mem_filter.mp h).2
  · intro gate h
    exact base.endUnlisted_membership gate.slot (List.mem_filter.mp h).2
  · intro original h
    let source := { base with originals := w.state.originals }
    have stored : saved.originals = source.publishedOriginals (w.baseline.originals.lookup .root) := rfl
    rw [stored] at h
    rcases List.mem_append.mp h with root | item
    · cases found : w.baseline.originals.lookup .root with
      | none => simp [found] at root
      | some data =>
        have atRoot : original = (.root, data) := by simpa [found] using root
        subst original
        rfl
    · have belongs : base.hasMembership original.1 = true :=
        (Bool.and_eq_true_iff.mp (List.mem_filter.mp item).2).2
      exact base.endUnlisted_membership original.1 belongs
  · let source := { base with originals := w.state.originals }
    have stored : saved.originals = source.publishedOriginals (w.baseline.originals.lookup .root) := rfl
    rw [stored, State.publishedOriginals_lookup]
    unfold State.publishedOriginals
    let entries := source.originals.filter (fun entry => entry.1 != .root && source.hasMembership entry.1)
    have noRoot : entries.filter (·.1 != .root) = entries := by
      apply List.filter_eq_self.mpr
      intro original listed
      exact (Bool.and_eq_true_iff.mp (List.mem_filter.mp listed).2).1
    rw [List.filter_append, noRoot]
    cases w.baseline.originals.lookup .root <;> simp <;> rfl

theorem reachable_open_cache_aligned (F : Form) (inputs : List Input)
    (opened : (play F inputs).isOpen = true) : (play F inputs).CacheAligned := by
  have carry (history : List Input) (s : State) (valid : s.Valid)
      (prior : s.isOpen = true → s.CacheAligned) :
      (play F history s).isOpen = true → (play F history s).CacheAligned := by
    induction history generalizing s with
    | nil => exact prior
    | cons i rest ih =>
      intro openLater
      apply ih _ (step_valid F s i valid) _ openLater
      by_cases refused : s.refuses i = true
      · simpa [step, refused] using prior
      · cases done : settle F (s.inputWork F i) with
        | error => simpa [step, refused, done] using prior
        | ok result =>
          intro _
          have placed : (s.inputWork F i).state.Valid := by
            rw [State.inputWork_state]
            exact s.workPlacement_valid F i valid
          obtain ⟨before, places, published, _⟩ := finish_advances_claims F _ result placed done
          simpa [step, refused, done, published] using before.publish_cache_aligned places
  exact carry inputs {} State.initial_valid (by simp) opened

theorem State.sameFields {s t : State} (clock : s.clock = t.clock) (nextItem : s.nextItem = t.nextItem)
    (context : s.context = t.context) (cells : s.cells = t.cells) (rawSources : s.rawSources = t.rawSources)
    (packedSources : s.packedSources = t.packedSources) (lifetimes : s.lifetimes = t.lifetimes) (seeds : s.seeds = t.seeds) (memos : s.memos = t.memos)
    (gates : s.gates = t.gates) (reactions : s.reactions = t.reactions) (opened : s.isOpen = t.isOpen)
    (live : s.live = t.live) (originals : s.originals = t.originals) : s = t := by
  cases s
  cases t
  simp_all only

theorem State.endUnlisted_of_cache (s : State) (valid : s.Valid) (cache : s.CacheAligned) :
    s.endUnlisted = s := by
  refine State.sameFields rfl rfl rfl ?_ rfl rfl ?_ ?_ ?_ ?_ ?_ rfl ?_ ?_
  · exact List.filter_eq_self.mpr
      (fun e mem => (Bool.and_eq_true_iff.mp (List.all_eq_true.mp valid.2 _ mem)).2)
  · exact List.filter_eq_self.mpr cache.lifetimeMembers
  · exact List.filter_eq_self.mpr cache.seedMembers
  · exact List.filter_eq_self.mpr cache.memoMembers
  · exact List.filter_eq_self.mpr cache.gateMembers
  · exact List.filter_eq_self.mpr cache.handlerMembers
  · apply List.filter_eq_self.mpr
    intro p listed
    apply cache.lifetimeMembers p.lifetime
    rw [cache.appearances]
    exact List.mem_append_left _ (List.mem_map.mpr ⟨p, listed, rfl⟩)
  · rfl

theorem Work.publishedMemos_idle (w : Work) (places : List Place) (saved : List Memo)
    (clear : ∀ p ∈ places, w.state.replacementScope p.lineage = [])
    (kept : ∀ slot, w.ended places slot = false)
    (order : saved = saved.filter (shownAt places ·.slot) ++ saved.filter (!shownAt places ·.slot)) :
    w.publishedMemos places saved saved [] = saved := by
  unfold Work.publishedMemos
  dsimp only
  have visibleFilter : (fun m : Memo => (places.find? (·.slot == m.slot)).any
        fun p => (w.state.replacementScope p.lineage).isEmpty) = (shownAt places ·.slot) := by
    funext memo
    rw [← findPlace_shown]
    cases found : places.find? (·.slot == memo.slot) with
    | none => rfl
    | some p => simp [clear p (List.mem_of_find?_eq_some found)]
  rw [visibleFilter]
  simp only [List.filter_nil, List.append_nil, kept, Bool.not_false, Bool.and_true,
    findPlace_shown]
  exact order.symm

theorem Memo.forPlace_recorded (before : List Memo) (p : Place) (id : Nat × Nat) (seen : List Reading)
    (current : (before.find? (·.matches p id)).any (·.seen == seen) = true) :
    Memo.alreadyRecorded before (Memo.forPlace p id seen) = true := by
  have byKey : (fun old : Memo => old.subscription == (Memo.forPlace p id seen).subscription) =
      (·.matches p id) := by
    funext old
    apply Bool.eq_iff_iff.mpr
    simp [Memo.subscription, Memo.matches, Memo.forPlace, Bool.and_eq_true, beq_iff_eq, and_assoc]
  unfold Memo.alreadyRecorded
  rw [byKey]
  cases found : before.find? (·.matches p id) with
  | none => simp [found] at current
  | some old =>
    have sameSeen : old.seen = seen := by simpa [found] using current
    have key := List.find?_some found
    have eq : old = Memo.forPlace p id seen := by
      cases old
      simp_all [Memo.matches, Memo.forPlace, Bool.and_eq_true, beq_iff_eq]
    simp [eq]

end AutomatonModel.Engine
