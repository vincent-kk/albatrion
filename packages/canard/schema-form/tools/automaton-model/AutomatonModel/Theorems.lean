import AutomatonModel.Engine

/-! What holds for every form and state of the engine, not only for the histories that were played. -/

namespace AutomatonModel.Engine
open Shape (Slot)

theorem lookup_step {α} (slot name : Slot) (x : α) (l : List (Slot × α)) :
    ((name, x) :: l).lookup slot = if slot == name then some x else l.lookup slot := by
  rw [List.lookup_cons]
  cases slot == name <;> rfl

theorem lookup_filter {α} (p : Slot → Bool) (l : List (Slot × α)) (slot : Slot) :
    (l.filter fun e => p e.1).lookup slot = if p slot then l.lookup slot else none := by
  induction l with
  | nil => cases p slot <;> rfl
  | cons head tail ih =>
    obtain ⟨name, x⟩ := head
    rw [List.filter_cons, lookup_step]
    cases hp : p name with
    | true =>
      rw [ite_eq_left rfl, lookup_step, ih]
      cases hs : slot == name with
      | true =>
        have : slot = name := by simpa using hs
        subst this
        rw [hp]; rfl
      | false => rfl
    | false =>
      rw [ite_eq_right (by simp), ih]
      cases hs : slot == name with
      | true =>
        have : slot = name := by simpa using hs
        subst this
        rw [hp]; rfl
      | false => rfl

theorem lookup_map_other (l : List (Slot × Cell)) (slot other : Slot) (c : Cell) (h : other ≠ slot) :
    (l.map fun e => if e.1 == slot then (slot, c) else e).lookup other = l.lookup other := by
  induction l with
  | nil => rfl
  | cons head tail ih =>
    obtain ⟨name, x⟩ := head
    have ne : (other == slot) = false := by simpa using h
    rw [List.map_cons, lookup_step other name]
    by_cases hs : name = slot
    · subst hs
      simp only [BEq.rfl, ite_true]
      rw [lookup_step, ih, ne]
      rfl
    · have : (name == slot) = false := by simpa using hs
      simp only [this, Bool.false_eq_true, ite_false]
      rw [lookup_step, ih]

/-- A claim touches its own place only. -/
theorem claim_other (s : State) (slot other : Slot) (content : Content) (cause wave : Nat)
    (h : other ≠ slot) :
    (s.claim slot content cause wave).cell other = s.cell other := by
  have ne : (other == slot) = false := by simpa using h
  unfold State.claim
  split
  · simp only [State.cell, List.lookup_append]
    rw [lookup_step, ne]
    cases List.lookup other s.cells <;> rfl
  · dsimp only
    split
    · exact lookup_map_other _ _ _ _ h
    · rfl

theorem cell_drop (s : State) (target slot : Slot) :
    (s.drop target).cell slot = if slot.isWithin target then none else s.cell slot := by
  have := lookup_filter (fun name => !name.isWithin target) s.cells slot
  simp only [State.cell, State.drop, this]
  cases slot.isWithin target <;> simp

theorem lookup_map_value (f : Slot → Cell → Cell) (l : List (Slot × Cell)) (slot : Slot) :
    (l.map fun e => (e.1, f e.1 e.2)).lookup slot = (l.lookup slot).map (f slot) := by
  induction l with
  | nil => rfl
  | cons head tail ih =>
    obtain ⟨name, x⟩ := head
    rw [List.map_cons, lookup_step, lookup_step, ih]
    cases hs : slot == name with
    | true =>
      have : slot = name := by simpa using hs
      subst this; rfl
    | false => rfl

/-- What a place holds, without who held it last. -/
def State.held (s : State) (slot : Slot) : Option Content := (s.cell slot).map (·.content)

/-- Moving an item under another declaration changes no stored value. -/
theorem release_held (before after : State) (F : Form) (array slot : Slot) :
    (before.release after F array).held slot = after.held slot := by
  let isMoved := fun (name : Slot) => ((after.members array).filter fun k =>
    (before.members array).contains k &&
      before.patternOf F (.item array k) != after.patternOf F (.item array k)).any
        fun k => name.isWithin (.item array k)
  have same : (before.release after F array).cells =
      after.cells.map fun e => (e.1, if isMoved e.1 then { e.2 with kind := none } else e.2) := by
    unfold State.release
    dsimp only
    congr 1
    funext e
    show (if isMoved e.1 = true then _ else _) = _
    cases isMoved e.1 <;> rfl
  unfold State.held State.cell
  rw [same, lookup_map_value (fun name c => if isMoved name then { c with kind := none } else c)]
  cases after.cells.lookup slot with
  | none => rfl
  | some c => simp only [Option.map_some]; split <;> rfl

/-- Removing an item leaves nothing of it, hidden and nested values included, and changes no other value. -/
theorem remove_exact (F : Form) (s : State) (array slot : Slot) (index number : Nat)
    (isOpen : s.isOpen = true) (isArray : s.isArrayPlace array = true)
    (isThere : (s.members array)[index]? = some number) (notArray : slot ≠ array) :
    (s.place F (.remove array index)).held slot =
      if slot.isWithin (.item array number) then none else s.held slot := by
  have allowed := s.remove_allowed array index number isOpen isArray isThere
  simp only [State.place, State.placeInput, allowed, State.isEqualContext, Bool.false_or,
    Bool.false_eq_true, ite_false, State.placeRemove, isThere]
  let installed := s.release (s.removeStorage array number) F array
  let terminal := installed.recordArrayPayload s array
  have same := congrArg (fun state : State => state.held slot)
    (terminal.refreshContainerPayloads_frame array (installed.arrayPayload array s))
  have unchanged := congrArg (fun state : State => state.held slot)
    (installed.recordArrayPayload_frame s array)
  change (terminal.refreshContainerPayloads array (installed.arrayPayload array s)).held slot = terminal.held slot at same
  change terminal.held slot = installed.held slot at unchanged
  change (terminal.refreshContainerPayloads array (installed.arrayPayload array s)).held slot = _
  rw [same, unchanged]
  unfold installed
  rw [release_held]
  unfold State.held State.removeStorage
  rw [cell_drop]
  split
  · rfl
  · unfold State.cell
    dsimp only
    rw [lookup_map_value (s.removeCell array number)]
    have other : (slot == array) = false := by simpa using notArray
    simp [State.removeCell, other, Function.comp_def]

/-- A calculation that fails retains the entire preceding state and publishes no claim. -/
theorem failure_keeps_state (F : Form) (s : State) (i : Input) (h : (step F s i).outcome = .failed) :
    (step F s i).state = s ∧ (step F s i).log = [] := by
  by_cases refused : s.refuses i = true
  · simp [step, refused] at h
  · cases done : settle F (s.inputWork F i) <;>
      simp [step, refused, done] at h ⊢

/-- A form with no settled load refuses every other input before placing it. -/
theorem closed_refuses (F : Form) (s : State) (i : Input) (closed : s.isOpen = false)
    (other : i.isLoad = false) :
    (step F s i).outcome = .refused ∧ (step F s i).state = s ∧ (step F s i).log = [] := by
  simp [step, s.refuses_closed i closed other]

end AutomatonModel.Engine

/-! The proofs rest on Lean's standard axioms only. -/

/-- info: 'AutomatonModel.Engine.claim_other' depends on axioms: [propext, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.claim_other
/-- info: 'AutomatonModel.Engine.remove_exact' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.remove_exact
/-- info: 'AutomatonModel.Engine.failure_keeps_state' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.failure_keeps_state

/-- info: 'AutomatonModel.Engine.closed_refuses' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.closed_refuses
