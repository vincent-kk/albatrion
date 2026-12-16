import AutomatonModel.Engine.CausalityProofs
import AutomatonModel.Engine.AllocationProofs

namespace AutomatonModel.Engine
open Shape (Slot)

/-- An item number missing from its array cannot be reintroduced after it was allocated. -/
def NoReuse (bound : Nat) (before after : State) : Prop :=
  ∀ array number, number < bound → number ∉ before.members array → number ∉ after.members array

def ClaimFlow (before after : State) : Prop :=
  before.nextItem ≤ after.nextItem ∧ NoReuse before.nextItem before after ∧
  ∀ slot old, before.cell slot = some old →
    (∃ new, after.cell slot = some new ∧ new.notEarlier old) ∨ after.hasMembership slot = false

theorem ClaimFlow.allocation {before after : State} (h : ClaimFlow before after) :
    before.nextItem ≤ after.nextItem := h.1

theorem ClaimFlow.noReuse {before after : State} (h : ClaimFlow before after) :
    NoReuse before.nextItem before after := h.2.1

theorem ClaimFlow.claims {before after : State} (h : ClaimFlow before after) :
    ∀ slot old, before.cell slot = some old →
      (∃ new, after.cell slot = some new ∧ new.notEarlier old) ∨ after.hasMembership slot = false := h.2.2

theorem ClaimFlow.of_cells {before after : State} (same : after.cells = before.cells)
    (allocation : before.nextItem ≤ after.nextItem) : ClaimFlow before after := by
  have cell : ∀ slot, after.cell slot = before.cell slot := by
    intro slot
    simp [State.cell, same]
  refine ⟨allocation, ?_, ?_⟩
  · intro array number _ gone
    have members := State.members_eq_of_content (congrArg (Option.map Cell.content) (cell array))
    rwa [members]
  · intro slot old found
    exact Or.inl ⟨old, (cell slot).trans found, Or.inr ⟨rfl, Nat.le_refl _⟩⟩

theorem ClaimFlow.refl (s : State) : ClaimFlow s s := ClaimFlow.of_cells rfl (Nat.le_refl _)

private theorem missingItem (before after : State) (slot : Slot)
    (present : before.hasMembership slot = true) (missing : after.hasMembership slot = false) :
    ∃ array number, .item array number ∈ lineage slot ∧ number ∈ before.members array ∧
      number ∉ after.members array ∧ after.hasMembership array = true := by
  induction slot with
  | root => simp [State.hasMembership, membershipIn] at missing
  | prop owner name ih | vacant owner name ih =>
    obtain ⟨array, n, near, old, gone, kept⟩ := ih present missing
    exact ⟨array, n, List.mem_cons_of_mem _ near, old, gone, kept⟩
  | item owner number ih =>
    have p := Bool.and_eq_true_iff.mp present
    by_cases kept : after.hasMembership owner = true
    · have gone : (after.members owner).contains number = false := by
        rcases Bool.and_eq_false_iff.mp missing with gone | lostOwner
        · exact gone
        · have : after.hasMembership owner = false := lostOwner
          rw [kept] at this
          contradiction
      exact ⟨owner, number, List.mem_cons_self, List.contains_iff_mem.mp p.1,
        fun yes => by have := List.contains_iff_mem.mpr yes; rw [this] at gone; contradiction, kept⟩
    · have lostOwner : after.hasMembership owner = false := by simpa using kept
      obtain ⟨array, n, near, old, gone, kept⟩ := ih p.2 lostOwner
      exact ⟨array, n, List.mem_cons_of_mem _ near, old, gone, kept⟩

private theorem absentItem (s : State) (slot array : Slot) (number : Nat)
    (scope : .item array number ∈ lineage slot) (gone : number ∉ s.members array) :
    s.hasMembership slot = false := by
  induction slot with
  | root => simp [lineage] at scope
  | prop owner key ih | vacant owner key ih =>
    apply ih
    simpa [lineage] using scope
  | item owner id ih =>
    simp only [lineage, List.mem_cons] at scope
    rcases scope with eq | upper
    · obtain ⟨same, idEq⟩ := Shape.Slot.item.inj eq
      subst owner
      subst id
      have none : (s.members array).contains number = false := by simpa using gone
      simp only [State.hasMembership, membershipIn, none, Bool.false_and]
    · have lost := ih upper
      change membershipIn s.members owner = false at lost
      simp only [State.hasMembership, membershipIn, lost, Bool.and_false]

theorem ClaimFlow.trans {a b c : State} (valid : a.Valid) (ab : ClaimFlow a b) (bc : ClaimFlow b c) :
    ClaimFlow a c := by
  refine ⟨Nat.le_trans ab.allocation bc.allocation, ?_, ?_⟩
  · intro array n bound missing
    exact bc.noReuse array n (Nat.lt_of_lt_of_le bound ab.allocation) (ab.noReuse array n bound missing)
  · intro slot old stored
    rcases ab.claims slot old stored with ⟨mid, held, direction⟩ | missing
    · rcases bc.claims slot mid held with ⟨new, found, later⟩ | gone
      · exact Or.inl ⟨new, found, Cell.notEarlier.trans direction later⟩
      · exact Or.inr gone
    · have present := (Bool.and_eq_true_iff.mp (List.all_eq_true.mp valid.2 _ (lookup_member stored))).2
      obtain ⟨array, n, scope, original, gone, _⟩ := missingItem a b slot present missing
      have bound : n < a.nextItem :=
        of_decide_eq_true (List.all_eq_true.mp (a.members_bounded valid.bounded array).2 _ original)
      exact Or.inr (absentItem c slot array n scope
        (bc.noReuse array n (Nat.lt_of_lt_of_le bound ab.allocation) gone))

theorem ClaimFlow.follows {a b : State} (valid : a.Valid) (flow : ClaimFlow a b) : Follows a b := by
  intro slot old stored
  rcases flow.claims slot old stored with survives | missing
  · exact Or.inl survives
  · have present := (Bool.and_eq_true_iff.mp (List.all_eq_true.mp valid.2 _ (lookup_member stored))).2
    obtain ⟨array, n, scope, member, gone, liveOwner⟩ := missingItem a b slot present missing
    have prior : ∃ owner members, a.cell array = some owner ∧ owner.content = .array members := by
      cases found : a.cell array with
      | none => simp [State.members, found] at member
      | some owner =>
        cases content : owner.content with
        | scalar | object => simp [State.members, found, content] at member
        | array members => exact ⟨owner, members, rfl, content⟩
    obtain ⟨owner, members, held, wasArray⟩ := prior
    rcases flow.claims array owner held with ⟨new, atNew, later⟩ | ownerMissing
    · have different : owner.content ≠ new.content := by
        intro eq
        have membersEqual : a.members array = b.members array := by
          apply State.members_eq_of_content
          rw [held, atNew]
          simp [eq]
        exact gone (membersEqual ▸ member)
      have distinct : array ≠ slot := by
        intro eq
        subst slot
        have size := lineage_size scope
        simp only [Shape.Slot.item.sizeOf_spec] at size
        omega
      exact Or.inr ⟨array, owner_in_lineage scope, distinct, owner, new, held, atNew,
        later, Or.inr ⟨members, wasArray⟩, Or.inl different⟩
    · rw [liveOwner] at ownerMissing
      contradiction

theorem claim_content_at (s : State) (slot : Slot) (content : Content) (cause wave : Nat)
    (allows : (s.cell slot).all (fun c => c.admits cause wave) = true) :
    (s.claim slot content cause wave).held slot = some content := by
  cases found : s.cell slot with
  | none =>
    unfold State.claim
    rw [found]
    unfold State.held State.cell at *
    dsimp only
    simp [List.lookup_append, found]
  | some old =>
    have yes : old.admits cause wave = true := by simpa [found] using allows
    have result := (claim_stands_iff s slot content cause wave old found).1 yes
    cases value : (s.claim slot content cause wave).cell slot with
    | none => simp [value] at result
    | some now =>
      have equal : now.content = content := by simpa [value] using (congrArg (Option.map Prod.fst) result)
      simp [State.held, value, equal]

private theorem scalar_cannot_restore (s : State) (slot : Slot) (value : Reading) (cause wave bound : Nat) :
    NoReuse bound s (s.claim slot (.scalar value) cause wave) := by
  intro array n _ gone
  by_cases equal : array = slot
  · subst array
    cases found : s.cell slot with
    | none =>
      have content := claim_content_at s slot (.scalar value) cause wave (by simp [found])
      simp only [State.held] at content
      simp [State.members, content]
    | some old =>
      cases allows : old.admits cause wave with
      | false =>
        rw [(claim_stands_iff s slot (.scalar value) cause wave old found).2 allows]
        exact gone
      | true =>
        have content := claim_content_at s slot (.scalar value) cause wave (by simp [found, allows])
        simp only [State.held] at content
        simp [State.members, content]
  · have other := claim_other s slot array (.scalar value) cause wave equal
    have members := State.members_eq_of_content (congrArg (Option.map Cell.content) other)
    rwa [members]

private theorem installEmpty_noReuse (s : State) (slots : List Slot) (cause wave bound : Nat) :
    NoReuse bound s (s.install (slots.map (·, .scalar none)) cause wave) := by
  induction slots generalizing s with
  | nil => exact fun _ _ _ h => h
  | cons slot rest ih =>
    intro array n boundN absent
    exact ih (s.claim slot (.scalar none) cause wave) array n boundN
      (scalar_cannot_restore s slot none cause wave bound array n boundN absent)

private theorem array_growth_noReuse (s : State) (slot : Slot) (count cause wave : Nat)
    (allows : (s.cell slot).all (fun c => c.admits cause wave) = true) :
    let grown := ({ s with nextItem := s.nextItem + (List.range' s.nextItem count).length } : State).claim
      slot (.array (s.members slot ++ List.range' s.nextItem count)) cause wave
    NoReuse s.nextItem s grown := by
  dsimp only
  intro array n bound absent
  let fresh := List.range' s.nextItem count
  let reserved := { s with nextItem := s.nextItem + fresh.length }
  change n ∉ (reserved.claim slot (.array (s.members slot ++ fresh)) cause wave).members array
  by_cases same : array = slot
  · subst array
    have supported := claim_content_at reserved slot (.array (s.members slot ++ fresh)) cause wave allows
    unfold State.held at supported
    change n ∉ (match ((reserved.claim slot (.array (s.members slot ++ fresh)) cause wave).cell slot).map
      Cell.content with | some (.array ids) => ids | _ => [])
    rw [supported]
    intro belongs
    rcases List.mem_append.mp belongs with old | new
    · exact absent old
    · obtain ⟨offset, _, equal⟩ := List.mem_range'.mp new
      omega
  · have other := claim_other reserved slot array (.array (s.members slot ++ fresh)) cause wave same
    have mem := State.members_eq_of_content (congrArg (Option.map Cell.content) other)
    rw [mem]
    exact absent

private theorem fill_noReuse (s : State) (slot : Slot) (cause wave : Nat) (filled : State) (target : Slot)
    (placed : s.fill slot cause wave = some (filled, target)) : NoReuse s.nextItem s filled := by
  unfold State.fill at placed
  split at placed
  · rename_i array index
    dsimp only at placed
    split at placed
    · cases placed
      exact fun _ _ _ absent => absent
    · split at placed
      · simp at placed
      · rename_i notDenied
        have eq := congrArg Prod.fst (Option.some.inj placed)
        dsimp only at eq
        rw [← eq]
        have allows : (s.cell array).all (fun c => c.admits cause wave) = true := by
          cases found : s.cell array with
          | none => rfl
          | some old => simpa [found] using notDenied
        let count := index + 1 - (s.members array).length
        let added := List.range' s.nextItem count
        let expanded := ({ s with nextItem := s.nextItem + added.length } : State).claim
          array (.array (s.members array ++ added)) cause wave
        intro owner n before absent
        simpa only [List.map_map, Function.comp_def] using
          installEmpty_noReuse expanded (added.map (Slot.item array)) cause wave s.nextItem owner n before
            (array_growth_noReuse s array count cause wave allows owner n before absent)
  · cases placed
    exact fun _ _ _ absent => absent

theorem State.fill_bounded_flow (s : State) (slot : Slot) (cause wave : Nat) (valid : s.Bounded)
    (date : cause ≤ s.clock) (filled : State) (target : Slot)
    (found : s.fill slot cause wave = some (filled, target)) : ClaimFlow s filled :=
  ⟨(s.fill_bounds slot cause wave valid date filled target found).2.2,
    fill_noReuse s slot cause wave filled target found,
    fun key old h => Or.inl (s.fill_keeps_claims slot cause wave filled target found key old h)⟩

theorem State.fill_claimFlow (s : State) (slot : Slot) (cause wave : Nat) (valid : s.Valid)
    (date : cause ≤ s.clock) (filled : State) (target : Slot)
    (found : s.fill slot cause wave = some (filled, target)) : ClaimFlow s filled :=
  s.fill_bounded_flow slot cause wave valid.bounded date filled target found

theorem State.endUnlisted_membership_subset (s : State) (slot : Slot)
    (h : s.endUnlisted.hasMembership slot = true) : s.hasMembership slot = true := by
  induction slot with
  | root => rfl
  | prop owner key ih | vacant owner key ih => exact ih h
  | item array number ih =>
    have parts := Bool.and_eq_true_iff.mp h
    apply Bool.and_eq_true_iff.mpr
    refine ⟨?_, ih parts.2⟩
    have kept : s.hasMembership array = true := ih parts.2
    have same : s.endUnlisted.members array = s.members array := by
      apply State.members_eq_of_content
      rw [State.cell_endUnlisted, ite_eq_left kept]
    rw [← same]
    exact parts.1

theorem scalar_claimFlow (s : State) (slot : Slot) (value : Reading) (cause wave : Nat) :
    ClaimFlow s (s.claim slot (.scalar value) cause wave).endUnlisted := by
  let raw := s.claim slot (.scalar value) cause wave
  refine ⟨Nat.le_of_eq (State.claim_nextItem s slot _ _ _).symm, ?_, ?_⟩
  · intro array n h missing
    have gone := scalar_cannot_restore s slot value cause wave s.nextItem array n h missing
    unfold State.members
    change n ∉ (match (raw.endUnlisted.cell array).map Cell.content with | some (.array ids) => ids | _ => [])
    rw [State.cell_endUnlisted]
    cases keep : raw.hasMembership array
    · simp
    · simp only [ite_true]
      exact gone
  · intro key old stored
    cases h : raw.hasMembership key with
    | false =>
      apply Or.inr
      cases kept : raw.endUnlisted.hasMembership key with
      | false => rfl
      | true =>
        have contradiction := raw.endUnlisted_membership_subset key kept
        rw [h] at contradiction
        simp at contradiction
    | true =>
      obtain ⟨new, chosen, order⟩ := claim_keeps_claims s slot (.scalar value) cause wave key old stored
      exact Or.inl ⟨new, by rw [State.cell_endUnlisted, ite_eq_left h]; exact chosen, order⟩

theorem State.install_clock (s : State) (claims : List (Slot × Content)) (cause wave : Nat) :
    (s.install claims cause wave).clock = s.clock := by
  induction claims generalizing s with
  | nil => rfl
  | cons head tail ih => exact (ih _).trans (s.claim_clock head.1 head.2 cause wave)

theorem State.install_nextItem (s : State) (claims : List (Slot × Content)) (cause wave : Nat) :
    (s.install claims cause wave).nextItem = s.nextItem := by
  induction claims generalizing s with
  | nil => rfl
  | cons head tail ih => exact (ih _).trans (s.claim_nextItem head.1 head.2 cause wave)

private theorem State.members_claim (s : State) (slot : Slot) (content : Content) (cause wave : Nat) :
    let after := (s.claim slot content cause wave).members slot
    after = s.members slot ∨ after = installedMembers (some content) := by
  dsimp only
  by_cases admitted : (s.cell slot).all (fun c => c.admits cause wave) = true
  · apply Or.inr
    have result := claim_content_at s slot content cause wave admitted
    unfold State.held at result
    exact congrArg installedMembers result
  · apply Or.inl
    cases old : s.cell slot with
    | none => simp [old] at admitted
    | some entry =>
      have denies : entry.admits cause wave = false := by simpa [old] using admitted
      unfold State.claim
      simp only [old, denies, Bool.false_eq_true, ite_false]

theorem State.install_noReuse (s : State) (claims : List (Slot × Content)) (cause wave bound : Nat)
    (respects : EntriesRespect s.members bound claims) : NoReuse bound s (s.install claims cause wave) := by
  have carry (remaining : List (Slot × Content)) (current : State)
      (previous : NoReuse bound s current) (rest : EntriesRespect s.members bound remaining) :
      NoReuse bound s (current.install remaining cause wave) := by
    induction remaining generalizing current with
    | nil => exact previous
    | cons head tail ih =>
      apply ih
      · intro array n used gone
        by_cases same : head.1 = array
        · rw [← same]
          rcases current.members_claim head.1 head.2 cause wave with retained | installed
          · rw [retained, same]
            exact previous array n used gone
          · rw [installed]
            cases written : head.2 with
            | array order =>
              intro atNew
              have h : (array, Content.array order) ∈ head :: tail := by
                obtain ⟨key, entry⟩ := head
                simp_all
              rcases rest array order h n atNew with wasThere | new
              · exact gone wasThere
              · omega
            | object | scalar => simp [installedMembers]
        · have members := State.members_eq_of_content
            (congrArg (Option.map Cell.content) (claim_other current head.1 array head.2 cause wave (Ne.symm same)))
          rw [members]
          exact previous array n used gone
      · exact fun array ids h n member => rest array ids (List.mem_cons_of_mem _ h) n member
  exact carry claims s (fun _ _ _ absent => absent) respects

theorem State.endUnlisted_claimFlow (s : State) : ClaimFlow s s.endUnlisted := by
  refine ⟨Nat.le_refl _, ?_, ?_⟩
  · intro array n _ gone
    unfold State.members
    rw [State.cell_endUnlisted]
    cases keep : s.hasMembership array
    · simp
    · exact gone
  · intro slot old found
    cases keep : s.hasMembership slot with
    | false =>
      apply Or.inr
      cases membership : s.endUnlisted.hasMembership slot with
      | false => rfl
      | true =>
        have yes := s.endUnlisted_membership_subset slot membership
        rw [keep] at yes
        contradiction
    | true =>
      exact Or.inl ⟨old, by rw [State.cell_endUnlisted, ite_eq_left keep]; exact found,
        Or.inr ⟨rfl, Nat.le_refl _⟩⟩

/-- A scalar install can end array-owned sources and cannot replace a source with an earlier claim. -/
theorem scalar_install_follows (s : State) (valid : s.Valid) (slot : Slot) (value : Reading)
    (cause wave : Nat) : Follows s (s.claim slot (.scalar value) cause wave).endUnlisted :=
  (scalar_claimFlow s slot value cause wave).follows valid

def Work.SourcesBounded (w : Work) : Prop :=
  (∀ source ∈ w.overlay.sources,
    source.cell.cause ≤ w.state.clock ∧ source.cell.content.Valid w.state.nextItem) ∧
  (∀ entry ∈ w.pauseCells, ∀ cell, entry.2 = some cell →
    cell.cause ≤ w.state.clock ∧ cell.content.Valid w.state.nextItem)

def Work.unchangedAt (before after : Work) (slot : Slot) : Prop :=
  before.state.hasMembership slot = true →
    after.state.hasMembership slot = true ∧ after.state.cell slot = before.state.cell slot ∧
      after.pauseCells.lookup slot = before.pauseCells.lookup slot

def Work.ClaimHistory (before after : Work) : Prop :=
  ∃ written : List Claimed, after.log = before.log ++ written ∧
    ∀ slot, (∀ e ∈ after.log, e.touches slot = false) → before.unchangedAt after slot

theorem Work.ClaimHistory.of_same {before after : Work} (state : after.state.cells = before.state.cells)
    (pause : after.pauseCells = before.pauseCells) (log : after.log = before.log) :
    before.ClaimHistory after := by
  refine ⟨[], by simp [log], ?_⟩
  intro slot _ member
  have source (key : Slot) : after.state.cell key = before.state.cell key := by
    simp [State.cell, state]
  have orders (key : Slot) : after.state.members key = before.state.members key :=
    State.members_eq_of_content (congrArg (Option.map Cell.content) (source key))
  refine ⟨?_, source slot, by rw [pause]⟩
  simpa only [State.hasMembership, show after.state.members = before.state.members from funext orders] using member

theorem Work.ClaimHistory.trans {a b c : Work} (first : a.ClaimHistory b) (second : b.ClaimHistory c) :
    a.ClaimHistory c := by
  obtain ⟨earlier, hEarlier, before⟩ := first
  obtain ⟨later, hLater, after⟩ := second
  refine ⟨earlier ++ later, by rw [hLater, hEarlier, List.append_assoc], ?_⟩
  intro slot missing listed
  have old := before slot (fun e mem => missing e (hLater ▸ List.mem_append_left _ mem)) listed
  have new := after slot missing old.1
  exact ⟨new.1, new.2.1.trans old.2.1, new.2.2.trans old.2.2⟩

/-- A working transition preserves the entry store and bounds all provisional claims. -/
structure Work.Advances (before after : Work) : Prop where
  valid : after.state.Valid
  clock : after.state.clock = before.state.clock
  claims : ClaimFlow before.state after.state
  baseline : after.baseline = before.baseline
  sources : before.SourcesBounded → after.SourcesBounded
  continuedPause : ∃ added : List (Slot × Option Cell), after.pauseCells = added ++ before.pauseCells
  history : before.ClaimHistory after
  lifetimes : after.state.lifetimes ⊆ before.state.lifetimes

theorem Work.Advances.refl (w : Work) (valid : w.state.Valid) : w.Advances w :=
  ⟨valid, rfl, ClaimFlow.refl _, rfl, id, ⟨[], rfl⟩, Work.ClaimHistory.of_same rfl rfl rfl, fun _ mem => mem⟩

theorem Work.Advances.trans {a b c : Work} (valid : a.state.Valid)
    (first : a.Advances b) (second : b.Advances c) : a.Advances c :=
  have continued : ∃ added : List (Slot × Option Cell), c.pauseCells = added ++ a.pauseCells := by
    obtain ⟨earlier, he⟩ := first.continuedPause
    obtain ⟨later, hl⟩ := second.continuedPause
    exact ⟨later ++ earlier, by rw [hl, he, List.append_assoc]⟩
  ⟨second.valid, second.clock.trans first.clock, ClaimFlow.trans valid first.claims second.claims,
    second.baseline.trans first.baseline, fun bounds => second.sources (first.sources bounds), continued, first.history.trans second.history, fun _ mem => first.lifetimes (second.lifetimes mem)⟩

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.State.fill_claimFlow' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.State.fill_claimFlow

/-- info: 'AutomatonModel.Engine.scalar_install_follows' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.scalar_install_follows
