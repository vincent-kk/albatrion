import AutomatonModel.Engine.StorageBounds
import AutomatonModel.Engine.ClaimOrder

namespace AutomatonModel.Engine
open Shape (Slot)

theorem lineage_size {slot ancestor : Slot} (h : ancestor ∈ lineage slot) :
    sizeOf ancestor ≤ sizeOf slot := by
  induction slot with
  | root =>
    have eq : ancestor = .root := by simpa [lineage] using h
    subst ancestor
    omega
  | prop owner key ih | item owner key ih | vacant owner key ih =>
    simp only [lineage, List.mem_cons] at h
    rcases h with equal | inside
    · subst ancestor
      omega
    · have smaller := ih inside
      simp_wf
      omega

theorem owner_in_lineage {slot array : Slot} {n : Nat} (h : .item array n ∈ lineage slot) :
    array ∈ lineage slot := by
  induction slot with
  | root => simp [lineage] at h
  | prop owner key ih | vacant owner key ih =>
    simp only [lineage, List.mem_cons] at h ⊢
    exact Or.inr (ih (by simpa using h))
  | item owner number ih =>
    simp only [lineage, List.mem_cons] at h ⊢
    rcases h with eq | above
    · obtain ⟨own, _⟩ := Shape.Slot.item.inj eq
      subst owner
      exact Or.inr (by cases array <;> simp [lineage])
    · exact Or.inr (ih above)

theorem State.install_keeps_claims (s : State) (claims : List (Slot × Content)) (cause wave : Nat) :
    KeepsClaims s (s.install claims cause wave) := by
  induction claims generalizing s with
  | nil => exact KeepsClaims.refl s
  | cons e rest ih =>
    exact KeepsClaims.trans (claim_keeps_claims s e.1 e.2 cause wave) (ih _)

theorem State.fill_keeps_claims (s : State) (slot : Slot) (cause wave : Nat)
    (filled : State) (target : Slot) (h : s.fill slot cause wave = some (filled, target)) :
    KeepsClaims s filled := by
  unfold State.fill at h
  split at h
  · rename_i array index
    dsimp only at h
    split at h
    · cases h
      exact KeepsClaims.refl s
    · split at h
      · simp at h
      · have eq := congrArg Prod.fst (Option.some.inj h)
        dsimp only at eq
        rw [← eq]
        let added := List.range' s.nextItem (index + 1 - (s.members array).length)
        let allocated := { s with nextItem := s.nextItem + added.length }
        have keeps : KeepsClaims s allocated := KeepsClaims.refl s
        exact KeepsClaims.trans (KeepsClaims.trans keeps (claim_keeps_claims allocated array
          (.array (s.members array ++ added)) cause wave)) (State.install_keeps_claims _ _ _ _)
  · cases h
    exact KeepsClaims.refl s

end AutomatonModel.Engine
