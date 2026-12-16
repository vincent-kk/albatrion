import AutomatonModel.Engine.Validity

namespace AutomatonModel.Engine
open Shape (Slot)

/-- Key-preserving edits commute with lookup if the edit's presence depends only on the key. -/
theorem lookup_retain (cells : List (Slot × Cell)) (slot : Slot)
    (keep : Slot → Bool) (update : Slot → Cell → Cell) :
    (cells.filterMap fun e => if keep e.1 then some (e.1, update e.1 e.2) else none).lookup slot =
      if keep slot then (cells.lookup slot).map (update slot) else none := by
  induction cells with
  | nil => cases keep slot <;> rfl
  | cons entry rest ih =>
    obtain ⟨key, c⟩ := entry
    rw [List.filterMap_cons, List.lookup_cons]
    dsimp only
    by_cases eq : key = slot
    · subst key
      cases hk : keep slot
      · simpa only [hk, Bool.false_eq_true, ite_false] using ih
      · simp only [ite_true, List.lookup_cons, BEq.rfl, Option.map_some]
    · have ne : (slot == key) = false := by
        cases h : slot == key
        · rfl
        · exact (eq ((beq_iff_eq.mp h).symm)).elim
      rw [ne]
      cases keep key
      · exact ih
      · simpa only [ite_true, List.lookup_cons, ne] using ih

/-- A key-preserving edit can only shorten the list of keys. -/
theorem keys_retain (cells : List (Slot × Cell)) (keep : Slot → Bool) (update : Slot → Cell → Cell) :
    ((cells.filterMap fun e => if keep e.1 then some (e.1, update e.1 e.2) else none).map Prod.fst).Sublist
      (cells.map Prod.fst) := by
  induction cells with
  | nil => simp
  | cons entry rest ih =>
    obtain ⟨key, c⟩ := entry
    simp only [List.filterMap_cons, List.map_cons]
    cases h : keep key
    · simpa only [h, Bool.false_eq_true, ite_false] using ih.cons key
    · simpa only [h, ite_true, List.map_cons, Prod.fst] using ih.cons_cons key

theorem State.members_eq_of_content {s t : State} {slot : Slot}
    (h : (s.cell slot).map Cell.content = (t.cell slot).map Cell.content) :
    s.members slot = t.members slot := by
  unfold State.members
  rw [h]

theorem State.cell_le_clock {s : State} (valid : s.Valid) {slot : Slot} {c : Cell}
    (h : s.cell slot = some c) : c.cause ≤ s.clock := by
  have entry : (slot, c) ∈ s.cells := by
    obtain ⟨pre, post, cells, _⟩ := List.lookup_eq_some_iff.mp h
    rw [cells]; simp
  have bound := List.all_eq_true.mp valid.2 (slot, c) entry
  exact ((Bool.and_eq_true_iff.mp bound).1 |> of_decide_eq_true).1

end AutomatonModel.Engine
