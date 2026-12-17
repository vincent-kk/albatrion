import AutomatonModel.Theorems
import AutomatonModel.Engine.StoreProofs

namespace AutomatonModel.Engine
open Shape (Slot)

/-- Installing a supplied subtree can temporarily leave old membership to be closed. -/
structure State.Bounded (s : State) : Prop where
  unique : (s.cells.map Prod.fst).Nodup
  cells : ∀ entry ∈ s.cells,
    entry.2.cause ≤ s.clock ∧ entry.2.content.Valid s.nextItem

theorem State.Valid.bounded {s : State} (valid : s.Valid) : s.Bounded := by
  refine ⟨valid.1, ?_⟩
  intro entry he
  obtain ⟨slot, cell⟩ := entry
  exact of_decide_eq_true (Bool.and_eq_true_iff.mp (List.all_eq_true.mp valid.2 _ he)).1

theorem State.Bounded.valid {s : State} (bounded : s.Bounded)
    (membership : ∀ entry ∈ s.cells, s.hasMembership entry.1 = true) : s.Valid := by
  refine ⟨bounded.unique, List.all_eq_true.mpr ?_⟩
  rintro ⟨slot, cell⟩ member
  exact Bool.and_eq_true_iff.mpr
    ⟨decide_eq_true (bounded.cells _ member), membership _ member⟩

theorem lookup_member {s : State} {slot : Slot} {c : Cell} (h : s.cell slot = some c) :
    (slot, c) ∈ s.cells := by
  obtain ⟨pre, post, eq, _⟩ := List.lookup_eq_some_iff.mp h
  rw [eq]; simp

theorem Content.Valid.raise {content : Content} {old new : Nat}
    (valid : content.Valid old) (le : old ≤ new) : content.Valid new := by
  cases content with
  | scalar | object => trivial
  | array ids =>
    refine ⟨valid.1, List.all_eq_true.mpr ?_⟩
    intro id mem
    exact decide_eq_true (Nat.lt_of_lt_of_le
      (of_decide_eq_true (List.all_eq_true.mp valid.2 id mem)) le)

theorem State.Bounded.raise {s : State} (h : s.Bounded) (nextItem clock : Nat)
    (items : s.nextItem ≤ nextItem) (time : s.clock ≤ clock) :
    ({ s with nextItem, clock } : State).Bounded := by
  refine ⟨h.unique, ?_⟩
  intro e he
  have old := h.cells e he
  exact ⟨Nat.le_trans old.1 time, old.2.raise items⟩

theorem State.cell_endUnlisted (s : State) (slot : Slot) :
    s.endUnlisted.cell slot = if s.hasMembership slot then s.cell slot else none := by
  simp only [State.endUnlisted, State.cell, lookup_filter]

theorem State.endUnlisted_membership (s : State) (slot : Slot)
    (h : s.hasMembership slot = true) : s.endUnlisted.hasMembership slot = true := by
  induction slot with
  | root => rfl
  | prop owner name ih | vacant owner name ih => exact ih h
  | item owner number ih =>
    have data := Bool.and_eq_true_iff.mp h
    have members : s.endUnlisted.members owner = s.members owner := by
      apply State.members_eq_of_content
      have keep : s.hasMembership owner = true := data.2
      rw [State.cell_endUnlisted, ite_eq_left keep]
    exact Bool.and_eq_true_iff.mpr ⟨by rw [members]; exact data.1, ih data.2⟩

theorem State.endUnlisted_valid (s : State) (h : s.Bounded) : s.endUnlisted.Valid := by
  apply State.Bounded.valid
  · refine ⟨h.unique.sublist (List.filter_sublist.map Prod.fst), ?_⟩
    intro e he
    exact h.cells e (List.mem_filter.mp he).1
  · intro e he
    exact s.endUnlisted_membership e.1 (List.mem_filter.mp he).2

private theorem mapClaimKeys (cells : List (Slot × Cell)) (slot : Slot) (cell : Cell) :
    (cells.map (fun e => if e.1 == slot then (slot, cell) else e) |>.map Prod.fst) =
      cells.map Prod.fst := by
  rw [List.map_map]
  apply List.map_congr_left
  intro e _
  dsimp only [Function.comp_apply]
  split
  · rename_i matchSlot
    exact (beq_iff_eq.mp matchSlot).symm
  · rfl

theorem State.claim_bounded (s : State) (h : s.Bounded) (slot : Slot) (content : Content)
    (cause wave : Nat) (date : cause ≤ s.clock) (allocated : content.Valid s.nextItem) :
    (s.claim slot content cause wave).Bounded := by
  unfold State.claim
  split
  · rename_i oldNone
    refine ⟨?_, ?_⟩
    · simp only [List.map_append, List.map_cons, List.map_nil]
      apply List.nodup_append.mpr
      refine ⟨h.unique, by simp, ?_⟩
      intro a apart b bpart
      obtain ⟨⟨key,c⟩, member, eq⟩ := List.mem_map.mp apart
      simp only [List.mem_singleton] at bpart
      subst a
      subst b
      exact Ne.symm (by simpa using List.lookup_eq_none_iff.mp oldNone (key, c) member)
    · intro e he
      simp only [List.mem_append, List.mem_singleton] at he
      rcases he with original | final
      · exact h.cells e original
      · subst e
        exact ⟨date, allocated⟩
  · rename_i old hadOld
    split
    · refine ⟨?_, ?_⟩
      · rw [mapClaimKeys]
        exact h.unique
      · intro e he
        obtain ⟨source, member, equal⟩ := List.mem_map.mp he
        rw [← equal]
        split
        · exact ⟨date, allocated⟩
        · exact h.cells source member
    · exact h

theorem State.members_bounded (s : State) (h : s.Bounded) (array : Slot) :
    (Content.array (s.members array)).Valid s.nextItem := by
  cases found : s.cell array with
  | none => simp [State.members, found, Content.Valid]
  | some cell =>
    have bounded := (h.cells _ (lookup_member found)).2
    cases hc : cell.content with
    | object | scalar => simp [State.members, found, hc, Content.Valid]
    | array m => simpa [State.members, found, hc] using bounded

theorem State.withdraw_bounded (s : State) (h : s.Bounded) (slot : Slot) :
    (s.withdraw slot).Bounded := by
  refine ⟨h.unique.sublist (List.filter_sublist.map Prod.fst), ?_⟩
  intro e he
  exact h.cells _ (List.mem_filter.mp he).1

end AutomatonModel.Engine
