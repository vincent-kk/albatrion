import AutomatonModel.Engine.LayoutBoundProofs

namespace AutomatonModel.Engine
open Shape (Slot)

theorem SlotPositionsWithin.mono (slot : Slot) (a b : Nat) (p : SlotPositionsWithin a slot)
    (le : a ≤ b) : SlotPositionsWithin b slot := by
  induction slot with
  | root => trivial
  | prop owner key ih => exact ih p
  | item owner id ih => exact ih p
  | vacant owner index ih => exact ⟨ih p.1, Nat.le_trans p.2 le⟩

def State.ArraysWithin (s : State) (width : Nat) : Prop :=
  ∀ entry ∈ s.cells, entry.2.content.arrayWidth ≤ width

def Work.ArraysWithin (w : Work) (width : Nat) : Prop :=
  w.state.ArraysWithin width ∧
    (∀ source ∈ w.overlay.sources, source.cell.content.arrayWidth ≤ width) ∧
    (∀ entry ∈ w.pauseCells, ∀ cell, entry.2 = some cell → cell.content.arrayWidth ≤ width)

private theorem maximum_under (xs : List Nat) (limit : Nat) (atMost : ∀ x ∈ xs, x ≤ limit) :
    xs.foldr max 0 ≤ limit := by
  induction xs with
  | nil => exact Nat.zero_le _
  | cons x rest ih =>
    exact Nat.max_le.mpr ⟨atMost x List.mem_cons_self, ih (fun y mem => atMost y (List.mem_cons_of_mem _ mem))⟩

theorem Work.ArraysWithin.sourceWidth {w : Work} {width : Nat} (bounded : w.ArraysWithin width) :
    w.sourceWidth ≤ width := by
  unfold Work.sourceWidth
  apply maximum_under
  intro value present
  rcases List.mem_append.mp present with actual | staged
  · obtain ⟨entry, stored, rfl⟩ := List.mem_map.mp actual
    exact bounded.1 entry stored
  · obtain ⟨source, stored, rfl⟩ := List.mem_map.mp staged
    exact bounded.2.1 source stored

private theorem State.member_width (s : State) (width : Nat) (ok : s.ArraysWithin width) (slot : Slot) :
    (s.members slot).length ≤ width := by
  unfold State.members
  cases read : s.cell slot with
  | none => simp
  | some cell =>
    have bound := ok (slot, cell) (lookup_member read)
    cases content : cell.content with
    | array members => simpa [content, Content.arrayWidth] using bound
    | _ => simp [content]

theorem State.claim_width (s : State) (slot : Slot) (content : Content) (cause wave width : Nat)
    (ok : s.ArraysWithin width) (fits : content.arrayWidth ≤ width) :
    (s.claim slot content cause wave).ArraysWithin width := by
  intro entry listed
  unfold State.claim at listed
  split at listed
  · rcases List.mem_append.mp listed with old | new
    · exact ok entry old
    · cases List.mem_singleton.mp new
      exact fits
  · split at listed
    · obtain ⟨old, before, rfl⟩ := List.mem_map.mp listed
      split
      · exact fits
      · exact ok old before
    · exact ok entry listed

private theorem State.install_empty_width (s : State) (keys : List Slot) (cause wave width : Nat)
    (ok : s.ArraysWithin width) :
    (s.install (keys.map (·, Content.scalar none)) cause wave).ArraysWithin width := by
  induction keys generalizing s with
  | nil => exact ok
  | cons key rest ih =>
    exact ih _ (s.claim_width key (.scalar none) cause wave width ok (Nat.zero_le _))

theorem State.fill_width (s filled : State) (slot target : Slot) (cause wave width : Nat)
    (ok : s.ArraysWithin width) (position : SlotPositionsWithin width slot)
    (h : s.fill slot cause wave = some (filled, target)) : filled.ArraysWithin width := by
  unfold State.fill at h
  split at h
  · rename_i _ array index
    dsimp only at h
    split at h
    · cases h; exact ok
    · split at h
      · contradiction
      · cases h
        let ids := List.range' s.nextItem (index + 1 - (s.members array).length)
        let grown := ({ s with nextItem := s.nextItem + ids.length } : State).claim
          array (.array (s.members array ++ ids)) cause wave
        have bounded : grown.ArraysWithin width := by
          apply State.claim_width
          · exact ok
          · have bound := s.member_width width ok array
            have indexBound := position.2
            simp only [ids, Content.arrayWidth, List.length_append, List.length_range']
            omega
        simpa only [List.map_map, Function.comp_def] using
          grown.install_empty_width (ids.map (.item array)) cause wave width bounded
  · cases h; exact ok

theorem Work.stageSource_width (w : Work) (scope : List Lifetime) (slot : Slot) (content : Content)
    (cause width : Nat) (ok : w.ArraysWithin width) (fits : content.arrayWidth ≤ width) :
    (w.stageSource scope slot content cause).ArraysWithin width := by
  refine ⟨ok.1, ?_, ok.2.2⟩
  intro source listed
  rcases List.mem_cons.mp listed with new | old
  · cases new
    exact fits
  · exact ok.2.1 source (List.mem_filter.mp old).1

private theorem Work.ensureContainer_width (w : Work) (lineage : List Lifetime) (owner : Lifetime)
    (cause width : Nat) (ok : w.ArraysWithin width) :
    (w.ensureContainer lineage cause owner).ArraysWithin width := by
  unfold Work.ensureContainer
  dsimp only
  split
  · exact ok
  · split
    · split
      · exact ok
      · exact w.stageSource_width _ _ _ _ _ ok (Nat.zero_le _)
    · split
      · exact ok
      · exact w.stageSource_width _ _ _ _ _ ok (Nat.zero_le _)
    · exact ok

theorem Work.startContainers_width (w : Work) (lineage : List Lifetime) (cause width : Nat)
    (ok : w.ArraysWithin width) : (w.startContainers lineage cause).ArraysWithin width := by
  have build : ∀ (owners : List Lifetime) (working : Work), working.ArraysWithin width →
      (owners.foldl (Work.ensureContainer lineage cause) working).ArraysWithin width := by
    intro owners
    induction owners with
    | nil => exact fun _ h => h
    | cons owner rest ih =>
      exact fun working h => ih _ (working.ensureContainer_width lineage owner cause width h)
  exact build _ w ok

theorem Work.fillInScope_width (w : Work) (places : List Place) (slot : Slot) (cause width : Nat)
    (ok : w.ArraysWithin width) (position : SlotPositionsWithin width slot) :
    (w.fillInScope places slot cause).1.ArraysWithin width := by
  unfold Work.fillInScope
  split
  · rename_i _ array index
    dsimp only
    split
    · exact ok
    · apply Work.stageSource_width
      · exact ok
      · let owners := Work.lineageFor places array
        have source : (w.state.selectedMembers w.overlay array owners).length ≤ width := by
          suffices (w.state.selectedMembers w.overlay array owners).length ≤ w.sourceWidth from
            Nat.le_trans this ok.sourceWidth
          exact Work.incomingWidth_bounded_at w array owners
        dsimp only [owners] at source
        have fits := position.2
        simp only [Content.arrayWidth, List.length_append, List.length_range']
        omega
  · exact ok

theorem Work.ArraysWithin.selectedCell {w : Work} {width : Nat} (bounded : w.ArraysWithin width)
    (slot : Slot) (owners : List Lifetime) (cell : Cell)
    (found : w.state.selectedCell w.overlay slot owners = some cell) :
    cell.content.arrayWidth ≤ width := by
  have raw (stored : w.state.cell slot = some cell) := bounded.1 (slot, cell) (lookup_member stored)
  unfold State.selectedCell at found
  dsimp only at found
  split at found
  · exact raw found
  · generalize lookup : w.overlay.sources.find? _ = selected at found
    cases selected with
    | none =>
      simp only [Option.map_none, Option.orElse] at found
      split at found
      · exact raw found
      · contradiction
    | some source =>
      simp only [Option.map_some, Option.orElse, Option.some.injEq] at found
      subst cell
      exact bounded.2.1 source (List.mem_of_find?_eq_some lookup)

private theorem Work.captureVisibleWrite_width (before after : Work) (places : List Place) (target : Slot)
    (width : Nat) (within : after.ArraysWithin width) :
    (before.captureVisibleWrite after places target).ArraysWithin width := by
  refine ⟨within.1, within.2.1, ?_⟩
  intro entry listed cell found
  rcases List.mem_append.mp listed with added | old
  · obtain ⟨p, _, rfl⟩ := List.mem_map.mp added
    dsimp only at found
    cases h : after.state.selectedCell after.overlay p.slot p.lineage with
    | none => simp [h] at found
    | some source =>
      simp only [h, Option.map_some, Option.some.injEq] at found
      subst cell
      exact within.selectedCell p.slot p.lineage source h
  · exact within.2.2 entry old cell found

theorem Work.captureSolved_width (after : Work) (places : List Place)
    (width : Nat) (within : after.ArraysWithin width) :
    (after.captureSolved places).ArraysWithin width := by
  refine ⟨within.1, within.2.1, ?_⟩
  intro entry listed cell found
  rcases List.mem_append.mp listed with added | old
  · obtain ⟨p, _, rfl⟩ := List.mem_map.mp added
    dsimp only at found
    cases h : after.state.selectedCell after.overlay p.slot p.lineage with
    | none => simp [h] at found
    | some source =>
      simp only [h, Option.map_some, Option.some.injEq] at found
      subst cell
      exact within.selectedCell p.slot p.lineage source h
  · exact within.2.2 entry old cell found

theorem Work.writeScalar_width (w : Work) (places : List Place) (slot : Slot) (value : Reading)
    (cause width : Nat) (owner : WriteOwner) (ok : w.ArraysWithin width)
    (position : SlotPositionsWithin width slot) : (w.writeScalar places slot value cause owner).ArraysWithin width := by
  unfold Work.writeScalar
  dsimp only
  split
  · exact ok
  · split
    · split
      · exact ok
      · rename_i filled target found
        apply Work.captureVisibleWrite_width
        refine ⟨?_, ok.2⟩
        intro entry listed
        have within := w.state.fill_width filled slot target cause w.wave width ok.1 position found
        have after := filled.claim_width target (.scalar value) cause w.wave width within (Nat.zero_le _)
        exact after entry (List.mem_filter.mp listed).1
    · let working := { w with writes := w.writes ++ [WriteAttempt.forTarget places slot slot value owner] }
      let lineage := Work.writeLineage places slot
      let started := working.startContainers (lineage.filter (·.slot != slot)) cause
      let filled := started.fillInScope places slot cause
      have within := working.startContainers_width (lineage.filter (·.slot != slot)) cause width ok
      have after := started.fillInScope_width places slot cause width within position
      apply Work.captureVisibleWrite_width
      exact filled.1.stageSource_width _ _ _ _ _ after (Nat.zero_le _)

theorem Work.publish_width (w : Work) (places : List Place) (width : Nat)
    (within : w.ArraysWithin width) (baseline : w.baseline.ArraysWithin width) :
    (w.publish places).ArraysWithin width := by
  intro entry member
  unfold Work.publish State.endUnlisted at member
  have raw := (List.mem_filter.mp member).1
  obtain ⟨slot, _, selected⟩ := List.mem_filterMap.mp raw
  rcases entry with ⟨address, cell⟩
  have same (source : Cell) (eq : some (slot, source) = some (address, cell)) :
      source.content.arrayWidth ≤ width → cell.content.arrayWidth ≤ width := by
    cases eq
    exact id
  change (w.chosenCell places slot).map (slot, ·) = some (address, cell) at selected
  unfold Work.chosenCell at selected
  split at selected
  · rename_i place _
    cases found : w.state.selectedCell w.overlay slot place.lineage with
    | none => simp [found] at selected
    | some source =>
      apply same (adoptCell places slot source) (by simpa [found] using selected)
      exact within.selectedCell slot place.lineage source found
  · split at selected
    · contradiction
    · have fromCapture (stored : Option Cell) (captured : w.pauseCells.lookup slot = some stored)
          (found : stored.map (slot, ·) = some (address, cell)) :
          cell.content.arrayWidth ≤ width := by
        cases stored with
        | none => contradiction
        | some source =>
          apply same source found
          obtain ⟨before, after, eq, _⟩ := List.lookup_eq_some_iff.mp captured
          exact within.2.2 (slot, some source) (by rw [eq]; simp) source rfl
      split at selected
      · cases captured : w.pauseCells.lookup slot with
        | none => simp [captured] at selected
        | some stored => exact fromCapture stored captured (by simpa [captured] using selected)
      have original (found : (w.baseline.cell slot).map (slot, ·) = some (address, cell)) :
          cell.content.arrayWidth ≤ width := by
        cases stored : w.baseline.cell slot with
        | none => simp [stored] at found
        | some source =>
          apply same source (by simpa [stored] using found)
          exact baseline (slot, source) (lookup_member stored)
      unfold Work.pausedCell at selected
      split at selected
      · cases captured : w.pauseCells.lookup slot with
        | none => exact original (by simpa [captured] using selected)
        | some stored => exact fromCapture stored captured (by simpa [captured] using selected)
      · exact original selected

end AutomatonModel.Engine
