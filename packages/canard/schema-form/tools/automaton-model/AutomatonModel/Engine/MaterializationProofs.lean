import AutomatonModel.Engine.QuietClaimProofs
import AutomatonModel.Engine.ArrayWidthProofs
import AutomatonModel.Engine.ShapeProofs

namespace AutomatonModel.Engine
open Shape (Slot)

private theorem filledItem (s filled : State) (array target : Slot) (index cause wave : Nat)
    (h : s.fill (.vacant array index) cause wave = some (filled, target)) :
    ∃ id, target = .item array id := by
  simp only [State.fill] at h
  split at h
  · cases h
    exact ⟨_, rfl⟩
  · split at h
    · contradiction
    · cases h
      exact ⟨_, rfl⟩

theorem State.materialize_flow (s filled : State) (slot target : Slot) (cause wave : Nat)
    (valid : s.Bounded) (date : cause ≤ s.clock)
    (found : s.materialize cause wave slot = some (filled, target)) :
    ClaimFlow s filled ∧ KeepsClaims s filled := by
  induction slot generalizing s filled target with
  | root =>
    cases found
    exact ⟨ClaimFlow.refl _, KeepsClaims.refl _⟩
  | prop parent key ih | item parent key ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave parent with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.map_some, Option.some.injEq, Prod.mk.injEq] at found
      obtain ⟨rfl, rfl⟩ := found
      exact ih s intermediate owner valid date outer
  | vacant array index ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave array with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.bind_some] at found
      obtain ⟨first, earlier⟩ := ih s intermediate owner valid date outer
      have bounds := s.materialize_bounds intermediate array owner cause wave valid date outer
      have last := intermediate.fill_bounded_flow (.vacant owner index) cause wave bounds.1
        (bounds.2.1 ▸ date) filled target found
      have preserved :=
        earlier.trans (intermediate.fill_keeps_claims (.vacant owner index) cause wave filled target found)
      refine ⟨⟨Nat.le_trans first.allocation last.allocation, ?_, ?_⟩, preserved⟩
      · intro parent n allocated gone
        exact last.noReuse parent n (Nat.lt_of_lt_of_le allocated first.allocation)
          (first.noReuse parent n allocated gone)
      · exact fun key old h => Or.inl (preserved key old h)

private theorem owner_outside {child parent other : Slot} (h : ownerOf child = some parent)
    (outside : child.isWithin other = false) : parent.isWithin other = false := by
  apply Bool.eq_false_iff.mpr
  intro covers
  have within := Slot.within_trans (Slot.child_within h) covers
  rw [outside] at within
  contradiction

theorem State.materialize_quiet (s filled : State) (slot target other : Slot) (cause wave : Nat)
    (valid : s.Bounded) (date : cause ≤ s.clock)
    (found : s.materialize cause wave slot = some (filled, target))
    (outside : target.isWithin other = false) (member : s.hasMembership other = true) :
    filled.hasMembership other = true ∧ filled.cell other = s.cell other := by
  induction slot generalizing s filled target with
  | root => cases found; exact ⟨member, rfl⟩
  | prop parent key ih | item parent key ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave parent with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.map_some, Option.some.injEq, Prod.mk.injEq] at found
      obtain ⟨rfl, rfl⟩ := found
      exact ih s intermediate owner valid date outer (owner_outside rfl outside) member
  | vacant array index ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave array with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.bind_some] at found
      obtain ⟨id, rfl⟩ := filledItem intermediate filled owner target index cause wave found
      have first := ih s intermediate owner valid date outer (owner_outside rfl outside) member
      have bounds := s.materialize_bounds intermediate array owner cause wave valid date outer
      have second := intermediate.fill_quiet filled (.vacant owner index) (.item owner id) other
        cause wave bounds.1 found outside first.1
      exact ⟨second.1, second.2.trans first.2⟩

theorem State.materialize_width (s filled : State) (slot target : Slot) (cause wave width : Nat)
    (valid : s.ArraysWithin width) (position : SlotPositionsWithin width slot)
    (found : s.materialize cause wave slot = some (filled, target)) :
    filled.ArraysWithin width ∧ SlotPositionsWithin width target := by
  induction slot generalizing s filled target with
  | root =>
    cases found
    exact ⟨valid, trivial⟩
  | prop parent key ih | item parent key ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave parent with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.map_some, Option.some.injEq, Prod.mk.injEq] at found
      obtain ⟨rfl, rfl⟩ := found
      exact ih s intermediate owner valid position outer
  | vacant array index ih =>
    unfold State.materialize at found
    cases outer : s.materialize cause wave array with
    | none => simp [outer] at found
    | some pair =>
      obtain ⟨intermediate, owner⟩ := pair
      simp only [outer, Option.bind_some] at found
      obtain ⟨id, rfl⟩ := filledItem intermediate filled owner target index cause wave found
      have first := ih s intermediate owner valid position.1 outer
      exact ⟨intermediate.fill_width filled (.vacant owner index) (.item owner id) cause wave width
        first.1 ⟨first.2, position.2⟩ found, first.2⟩

end AutomatonModel.Engine
