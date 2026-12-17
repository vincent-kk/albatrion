import AutomatonModel.Engine.QuietClaimProofs
import AutomatonModel.Engine.ShapeProofs

namespace AutomatonModel.Engine
open Shape (Slot)

/-- The caller's placement is an exact identity when its tree agrees with the stored source. -/
theorem equal_write_places_nothing (F : Form) (s : State) (target : Slot) (tree : Tree)
    (equal : s.sameWholeSource F target tree = true) :
    s.placeInput F (.write target tree) = { state := s } := by
  unfold State.placeInput
  split
  · rfl
  · simp [State.placeValue, equal]

theorem updater_reads_published_only (s t : State) (slot : Slot) (transform : Updater)
    (published : s.out = t.out)
    (address : s.outputAddress s.live {} slot = t.outputAddress t.live {} slot) :
    s.resolveUpdate slot transform = t.resolveUpdate slot transform := by
  simp only [State.resolveUpdate, State.publishedAt, published, address]

private theorem claim_admits_same (s : State) (claimsAt : Slot) (value : Content) (cause wave : Nat)
    (available : ∀ slot, (s.cell slot).all (fun old => old.admits cause wave) = true) :
    ∀ slot, ((s.claim claimsAt value cause wave).cell slot).all (fun old => old.admits cause wave) = true := by
  intro slot
  by_cases eq : slot = claimsAt
  · subst slot
    cases found : s.cell claimsAt with
    | none =>
      unfold State.claim
      rw [found]
      unfold State.cell at found ⊢
      simp [List.lookup_append, found, Cell.admits]
    | some old =>
      have allowed : old.admits cause wave = true := by simpa [found] using available claimsAt
      have stands := (claim_stands_iff s claimsAt value cause wave old found).1 allowed
      cases next : (s.claim claimsAt value cause wave).cell claimsAt with
      | none => simp [next] at stands
      | some current =>
        have dates := Option.some.inj (next ▸ stands)
        have date : current.cause = cause := congrArg (fun p : Content × Nat × Nat => p.2.1) dates
        have time : current.wave = wave := congrArg (fun p : Content × Nat × Nat => p.2.2) dates
        simp [Cell.admits, date, time]
  · rw [claim_other s claimsAt slot value cause wave eq]
    exact available slot

private theorem last_claim_in_installation (s : State) (writes : List (Slot × Content))
    (cause wave : Nat) (target : Slot) (content : Content)
    (available : ∀ slot, (s.cell slot).all (fun old => old.admits cause wave) = true)
    (last : writes.reverse.lookup target = some content) :
    (s.install writes cause wave).held target = some content := by
  induction writes generalizing s with
  | nil => contradiction
  | cons head rest ih =>
    simp only [List.reverse_cons, List.lookup_append] at last
    cases earlier : rest.reverse.lookup target with
    | some same =>
      have sameContent : some same = some content := by
        rw [earlier] at last
        exact last
      exact ih (s.claim head.1 head.2 cause wave)
        (claim_admits_same s head.1 head.2 cause wave available) (earlier.trans sameContent)
    | none =>
      simp [earlier] at last
      have outside : ∀ entry ∈ rest, entry.1 ≠ target := by
        intro entry mem here
        have registered : entry ∈ rest.reverse := List.mem_reverse.mpr mem
        have notFound := (List.lookup_eq_none_iff.mp earlier) entry registered
        rw [here] at notFound
        simp at notFound
      obtain ⟨key, value⟩ := head
      have same : target = key ∧ value = content := by
        by_cases identical : target = key
        · exact ⟨identical, by simpa [lookup_step, identical] using last⟩
        · simp [lookup_step, identical] at last
      obtain ⟨rfl, rfl⟩ := same
      have untouched (current : State) (entries : List (Slot × Content))
          (absent : ∀ e ∈ entries, e.1 ≠ target) :
          (current.install entries cause wave).cell target = current.cell target := by
        induction entries generalizing current with
        | nil => rfl
        | cons entry tail follow =>
          exact (follow _ (fun e h => absent e (List.mem_cons_of_mem _ h))).trans
            (claim_other current entry.1 target entry.2 cause wave (Ne.symm (absent _ List.mem_cons_self)))
      unfold State.install
      change ((s.claim target value cause wave).install rest cause wave).held target = some value
      unfold State.held
      rw [untouched _ rest outside]
      exact claim_content_at s target value cause wave (available target)

/-- The last supplied source at a surviving address is installed before any subsequent rule runs. -/
theorem last_placed_source (s : State) (writes : List (Slot × Content)) (cause wave : Nat)
    (target : Slot) (content : Content)
    (available : ∀ slot, (s.cell slot).all (fun old => old.admits cause wave) = true)
    (last : writes.reverse.lookup target = some content)
    (member : (s.install writes cause wave).hasMembership target = true) :
    (s.install writes cause wave).endUnlisted.held target = some content := by
  have chosen := last_claim_in_installation s writes cause wave target content available last
  unfold State.held at chosen ⊢
  rw [State.cell_endUnlisted, ite_eq_left member]
  exact chosen

private theorem install_admits_same (s : State) (writes : List (Slot × Content)) (cause wave : Nat)
    (available : ∀ slot, (s.cell slot).all (fun old => old.admits cause wave) = true) :
    ∀ slot, ((s.install writes cause wave).cell slot).all (fun old => old.admits cause wave) = true := by
  induction writes generalizing s with
  | nil => exact available
  | cons head tail ih =>
    exact ih (s.claim head.1 head.2 cause wave) (claim_admits_same s head.1 head.2 cause wave available)

private theorem fill_admits_same (s filled : State) (slot target : Slot) (cause wave : Nat)
    (available : ∀ slot, (s.cell slot).all (fun old => old.admits cause wave) = true)
    (found : s.fill slot cause wave = some (filled, target)) :
    ∀ slot, (filled.cell slot).all (fun old => old.admits cause wave) = true := by
  unfold State.fill at found
  split at found
  · rename_i array index
    dsimp only at found
    split at found
    · cases found
      exact available
    · split at found
      · contradiction
      · cases found
        exact install_admits_same _ _ _ _
          (claim_admits_same _ array _ _ _ available)
  · cases found
    exact available

private theorem materialize_admits_same (s filled : State) (slot target : Slot) (cause wave : Nat)
    (available : ∀ slot, (s.cell slot).all (fun old => old.admits cause wave) = true)
    (found : s.materialize cause wave slot = some (filled, target)) :
    ∀ slot, (filled.cell slot).all (fun old => old.admits cause wave) = true := by
  induction slot generalizing s filled target with
  | root => cases found; exact available
  | prop parent key ih | item parent key ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave parent with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.map_some, Option.some.injEq, Prod.mk.injEq] at found
      obtain ⟨rfl, rfl⟩ := found
      exact ih s intermediate owner available outer
  | vacant array index ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave array with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.bind_some] at found
      exact fill_admits_same intermediate filled (.vacant owner index) target cause wave
        (ih s intermediate owner available outer) found

private theorem withdraw_admits_same (s : State) (places : List Place) (cause wave : Nat)
    (available : ∀ slot, (s.cell slot).all (fun old => old.admits cause wave) = true) :
    ∀ slot, (((places.foldl (fun current p => current.withdraw p.slot) s).cell slot)).all
      (fun old => old.admits cause wave) = true := by
  induction places generalizing s with
  | nil => exact available
  | cons p rest ih =>
    apply ih (s.withdraw p.slot)
    intro slot
    change ((s.cells.filter (fun entry => entry.1 != p.slot)).lookup slot).all _ = true
    rw [lookup_filter (· != p.slot) s.cells slot]
    split
    · exact available slot
    · rfl

private theorem unignored_last_offer (writes : List (Slot × Content)) (paused : Slot → Bool)
    (key : Slot) (content : Content) (kept : ((writes.filter (paused ·.1)).map Prod.fst).contains key = false)
    (last : writes.reverse.lookup key = some content) :
    (writes.filter (!paused ·.1)).reverse.lookup key = some content := by
  have notPaused : paused key = false := by
    apply Bool.eq_false_iff.mpr
    intro pausedKey
    obtain ⟨first, rest, split, _⟩ := List.lookup_eq_some_iff.mp last
    have known : (key, content) ∈ writes := List.mem_reverse.mp (by rw [split]; simp)
    have mem : key ∈ (writes.filter (paused ·.1)).map Prod.fst :=
      List.mem_map.mpr ⟨(key, content), List.mem_filter.mpr ⟨known, pausedKey⟩, rfl⟩
    rw [List.contains_iff_mem.mpr mem] at kept
    contradiction
  rw [← List.filter_reverse, lookup_filter (!paused ·) writes.reverse key,
    ite_eq_left (by simp [notPaused]), last]

private theorem State.placeWholeAt_last_offer (s : State) (F : Form) (target key : Slot) (tree : Tree)
    (content : Content) (available : ∀ slot, (s.cell slot).all (fun old => old.admits s.clock 0) = true)
    (last : (s.placeWholeAt F target tree).offered.reverse.lookup key = some content)
    (retained : (s.placeWholeAt F target tree).skipped.contains key = false)
    (member : (s.placeWholeAt F target tree).state.hasMembership key = true) :
    (s.placeWholeAt F target tree).state.held key = some content := by
  unfold State.placeWholeAt at last retained member ⊢
  cases filledFrom : s.materialize s.clock 0 target with
  | none => simp [filledFrom] at last
  | some pair =>
    obtain ⟨filled, slot⟩ := pair
    let plan := WholePlan.make s.members filled.live slot filled.nextItem tree
    let paused := s.underPausedItem F slot
    let withdrawn := plan.omitted.foldl (fun current p => current.withdraw p.slot) filled
    let offered := filled.objectClaims slot ++ plan.claims
    let reserved := { withdrawn with nextItem := plan.nextItem }
    let installed := reserved.install (offered.filter (!paused ·.1)) s.clock 0
    let raw := (tree.rawRecords installed.endUnlisted slot).filter (!paused ·.slot) ++ installed.rawSources
    let backed := { installed.endUnlisted with rawSources := raw }
    have allowed : ∀ key, (reserved.cell key).all (fun old => old.admits s.clock 0) = true :=
      withdraw_admits_same filled plan.omitted s.clock 0
        (materialize_admits_same s filled target slot s.clock 0 available filledFrom)
    simp only [filledFrom] at last retained
    have says : (offered.filter (!paused ·.1)).reverse.lookup key = some content :=
      unignored_last_offer offered paused key content retained last
    have inspect (base : State) :
        { base with rawSources := installed.endUnlisted.rawSources } = installed.endUnlisted →
        base.hasMembership key = true → base.held key = some content := by
      intro same isMember
      have membership := congrArg (fun state : State => state.hasMembership key) same
      have source := congrArg (fun state : State => state.held key) same
      have logged := last_placed_source reserved _ s.clock 0 key content allowed says
        (installed.endUnlisted_membership_subset key (membership ▸ isMember))
      exact source.symm ▸ logged
    simp only [filledFrom] at member ⊢
    change (if (!s.declaresAt F slot || s.live.any (·.slot == slot)) then
      backed.refreshContainerPayloads slot tree.data else backed).hasMembership key = true at member
    change (if (!s.declaresAt F slot || s.live.any (·.slot == slot)) then
      backed.refreshContainerPayloads slot tree.data else backed).held key = some content
    by_cases named : (!s.declaresAt F slot || s.live.any (·.slot == slot)) = true
    · rw [ite_eq_left named] at member ⊢
      have frame := congrArg (fun state : State => { state with rawSources := installed.endUnlisted.rawSources })
        (backed.refreshContainerPayloads_frame slot tree.data)
      exact inspect _ frame member
    · rw [ite_eq_right named] at member ⊢
      exact inspect _ rfl member

private theorem State.placeWhole_last_offer (s : State) (F : Form) (target key : Slot) (tree : Tree)
    (content : Content) (available : ∀ slot, (s.cell slot).all (fun old => old.admits s.clock 0) = true)
    (last : (s.placeWhole F target tree).offered.reverse.lookup key = some content)
    (retained : (s.placeWhole F target tree).skipped.contains key = false)
    (member : (s.placeWhole F target tree).state.hasMembership key = true) :
    (s.placeWhole F target tree).state.held key = some content :=
  s.placeWholeAt_last_offer F _ key _ content available last retained member

/-- Whole placement installs the caller's last stated source at any retained addressed slot. -/
theorem whole_write_installs_last_source (F : Form) (s : State) (target key : Slot) (tree : Tree)
    (content : Content) (valid : s.Valid) (distinct : s.sameWholeSource F target tree = false)
    (last : (s.placeValue F target tree .replace).offered.reverse.lookup key = some content)
    (retained : (s.placeValue F target tree .replace).skipped.contains key = false)
    (member : (s.placeValue F target tree .replace).state.hasMembership key = true) :
    (s.placeValue F target tree .replace).state.held key = some content := by
  let timed := { s with clock := s.clock + 1 }
  have available : ∀ slot, (timed.cell slot).all (fun old => old.admits timed.clock 0) = true := by
    intro slot
    cases found : timed.cell slot with
    | none => rfl
    | some old =>
      have older := State.cell_le_clock valid (show s.cell slot = some old from found)
      simp [Cell.admits, timed, Nat.lt_succ_of_le older]
  simp only [State.placeValue, distinct, Bool.false_eq_true, ite_false] at last retained member ⊢
  exact timed.placeWhole_last_offer F target key tree.normalized content available last retained member

/-- Aligned old items retain their identifiers in precisely the retained prefix of the order. -/
theorem Tree.aligned_item_numbers (items : List Tree) (orders : Slot → List Nat)
    (array : Slot) (next : Nat) (prior : List Nat) :
    (Tree.itemClaims orders array next items prior).2.2.take prior.length = prior.take items.length := by
  induction items generalizing next prior with
  | nil => simp [Tree.itemClaims]
  | cons tree rest ih =>
    cases prior with
    | nil => simp
    | cons id tail => simp [Tree.itemClaims, ih]

/-- A merge's placement plan cannot address a sibling of the property through which it descended. -/
def MergePart.target : MergePart → Slot
  | .ensureObject slot | .replace slot _ => slot

mutual
theorem Tree.mergeParts_within (tree : Tree) (slot : Slot) :
    ∀ part ∈ tree.mergeParts slot, part.target.isWithin slot = true := by
  cases tree with
  | leaf | arr | cyclic =>
    intro part mem
    obtain rfl := List.mem_singleton.mp mem
    cases slot <;> simp [MergePart.target, Slot.isWithin]
  | obj fields =>
    intro part mem
    rcases List.mem_cons.mp mem with rfl | below
    · cases slot <;> simp [MergePart.target, Slot.isWithin]
    · exact Tree.mergeFields_within fields slot part below

theorem Tree.mergeFields_within (fields : List (String × Tree)) (slot : Slot) :
    ∀ part ∈ Tree.mergeFields slot fields, part.target.isWithin slot = true := by
  cases fields with
  | nil => simp [Tree.mergeFields]
  | cons entry tail =>
    obtain ⟨key, tree⟩ := entry
    intro part mem
    rcases List.mem_append.mp mem with branch | other
    · exact Slot.within_trans (Tree.mergeParts_within tree (.prop slot key) part branch)
        (Slot.child_within rfl)
    · exact Tree.mergeFields_within tail slot part other
end

/-- A patch reaches a branch only through a key contained in that patch. -/
theorem Tree.merge_field_is_named (fields : List (String × Tree)) (slot : Slot) (part : MergePart)
    (included : part ∈ Tree.mergeFields slot fields) :
    ∃ entry ∈ fields, part.target.isWithin (.prop slot entry.1) = true := by
  induction fields with
  | nil => contradiction
  | cons field rest ih =>
    obtain ⟨key, tree⟩ := field
    rcases List.mem_append.mp included with named | remaining
    · exact ⟨(key, tree), List.mem_cons_self, tree.mergeParts_within (.prop slot key) part named⟩
    · obtain ⟨entry, appeared, addressed⟩ := ih remaining
      exact ⟨entry, List.mem_cons_of_mem _ appeared, addressed⟩

private theorem release_keeps_at {α : Type} (records : List α) (atSlot : α → Slot)
    (before after : State) (F : Form) (array slot : Slot)
    (unchanged : ∀ number, slot.isWithin (.item array number) = true →
      before.patternOf F (.item array number) = after.patternOf F (.item array number)) :
    let moved := (after.members array).filter fun k =>
      (before.members array).contains k &&
        before.patternOf F (.item array k) != after.patternOf F (.item array k)
    let stays := fun key => !(moved.any fun k => key.isWithin (.item array k))
    (records.filter (stays ∘ atSlot)).filter (fun r => atSlot r == slot) =
      records.filter (fun r => atSlot r == slot) := by
  dsimp only
  have stay : ((after.members array).filter fun k =>
      (before.members array).contains k &&
        before.patternOf F (.item array k) != after.patternOf F (.item array k)).any
          (fun k => slot.isWithin (.item array k)) = false := by
    apply Bool.eq_false_iff.mpr
    intro existsMoved
    obtain ⟨id, mem, inside⟩ := List.any_eq_true.mp existsMoved
    have changed := (Bool.and_eq_true_iff.mp (List.mem_filter.mp mem).2).2
    rw [unchanged id inside] at changed
    simp at changed
  induction records with
  | nil => rfl
  | cons record rest ih =>
    by_cases sameSlot : atSlot record = slot
    · simp only [List.filter_cons, Function.comp_apply, sameSlot, stay, Bool.not_false,
        beq_self_eq_true, ite_true, ih]
    · have different : (atSlot record == slot) = false := by simp [sameSlot]
      simp only [List.filter_cons, different, Bool.false_eq_true, ite_false]
      split
      · simp only [List.filter_cons, different, Bool.false_eq_true, ite_false]
        exact ih
      · exact ih

/-- A shift keeps rule memories wherever its item template stays the same. -/
theorem release_keeps_item_memory (before after : State) (F : Form) (array slot : Slot)
    (unchanged : ∀ number, slot.isWithin (.item array number) = true →
      before.patternOf F (.item array number) = after.patternOf F (.item array number)) :
    let moved := before.release after F array
    moved.memos.filter (·.slot == slot) = after.memos.filter (·.slot == slot) ∧
      moved.reactions.filter (·.slot == slot) = after.reactions.filter (·.slot == slot) ∧
      moved.lifetimes.filter (·.slot == slot) = after.lifetimes.filter (·.slot == slot) :=
  ⟨release_keeps_at after.memos Memo.slot before after F array slot unchanged,
    release_keeps_at after.reactions Memo.slot before after F array slot unchanged,
    release_keeps_at after.lifetimes Lifetime.slot before after F array slot unchanged⟩

end AutomatonModel.Engine


/-- info: 'AutomatonModel.Engine.equal_write_places_nothing' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.equal_write_places_nothing
/-- info: 'AutomatonModel.Engine.last_placed_source' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.last_placed_source
/-- info: 'AutomatonModel.Engine.Tree.aligned_item_numbers' depends on axioms: [propext, Classical.choice] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Tree.aligned_item_numbers
/-- info: 'AutomatonModel.Engine.release_keeps_item_memory' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.release_keeps_item_memory
/-- info: 'AutomatonModel.Engine.whole_write_installs_last_source' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.whole_write_installs_last_source
