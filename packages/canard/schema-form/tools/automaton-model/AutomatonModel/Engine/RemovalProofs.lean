import AutomatonModel.Engine.AllocationProofs
import AutomatonModel.Engine.CommitProofs

namespace AutomatonModel.Engine
open Shape (Slot)

private theorem within_size {slot target : Slot} (h : slot.isWithin target = true) :
    sizeOf target ≤ sizeOf slot := by
  induction slot with
  | root =>
    have eq : target = .root := beq_iff_eq.mp h
    subst target
    omega
  | prop owner key ih | item owner key ih | vacant owner key ih =>
    simp only [Shape.Slot.isWithin, Bool.or_eq_true, beq_iff_eq] at h
    rcases h with eq | ancestor
    · subst target
      omega
    · have smaller := ih ancestor
      simp_wf
      omega

private theorem array_outside_item (array : Slot) (number : Nat) :
    array.isWithin (.item array number) = false := by
  cases h : array.isWithin (.item array number)
  · rfl
  · have tooLarge := within_size h
    simp only [Shape.Slot.item.sizeOf_spec] at tooLarge
    omega

private theorem members_remove (s : State) (array : Slot) (number : Nat)
    (hadArray : (s.members array).contains number = true) :
    (s.removeStorage array number).members array = (s.members array).erase number := by
  unfold State.members at hadArray
  cases hc : s.cell array with
  | none => simp [hc] at hadArray
  | some c =>
    unfold State.members State.removeStorage
    rw [cell_drop]
    simp only [array_outside_item, Bool.false_eq_true, ite_false, State.cell]
    rw [lookup_map_value (s.removeCell array number)]
    unfold State.cell at hc
    rw [hc]
    simp [State.removeCell, State.members, State.cell, hc]

private theorem members_remove_other (s : State) (array slot : Slot) (number : Nat)
    (other : slot ≠ array) (outside : slot.isWithin (.item array number) = false) :
    (s.removeStorage array number).members slot = s.members slot := by
  apply State.members_eq_of_content
  unfold State.removeStorage
  rw [cell_drop]
  simp only [outside, Bool.false_eq_true, ite_false, State.cell]
  rw [lookup_map_value (s.removeCell array number)]
  have ne : (slot == array) = false := by simpa using other
  simp [State.removeCell, ne, Function.comp_def]

private theorem membership_remove (s : State) (array : Slot) (number : Nat)
    (order : (s.members array).Nodup) (hadArray : (s.members array).contains number = true)
    (slot : Slot) (outside : slot.isWithin (.item array number) = false)
    (member : s.hasMembership slot = true) :
    (s.removeStorage array number).hasMembership slot = true := by
  induction slot with
  | root => rfl
  | prop owner key ih | vacant owner key ih =>
    exact ih (Bool.or_eq_false_iff.mp outside).2 member
  | item owner key ih =>
    have parent := (Bool.or_eq_false_iff.mp outside).2
    have data := Bool.and_eq_true_iff.mp member
    apply Bool.and_eq_true_iff.mpr
    refine ⟨?_, ih parent data.2⟩
    by_cases same : owner = array
    · subst owner
      rw [members_remove s array number hadArray, List.contains_iff_mem]
      have notSame : key ≠ number := by
        intro equalNumber
        subst key
        have := (Bool.or_eq_false_iff.mp outside).1
        simp at this
      exact order.mem_erase_iff.mpr ⟨notSame, List.contains_iff_mem.mp data.1⟩
    · rw [members_remove_other s array owner number same parent]
      exact data.1

theorem State.removeStorage_valid (s : State) (valid : s.Valid) (array : Slot) (number : Nat)
    (hadArray : (s.members array).contains number = true) :
    (s.removeStorage array number).Valid := by
  let update := s.removeCell array number
  have cells : (s.removeStorage array number).cells =
      (s.cells.map fun e => (e.1, update e.1 e.2)).filter fun e => !e.1.isWithin (.item array number) := rfl
  have arrayValid := s.members_bounded valid.bounded array
  change (s.members array).Nodup ∧ _ at arrayValid
  refine ⟨?_, ?_⟩
  · rw [cells]
    apply List.Nodup.sublist (List.filter_sublist.map Prod.fst)
    simpa [List.map_map, Function.comp_def] using valid.1
  · apply List.all_eq_true.mpr
    intro ⟨slot, c⟩ entry
    rw [cells, List.mem_filter, List.mem_map] at entry
    obtain ⟨⟨⟨key, old⟩, previous, eq⟩, outside⟩ := entry
    obtain ⟨same, changed⟩ := Prod.mk.inj eq
    dsimp only at same changed
    subst slot
    subst c
    have original := Bool.and_eq_true_iff.mp (List.all_eq_true.mp valid.2 _ previous)
    refine Bool.and_eq_true_iff.mpr ⟨?_, membership_remove s array number arrayValid.1 hadArray key
      (by simpa using outside) original.2⟩
    have bounds : old.cause ≤ s.clock ∧ old.content.Valid s.nextItem :=
      of_decide_eq_true original.1
    apply decide_eq_true
    change (update key old).cause ≤ s.clock + 1 ∧
      (update key old).content.Valid s.nextItem
    unfold update State.removeCell
    split
    · refine ⟨Nat.le_refl _, arrayValid.1.erase number, ?_⟩
      apply List.all_eq_true.mpr
      intro n hn
      exact List.all_eq_true.mp arrayValid.2 n (List.mem_of_mem_erase hn)
    · exact ⟨Nat.le_succ_of_le bounds.1, bounds.2⟩

theorem release_valid (before after : State) (F : Form) (array : Slot) (valid : after.Valid) :
    (before.release after F array).Valid := by
  let moved := (after.members array).filter fun k =>
    (before.members array).contains k &&
      before.patternOf F (.item array k) != after.patternOf F (.item array k)
  let update := fun (slot : Slot) (c : Cell) =>
    if moved.any (fun k => slot.isWithin (.item array k)) then { c with kind := none } else c
  have cells : (before.release after F array).cells = after.cells.map (fun e => (e.1, update e.1 e.2)) := by
    unfold State.release
    dsimp only
    congr 1
    funext e
    obtain ⟨slot, c⟩ := e
    unfold update
    split <;> rfl
  have members : ∀ slot, (before.release after F array).members slot = after.members slot :=
    fun slot => State.members_eq_of_content (release_held before after F array slot)
  have membership : ∀ slot, (before.release after F array).hasMembership slot = after.hasMembership slot := by
    intro slot
    induction slot <;> simp_all [State.hasMembership, membershipIn]
  refine ⟨?_, ?_⟩
  · rw [cells]
    simpa [List.map_map, Function.comp_def] using valid.1
  · apply List.all_eq_true.mpr
    intro ⟨slot, c⟩ entry
    rw [cells, List.mem_map] at entry
    obtain ⟨⟨key, old⟩, previous, eq⟩ := entry
    obtain ⟨same, changed⟩ := Prod.mk.inj eq
    dsimp only at same changed
    subst slot
    subst c
    dsimp only
    rw [membership]
    have bounds := List.all_eq_true.mp valid.2 (key, old) previous
    unfold update
    split <;> exact bounds

end AutomatonModel.Engine
