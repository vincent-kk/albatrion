import AutomatonModel.Theorems

namespace AutomatonModel.Engine
open Shape (Slot)

def Cell.notEarlier (new old : Cell) : Prop :=
  old.cause < new.cause ∨ old.cause = new.cause ∧ old.wave ≤ new.wave

theorem Cell.notEarlier.trans {a b c : Cell} (ab : b.notEarlier a) (bc : c.notEarlier b) :
    c.notEarlier a := by
  unfold Cell.notEarlier at *
  omega

def KeepsClaims (s t : State) : Prop :=
  ∀ slot old, s.cell slot = some old → ∃ new, t.cell slot = some new ∧ new.notEarlier old

theorem KeepsClaims.refl (s : State) : KeepsClaims s s :=
  fun _ old found => ⟨old, found, Or.inr ⟨rfl, Nat.le_refl _⟩⟩

theorem KeepsClaims.trans {s t u : State} (first : KeepsClaims s t) (second : KeepsClaims t u) :
    KeepsClaims s u := by
  intro slot old found
  obtain ⟨mid, atMid, order⟩ := first slot old found
  obtain ⟨new, atNew, later⟩ := second slot mid atMid
  exact ⟨new, atNew, Cell.notEarlier.trans order later⟩

/-- A later installation of an owning container can end an old member's identity. -/
def ReplacedOwner (s t : State) (slot : Slot) : Prop :=
  ∃ owner ∈ lineage slot, owner ≠ slot ∧ ∃ old new,
    s.cell owner = some old ∧ t.cell owner = some new ∧ new.notEarlier old ∧
    (old.content = .object ∨ ∃ members, old.content = .array members) ∧
    (old.content ≠ new.content ∨ old.cause < new.cause ∨ old.wave < new.wave)

/-- At a working boundary, each surviving claim is causal. Its owner can end it by replacement. -/
def Follows (s t : State) : Prop :=
  ∀ slot old, s.cell slot = some old →
    (∃ new, t.cell slot = some new ∧ new.notEarlier old) ∨ ReplacedOwner s t slot

theorem lookup_map_same (l : List (Slot × Cell)) (slot : Slot) (old c : Cell)
    (h : l.lookup slot = some old) :
    (l.map fun e => if e.1 == slot then (slot, c) else e).lookup slot = some c := by
  induction l with
  | nil => simp at h
  | cons head tail ih =>
    obtain ⟨name, x⟩ := head
    rw [List.map_cons]
    by_cases hs : name = slot
    · subst hs
      simp
    · have ne : (name == slot) = false := by simpa using hs
      have ne' : (slot == name) = false := by simpa using fun e : slot = name => hs e.symm
      rw [lookup_step, ne'] at h
      have same : (if ((name, x) : Slot × Cell).1 == slot then (slot, c) else (name, x)) = (name, x) := by
        simp [ne]
      rw [same, lookup_step, ne']
      exact ih h

/-- A raw install tests exactly the pair of causal indices. -/
theorem claim_stands_iff (s : State) (slot : Slot) (content : Content) (cause wave : Nat)
    (old : Cell) (h : s.cell slot = some old) :
    (old.admits cause wave = true →
      ((s.claim slot content cause wave).cell slot).map (fun c => (c.content, c.cause, c.wave)) =
        some (content, cause, wave)) ∧
    (old.admits cause wave = false → s.claim slot content cause wave = s) := by
  unfold State.claim
  rw [h]
  constructor
  · intro yes
    simp only [yes, ite_true]
    unfold State.cell at h ⊢
    rw [lookup_map_same _ _ _ _ h]
    rfl
  · intro no
    simp [no]

theorem claim_keeps_claims (s : State) (slot : Slot) (content : Content) (cause wave : Nat) :
    KeepsClaims s (s.claim slot content cause wave) := by
  intro other old found
  by_cases same : other = slot
  · subst other
    obtain ⟨yes, no⟩ := claim_stands_iff s slot content cause wave old found
    cases flag : old.admits cause wave
    · rw [no flag]
      exact ⟨old, found, Or.inr ⟨rfl, Nat.le_refl _⟩⟩
    · have chosen := yes flag
      cases h : (s.claim slot content cause wave).cell slot with
      | none => simp [h] at chosen
      | some new =>
        simp only [h, Option.map_some, Option.some.injEq, Prod.mk.injEq] at chosen
        refine ⟨new, rfl, ?_⟩
        unfold Cell.notEarlier
        rw [chosen.2.1, chosen.2.2]
        simp [Cell.admits] at flag
        rcases flag with later | ⟨same, later⟩
        · exact Or.inl later
        · exact Or.inr ⟨same.symm, later⟩
  · exact ⟨old, by rw [claim_other _ _ _ _ _ _ same]; exact found, Or.inr ⟨rfl, Nat.le_refl _⟩⟩

theorem claim_follows (s : State) (slot : Slot) (content : Content) (cause wave : Nat) :
    Follows s (s.claim slot content cause wave) :=
  fun other old found => Or.inl (claim_keeps_claims s slot content cause wave other old found)

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.claim_stands_iff' depends on axioms: [propext, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.claim_stands_iff
