import AutomatonModel.Engine.ScopedProofs

namespace AutomatonModel.Engine
open Shape (Slot distinctInOrder)

theorem mem_distinctInOrder {α : Type} [DecidableEq α] (x : α) (keys : List α) :
    x ∈ distinctInOrder keys ↔ x ∈ keys := by
  induction keys with
  | nil => rfl
  | cons key rest ih =>
    simp only [distinctInOrder, List.mem_cons, List.mem_filter, bne_iff_ne, ih]
    by_cases same : x = key <;> simp [same]

theorem nodup_distinctInOrder {α : Type} [DecidableEq α] (keys : List α) :
    (distinctInOrder keys).Nodup := by
  induction keys with
  | nil => simp [distinctInOrder]
  | cons key rest ih =>
    refine List.nodup_cons.mpr ⟨?_, ih.filter _⟩
    simp

theorem distinctInOrder_eq_self {α : Type} [DecidableEq α] (keys : List α)
    (nd : keys.Nodup) : distinctInOrder keys = keys := by
  induction keys with
  | nil => rfl
  | cons key rest ih =>
    have parts := List.nodup_cons.mp nd
    simp only [distinctInOrder, ih parts.2, List.cons.injEq, true_and]
    apply List.filter_eq_self.mpr
    intro x hx
    simp [show x ≠ key from fun eq => parts.1 (eq ▸ hx)]

private theorem map_keys {α : Type} (keys : List Slot) (select : Slot → Option α) :
    ((keys.filterMap fun k => (select k).map (k, ·)).map Prod.fst) =
       keys.filter (fun k => (select k).isSome) := by
  induction keys with
  | nil => rfl
  | cons key rest ih =>
    cases found : select key <;> simp [found, ih]

private theorem lookup_key {α : Type} (keys : List Slot) (select : Slot → Option α) (slot : Slot) :
    (keys.filterMap fun k => (select k).map (k, ·)).lookup slot =
      if slot ∈ keys then select slot else none := by
  induction keys with
  | nil => simp
  | cons key rest ih =>
    by_cases eq : slot = key
    · subst slot
      cases selected : select key <;> simp [selected, ih]
    · cases selected : select key <;> simp [selected, ih, eq, lookup_step]

theorem Work.mem_publicationKeys (w : Work) (slot : Slot) :
    slot ∈ w.publicationKeys ↔
      slot ∈ w.state.cells.map Prod.fst ++ w.baseline.cells.map Prod.fst ++ w.overlay.sources.map (·.slot) ++ w.pauseCells.map Prod.fst := by
  unfold Work.publicationKeys
  simp only [List.mem_append, mem_distinctInOrder, List.mem_filter]
  by_cases present : slot ∈ w.state.cells.map Prod.fst
  · simp [present]
  · simp [present]

theorem Work.publicationKeys_unique (w : Work) : w.publicationKeys.Nodup := by
  unfold Work.publicationKeys
  apply List.nodup_append.mpr
  refine ⟨nodup_distinctInOrder _, nodup_distinctInOrder _, ?_⟩
  intro a ha b hb eq
  subst b
  have origin := (mem_distinctInOrder _ _).mp ha
  have excluded := (List.mem_filter.mp ((mem_distinctInOrder _ _).mp hb)).2
  have included := List.contains_iff_mem.mpr origin
  rw [included] at excluded
  contradiction

private theorem Work.selected_mem_keys (w : Work) (slot : Slot) (lineage : List Lifetime)
    (cell : Cell) (h : w.state.selectedCell w.overlay slot lineage = some cell) :
    slot ∈ w.publicationKeys := by
  have raw : w.state.cell slot = some cell → slot ∈ w.publicationKeys := by
    intro found
    rw [w.mem_publicationKeys]
    apply List.mem_append_left
    apply List.mem_append_left
    apply List.mem_append_left
    exact List.mem_map.mpr ⟨(slot, cell), lookup_member found, rfl⟩
  unfold State.selectedCell at h
  dsimp only at h
  split at h
  · exact raw h
  · generalize source : w.overlay.sources.find? _ = result at h
    cases result with
    | some sourceCell =>
      have hasSlot : sourceCell.slot = slot := by
        have matched := List.find?_some source
        exact beq_iff_eq.mp (Bool.and_eq_true_iff.mp matched).1
      rw [w.mem_publicationKeys]
      apply List.mem_append_left
      apply List.mem_append_right
      exact List.mem_map.mpr ⟨sourceCell, List.mem_of_find?_eq_some source, hasSlot⟩
    | none =>
      simp only [Option.map_none, Option.orElse] at h
      split at h
      · exact raw h
      · simp at h

private theorem captured_member {cells : List (Slot × Option Cell)} {slot : Slot} {c : Option Cell}
    (h : cells.lookup slot = some c) : (slot, c) ∈ cells := by
  obtain ⟨before, after, eq, _⟩ := List.lookup_eq_some_iff.mp h
  rw [eq]
  simp

private theorem Work.chosen_mem_keys (w : Work) (places : List Place) (slot : Slot) (cell : Cell)
    (h : w.chosenCell places slot = some cell) : slot ∈ w.publicationKeys := by
  unfold Work.chosenCell at h
  split at h
  · rename_i p _
    cases found : w.state.selectedCell w.overlay slot p.lineage with
    | none => simp [found] at h
    | some source => exact w.selected_mem_keys slot p.lineage source found
  · split at h
    · simp at h
    · have fromCapture (stored : Option Cell) (found : w.pauseCells.lookup slot = some stored) :
          slot ∈ w.publicationKeys := by
        rw [w.mem_publicationKeys]
        exact List.mem_append_right _ (List.mem_map.mpr ⟨(slot, stored), captured_member found, rfl⟩)
      split at h
      · cases captured : w.pauseCells.lookup slot with
        | none => simp [captured] at h
        | some stored => exact fromCapture stored captured
      unfold Work.pausedCell at h
      have original (found : w.baseline.cell slot = some cell) : slot ∈ w.publicationKeys := by
        rw [w.mem_publicationKeys]
        exact List.mem_append_left _ (List.mem_append_left _ (List.mem_append_right _
          (List.mem_map.mpr ⟨(slot, cell), lookup_member found, rfl⟩)))
      split at h
      · cases captured : w.pauseCells.lookup slot with
        | none => exact original (by simpa [captured] using h)
        | some stored => exact fromCapture stored captured
      · exact original h

theorem Work.cell_publicationStore (w : Work) (places : List Place) (slot : Slot) :
    (w.publicationStore places).cell slot = w.chosenCell places slot := by
  change (w.publicationKeys.filterMap _).lookup slot = _
  rw [lookup_key]
  split
  · rfl
  · rename_i absent
    cases h : w.chosenCell places slot with
    | none => rfl
    | some cell => exact (absent (w.chosen_mem_keys places slot cell h)).elim

theorem Work.publish_valid (w : Work) (places : List Place) (valid : w.state.Valid)
    (baseline : w.baseline.Bounded) (buffer : w.SourcesBounded) : (w.publish places).Valid := by
  apply State.endUnlisted_valid
  constructor
  · change ((w.publicationKeys.filterMap fun k => (w.chosenCell places k).map (k, ·)).map _).Nodup
    rw [map_keys]
    exact w.publicationKeys_unique.filter _
  · intro entry member
    obtain ⟨slot, cell⟩ := entry
    change (slot, cell) ∈ w.publicationKeys.filterMap _ at member
    obtain ⟨key, _, found⟩ := List.mem_filterMap.mp member
    have bound : ∀ old, w.chosenCell places key = some old →
        old.cause ≤ max w.state.clock w.baseline.clock ∧
        old.content.Valid (max w.state.nextItem w.baseline.nextItem) := by
      intro old seen
      unfold Work.chosenCell at seen
      split at seen
      · rename_i p _
        cases h : w.state.selectedCell w.overlay key p.lineage with
        | none => simp [h] at seen
        | some source =>
          simp only [h, Option.map_some, Option.some.injEq] at seen
          subst old
          have bounds := w.selectedCell_bounds valid buffer key p.lineage source h
          exact ⟨Nat.le_trans bounds.1 (Nat.le_max_left _ _), bounds.2.raise (Nat.le_max_left _ _)⟩
      · split at seen
        · simp at seen
        · have fromCapture (stored : Option Cell) (captured : w.pauseCells.lookup key = some stored)
              (found : stored = some old) :
              old.cause ≤ max w.state.clock w.baseline.clock ∧
              old.content.Valid (max w.state.nextItem w.baseline.nextItem) := by
            have bounds := buffer.2 (key, stored) (captured_member captured) old found
            exact ⟨Nat.le_trans bounds.1 (Nat.le_max_left _ _), bounds.2.raise (Nat.le_max_left _ _)⟩
          split at seen
          · cases captured : w.pauseCells.lookup key with
            | none => simp [captured] at seen
            | some stored => exact fromCapture stored captured (by simpa [captured] using seen)
          have original (found : w.baseline.cell key = some old) :
              old.cause ≤ max w.state.clock w.baseline.clock ∧
              old.content.Valid (max w.state.nextItem w.baseline.nextItem) := by
            have bounds := baseline.cells _ (lookup_member found)
            exact ⟨Nat.le_trans bounds.1 (Nat.le_max_right _ _), bounds.2.raise (Nat.le_max_right _ _)⟩
          unfold Work.pausedCell at seen
          split at seen
          · cases captured : w.pauseCells.lookup key with
            | none => exact original (by simpa [captured] using seen)
            | some stored =>
              exact fromCapture stored captured (by simpa [captured] using seen)
          · exact original seen
    cases h : w.chosenCell places key with
    | none => simp [h] at found
    | some old =>
      simp only [h, Option.map_some, Option.some.injEq, Prod.mk.injEq] at found
      obtain ⟨rfl, rfl⟩ := found
      exact bound _ h

end AutomatonModel.Engine
