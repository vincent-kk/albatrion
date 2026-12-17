import AutomatonModel.Engine.Commit
import AutomatonModel.Engine.StoreProofs

namespace AutomatonModel.Engine
open Shape (Slot)

private theorem commit_cells (s : State) (places : List Place) :
    (s.commit places).cells =
      s.cells.filterMap fun e =>
        if s.keptAt places e.1 then some (e.1, adoptCell places e.1 e.2) else none := rfl

theorem State.cell_commit (s : State) (places : List Place) (slot : Slot) :
    (s.commit places).cell slot =
      if s.keptAt places slot then (s.cell slot).map (adoptCell places slot) else none := by
  unfold State.cell
  rw [commit_cells, lookup_retain]

private theorem replaced_witness (s : State) (places : List Place) (slot : Slot)
    (h : s.keptAt places slot = false) :
    ∃ atSlot ∈ lineage slot, ∃ p ∈ places, ∃ old kind,
      s.cell atSlot = some old ∧ old.kind = some kind ∧ p.slot = atSlot ∧ p.kind ≠ kind := by
  suffices step : ∃ atSlot ∈ lineage slot, s.replacedAt places atSlot = true by
    obtain ⟨atSlot, hl, hr⟩ := step
    unfold State.replacedAt at hr
    cases hc : s.cell atSlot with
    | none => simp [hc] at hr
    | some old =>
      cases hp : places.find? (·.slot == atSlot) with
      | none => simp [hc, hp] at hr
      | some p =>
        have member := List.mem_of_find?_eq_some hp
        have same : p.slot = atSlot := by
          have := List.find?_some hp
          simpa using this
        cases hk : old.kind with
        | none => simp [hc, hp, hk] at hr
        | some kind =>
          refine ⟨atSlot, hl, p, member, old, kind, hc, hk, same, ?_⟩
          simpa [hc, hp, hk, ne_comm] using hr
  induction slot with
  | root => exact ⟨.root, by simp [lineage], by simpa [State.keptAt] using h⟩
  | prop owner key ih | item owner key ih | vacant owner key ih =>
    simp only [State.keptAt, Bool.and_eq_false_iff] at h
    rcases h with replaced | parent
    · exact ⟨_, List.mem_cons_self, by simpa using replaced⟩
    · obtain ⟨a, member, replaced⟩ := ih parent
      exact ⟨a, by simp [lineage, member], replaced⟩

/-- A source disappears only with a replaced lifetime at its slot or at an owning ancestor.
Every surviving source comes from that slot and keeps its content and dates. -/
theorem commit_discards_only_replaced (s : State) (places : List Place) (valid : s.Valid) :
    (∀ slot old, s.cell slot = some old → (s.commit places).cell slot = none →
      ∃ atSlot ∈ lineage slot, ∃ p ∈ places, ∃ owner kind,
        s.cell atSlot = some owner ∧ owner.kind = some kind ∧ p.slot = atSlot ∧ p.kind ≠ kind) ∧
    (∀ slot new, (s.commit places).cell slot = some new →
      ∃ old, s.cell slot = some old ∧
        new.content = old.content ∧ new.cause = old.cause ∧ new.wave = old.wave ∧ old.cause ≤ s.clock) := by
  constructor
  · intro slot old hc hh
    rw [State.cell_commit, hc] at hh
    cases hk : s.keptAt places slot
    · exact replaced_witness s places slot hk
    · simp [hk] at hh
  · intro slot new hh
    rw [State.cell_commit] at hh
    split at hh
    · cases hc : s.cell slot with
      | none => simp [hc] at hh
      | some old =>
        have eq : adoptCell places slot old = new := by simpa [hc] using hh
        subst new
        exact ⟨old, rfl, rfl, rfl, rfl, State.cell_le_clock valid hc⟩
    · simp at hh

theorem State.commit_valid (s : State) (places : List Place) (valid : s.Valid) :
    (s.commit places).Valid := by
  have keepsMembers : ∀ slot, s.keptAt places slot = true →
      (s.commit places).members slot = s.members slot := by
    intro slot h
    apply State.members_eq_of_content
    rw [State.cell_commit, ite_eq_left h]
    cases s.cell slot <;> rfl
  have keepsMembership : ∀ slot, s.keptAt places slot = true → s.hasMembership slot = true →
      (s.commit places).hasMembership slot = true := by
    intro slot
    induction slot with
    | root => simp [State.hasMembership, membershipIn]
    | prop owner name ih | vacant owner name ih =>
      intro kept member
      exact ih (Bool.and_eq_true_iff.mp kept).2 member
    | item owner number ih =>
      intro kept member
      have parent := (Bool.and_eq_true_iff.mp kept).2
      simp only [State.hasMembership, membershipIn, Bool.and_eq_true] at member ⊢
      rw [keepsMembers owner parent]
      exact ⟨member.1, ih parent member.2⟩
  refine ⟨?_, ?_⟩
  · rw [commit_cells]
    exact valid.1.sublist (keys_retain _ _ _)
  · apply List.all_eq_true.mpr
    intro ⟨slot, c⟩ entry
    rw [commit_cells, List.mem_filterMap] at entry
    obtain ⟨⟨oldSlot, old⟩, original, changed⟩ := entry
    dsimp only at changed
    split at changed
    · rename_i keep
      obtain ⟨same, eq⟩ := Prod.mk.inj (Option.some.inj changed)
      subst slot
      subst c
      have bounds := Bool.and_eq_true_iff.mp (List.all_eq_true.mp valid.2 _ original)
      exact Bool.and_eq_true_iff.mpr ⟨bounds.1, keepsMembership _ keep bounds.2⟩
    · simp at changed

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.commit_discards_only_replaced' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.commit_discards_only_replaced
/-- info: 'AutomatonModel.Engine.State.commit_valid' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.State.commit_valid
