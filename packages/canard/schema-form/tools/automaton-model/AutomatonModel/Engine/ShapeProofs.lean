import AutomatonModel.Engine.BoundaryProofs

namespace AutomatonModel.Engine
open Shape (Slot distinctInOrder)

theorem Slot.within_self (s : Slot) : s.isWithin s = true := by
  cases s <;> simp [Slot.isWithin]

theorem Slot.within_depth {s a : Slot} (h : s.isWithin a = true) : a.depth ≤ s.depth := by
  induction s with
  | root =>
    have same := beq_iff_eq.mp h
    subst a
    exact Nat.le_refl _
  | prop parent key ih | item parent key ih | vacant parent key ih =>
    simp only [Slot.isWithin, Bool.or_eq_true, beq_iff_eq] at h
    rcases h with rfl | located
    · exact Nat.le_refl _
    · exact Nat.le_succ_of_le (ih located)

theorem Slot.within_trans {s a b : Slot} (ha : s.isWithin a = true) (hb : a.isWithin b = true) :
    s.isWithin b = true := by
  induction s with
  | root =>
    have same := beq_iff_eq.mp ha
    subst a
    exact hb
  | prop parent key ih | item parent key ih | vacant parent key ih =>
    simp only [Slot.isWithin, Bool.or_eq_true, beq_iff_eq] at ha
    rcases ha with rfl | parentWithin
    · exact hb
    · simp [Slot.isWithin, ih parentWithin]

theorem Slot.same_depth_owner {s a b : Slot} (ha : s.isWithin a = true) (hb : s.isWithin b = true)
    (depth : a.depth = b.depth) : a = b := by
  induction s with
  | root => exact (beq_iff_eq.mp ha).trans (beq_iff_eq.mp hb).symm
  | prop parent key ih | item parent key ih | vacant parent key ih =>
    simp only [Slot.isWithin, Bool.or_eq_true, beq_iff_eq] at ha hb
    rcases ha with rfl | ha <;> rcases hb with rfl | hb
    · rfl
    · have small := Slot.within_depth hb
      simp only [Slot.depth] at depth
      omega
    · have small := Slot.within_depth ha
      simp only [Slot.depth] at depth
      omega
    · exact ih ha hb

theorem Form.selected_at (F : Form) (select : Slot → Nat → Bool) (slot : Slot) (pattern : Pattern)
    (owners : List Lifetime) (p : Place) (chosen : F.selected select slot pattern owners = some p) :
    p.slot = slot ∧ p.pattern = pattern ∧ p.owners = owners := by
  unfold Form.selected at chosen
  rcases Option.map_eq_some_iff.mp chosen with ⟨_, _, rfl⟩
  exact ⟨rfl, rfl, rfl⟩

theorem Form.childPlaces_owner (F : Form) (s : State) (overlay : SourceOverlay) (p : Place)
    (branch : Slot × Step) (h : branch ∈ F.childPlaces s overlay p) :
    ownerOf branch.1 = some p.slot := by
  unfold Form.childPlaces at h
  split at h
  · simp at h
  unfold Form.branchChildren at h
  dsimp only at h
  split at h
  · obtain ⟨_, _, rfl⟩ := List.mem_map.mp h
    rfl
  · rcases List.mem_append.mp h with member | vacant
    · obtain ⟨⟨_, _⟩, _, rfl⟩ := List.mem_map.mp member
      rfl
    · obtain ⟨_, _, rfl⟩ := List.mem_map.mp vacant
      rfl
  · simp at h

theorem Slot.child_depth {child parent : Slot} (h : ownerOf child = some parent) :
    child.depth = parent.depth + 1 := by
  cases child <;> simp [ownerOf] at h
  all_goals rw [h]; rfl

theorem Slot.child_within {child parent : Slot} (h : ownerOf child = some parent) :
    child.isWithin parent = true := by
  cases child <;> simp [ownerOf] at h
  all_goals rw [h]; simp [Slot.isWithin, Slot.within_self]

theorem Form.expandWithin_below (F : Form) (s : State) (overlay : SourceOverlay)
    (select : Slot → Nat → Bool) (fuel : Nat) (slot : Slot) (pattern : Pattern) (owners : List Lifetime)
    (p : Place) (present : p ∈ F.expandWithin s overlay select fuel slot pattern owners) :
    p.slot.isWithin slot = true := by
  induction fuel generalizing slot pattern owners p with
  | zero => simp [Form.expandWithin] at present
  | succ fuel ih =>
    unfold Form.expandWithin at present
    split at present
    · simp at present
    · split at present
      · simp at present
      · rename_i q chosen
        have q_at := (F.selected_at select slot pattern owners q chosen).1
        rcases List.mem_cons.mp present with rfl | below
        · exact q_at ▸ Slot.within_self _
        · obtain ⟨branch, listed, member⟩ := List.mem_flatMap.mp below
          have location := ih branch.1 (pattern ++ [branch.2]) q.lineage p member
          have ancestor := F.childPlaces_owner s overlay q branch listed
          exact Slot.within_trans location (Slot.child_within (q_at ▸ ancestor))

theorem Form.expandWithin_owners (F : Form) (s : State) (overlay : SourceOverlay)
    (select : Slot → Nat → Bool) (fuel : Nat) (slot : Slot) (pattern : Pattern) (owners : List Lifetime)
    (p : Place) (present : p ∈ F.expandWithin s overlay select fuel slot pattern owners)
    (owner : Lifetime) (inLineage : owner ∈ p.lineage) :
    owner ∈ owners ∨ ∃ q ∈ F.expandWithin s overlay select fuel slot pattern owners, q.binding = owner := by
  induction fuel generalizing slot pattern owners p with
  | zero => simp [Form.expandWithin] at present
  | succ fuel ih =>
    unfold Form.expandWithin at present ⊢
    split at present
    · simp at present
    · rename_i within
      rw [ite_eq_right within]
      split at present
      · simp at present
      · rename_i q chosen
        have q_owners := (F.selected_at select slot pattern owners q chosen).2.2
        have upstream (below : owner ∈ q.lineage) : owner ∈ owners ∨ owner = q.binding := by
          rcases List.mem_cons.mp below with eq | upper
          · exact Or.inr eq
          · exact Or.inl (q_owners ▸ upper)
        rcases List.mem_cons.mp present with rfl | below
        · rcases upstream inLineage with old | same
          · exact Or.inl old
          · exact Or.inr ⟨p, List.mem_cons_self, same.symm⟩
        · obtain ⟨branch, listed, member⟩ := List.mem_flatMap.mp below
          rcases ih branch.1 (pattern ++ [branch.2]) q.lineage p member inLineage with old | found
          · rcases upstream old with ancestor | eq
            · exact Or.inl ancestor
            · exact Or.inr ⟨q, List.mem_cons_self, eq.symm⟩
          · obtain ⟨other, there, eq⟩ := found
            exact Or.inr ⟨other, List.mem_cons_of_mem _ (List.mem_flatMap.mpr ⟨branch, listed, there⟩), eq⟩

theorem Form.project_owners (F : Form) (s : State) (overlay : SourceOverlay) (p : Place)
    (present : p ∈ F.project s overlay) (owner : Lifetime) (inLineage : owner ∈ p.lineage) :
    ∃ q ∈ F.project s overlay, q.binding = owner := by
  rcases F.expandWithin_owners s overlay (F.select s) (F.depth + 1) .root [] [] p present
      owner inLineage with impossible | found
  · simp at impossible
  · exact found

private theorem nodup_map {α β : Type} (f : α → β) {xs : List α}
    (injective : ∀ a b, f a = f b → a = b) (unique : xs.Nodup) : (xs.map f).Nodup := by
  unfold List.Nodup at *
  rw [List.pairwise_map]
  exact unique.imp (fun different equal => different (injective _ _ equal))

theorem Form.childPlaces_unique (F : Form) (w : Work) (valid : w.state.Valid) (sources : w.SourcesBounded)
    (p : Place) : ((F.childPlaces w.state w.overlay p).map Prod.fst).Nodup := by
  unfold Form.childPlaces
  split
  · simp
  unfold Form.branchChildren
  dsimp only
  split
  · rw [List.map_map]
    apply nodup_map _ (fun a b eq => Shape.Slot.prop.inj eq |>.2)
    exact nodup_distinctInOrder _
  · let members := w.state.selectedMembers w.overlay p.slot p.lineage
    have validOrder := w.selectedMembers_valid valid sources p.slot p.lineage
    rw [List.map_append]
    apply List.nodup_append.mpr
    refine ⟨?_, ?_, ?_⟩
    · rw [List.map_map]
      change (members.zipIdx.map (fun x => Slot.item p.slot x.1)).Nodup
      have related : members.zipIdx.map (fun x => Slot.item p.slot x.1) =
          members.map (Slot.item p.slot) := by
        rw [← List.zipIdx_map_fst 0 members, List.map_map]
        congr
        exact List.zipIdx_map_fst 0 members
      rw [related]
      exact nodup_map _ (fun a b eq => Shape.Slot.item.inj eq |>.2) validOrder.1
    · rw [List.map_map]
      exact nodup_map _ (fun a b eq => Shape.Slot.vacant.inj eq |>.2) ((nodup_distinctInOrder _).filter _)
    · intro a left b right equal
      rw [List.map_map] at left right
      obtain ⟨⟨_, _⟩, _, rfl⟩ := List.mem_map.mp left
      obtain ⟨_, _, rfl⟩ := List.mem_map.mp right
      cases equal
  · simp

private theorem flatMap_unique {α β γ : Type} (xs : List α) (tag : α → γ) (f : α → List β) (key : β → Slot)
    (unique : (xs.map tag).Nodup)
    (each : ∀ a ∈ xs, ((f a).map key).Nodup)
    (separate : ∀ a ∈ xs, ∀ b ∈ xs, tag a ≠ tag b →
      ∀ u ∈ f a, ∀ v ∈ f b, key u ≠ key v) : ((xs.flatMap f).map key).Nodup := by
  induction xs with
  | nil => simp
  | cons a rest ih =>
    have unique := List.nodup_cons.mp (show (tag a :: rest.map tag).Nodup from unique)
    simp only [List.flatMap_cons, List.map_append, List.nodup_append]
    refine ⟨each a List.mem_cons_self, ?_, ?_⟩
    · apply ih unique.2
      · exact fun b hb => each b (List.mem_cons_of_mem _ hb)
      · exact fun a' ha b hb => separate a' (List.mem_cons_of_mem _ ha) b (List.mem_cons_of_mem _ hb)
    · intro x hx y hy
      obtain ⟨u, hu, rfl⟩ := List.mem_map.mp hx
      obtain ⟨v, target, rfl⟩ := List.mem_map.mp hy
      obtain ⟨b, hb, hv⟩ := List.mem_flatMap.mp target
      exact separate a List.mem_cons_self b (List.mem_cons_of_mem _ hb)
        (fun same => unique.1 (same ▸ List.mem_map.mpr ⟨b, hb, rfl⟩)) u hu v hv

theorem Form.expandWithin_unique (F : Form) (w : Work) (valid : w.state.Valid) (sources : w.SourcesBounded)
    (select : Slot → Nat → Bool) (fuel : Nat) (slot : Slot) (pattern : Pattern) (owners : List Lifetime) :
    ((F.expandWithin w.state w.overlay select fuel slot pattern owners).map Place.slot).Nodup := by
  induction fuel generalizing slot pattern owners with
  | zero => simp [Form.expandWithin]
  | succ fuel ih =>
    unfold Form.expandWithin
    split
    · simp
    · split
      · simp
      · rename_i p _
        rw [List.map_cons, List.nodup_cons]
        constructor
        · intro occurs
          obtain ⟨q, there, same⟩ := List.mem_map.mp occurs
          obtain ⟨child, hs, hq⟩ := List.mem_flatMap.mp there
          have depth := Slot.within_depth (F.expandWithin_below w.state w.overlay select _ _ _ _ _ hq)
          have parentDepth := Slot.child_depth (F.childPlaces_owner w.state w.overlay p child hs)
          rw [parentDepth, same] at depth
          omega
        · apply flatMap_unique _ Prod.fst _ Place.slot (F.childPlaces_unique w valid sources p)
          · intro child _
            exact ih child.1 (pattern ++ [child.2]) p.lineage
          · intro a ha b hb different q hq r hr eq
            have left := F.expandWithin_below w.state w.overlay select _ _ _ _ _ hq
            have right := F.expandWithin_below w.state w.overlay select _ _ _ _ _ hr
            have da := Slot.child_depth (F.childPlaces_owner w.state w.overlay p a ha)
            have db := Slot.child_depth (F.childPlaces_owner w.state w.overlay p b hb)
            exact different (Slot.same_depth_owner left (eq.symm ▸ right) (da.trans db.symm))

theorem Form.project_unique (F : Form) (w : Work) (valid : w.state.Valid) (sources : w.SourcesBounded) :
    ((w.project F).map Place.slot).Nodup :=
  F.expandWithin_unique w valid sources (F.select w.state) (F.depth + 1) .root [] []

theorem findPlace_of_mem {places : List Place} {p : Place}
    (unique : (places.map Place.slot).Nodup) (present : p ∈ places) :
    places.find? (·.slot == p.slot) = some p := by
  induction places with
  | nil => contradiction
  | cons q rest ih =>
    have unique := List.nodup_cons.mp (show (q.slot :: rest.map Place.slot).Nodup from unique)
    rcases List.mem_cons.mp present with rfl | inRest
    · simp
    · have different : q.slot ≠ p.slot := fun eq =>
        unique.1 (eq ▸ List.mem_map.mpr ⟨p, inRest, rfl⟩)
      simp [different, ih unique.2 inRest]

end AutomatonModel.Engine
