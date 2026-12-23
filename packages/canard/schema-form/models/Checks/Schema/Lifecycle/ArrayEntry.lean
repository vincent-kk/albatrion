import Wave.Schema.Lifecycle.Array.Laws

namespace Checks.Schema.Lifecycle.ArrayEntry

open Wave.Algebra Wave.Schema Wave.Schema.Lifecycle

variable {N : Type} (child : Nat → Entry N)
  (defaults : Wave.Algebra.Array (Value N))

-- A batch of values computed from the same input writes each key
-- independently. In particular, duplication and order cannot matter.
theorem read_supplied {K X : Type} [DecidableEq K] (base : Object K X)
    (sites : List K) (value : K → Option X) (k : K) :
    (sites.foldl (fun o j => o.write j (value j)) base).read k =
      if k ∈ sites then value k else base.read k := by
  induction sites generalizing base with
  | nil => simp
  | cons j rest ih =>
    rw [List.foldl_cons, ih, Object.read_write_at]
    by_cases same : k = j <;> simp [same]

#print axioms read_supplied

-- The branch has already been chosen. The extra positions becoming fields
-- have no separate input or frozen value. Reuse the single-position law.
theorem read_entries (moved : Wave.Algebra.Array (Value N))
    (sites : List (Fin moved.length)) (k : Fin moved.length) :
    let enter : Object (Fin moved.length) (Value N) → Fin moved.length →
        Object (Fin moved.length) (Value N) := fun fields j =>
      let cleared := (Wave.Algebra.Array.ofObject moved.length fields).write j none
      (cleared.write j (atIndex child defaults j.val (cleared.read j))).fields
    (sites.foldl enter moved.fields).read k =
      if k ∈ sites then atIndex child defaults k.val none else moved.read k := by
  intro enter
  have single (fields : Object (Fin moved.length) (Value N)) (j : Fin moved.length) :
      enter fields j = fields.write j (atIndex child defaults j.val none) := by
    change (fields.write j none).write j
      (atIndex child defaults j.val ((fields.write j none).read j)) = _
    rw [Object.read_write, Object.write_write]
  unfold Wave.Algebra.Array.read
  rw [show enter = _ from funext (fun f => funext (single f))]
  exact read_supplied moved.fields sites (fun j => atIndex child defaults j.val none) k

-- Assignment is independent of the stored value, even at a vacancy.
-- This describes a selected branch, not the ownership of an old binding.
theorem assigned (rules : List (Interpretation N)) (tail : Option (Interpretation N))
    (xs : Wave.Algebra.Array (Value N)) (j : Fin xs.length) :
    (ArrayItems.schemaAt rules tail xs j).isSome =
      (decide (j.val < rules.length) || tail.isSome) := by
  by_cases h : j.val < rules.length
  · rw [ArrayItems.schemaAt_prefix _ _ _ _ h]; simp [h]
  · rw [ArrayItems.schemaAt_tail _ _ _ _ (Nat.le_of_not_lt h)]; simp [h]

#print axioms assigned

-- For omitted items the selected prefixes alone determine where to
-- apply the supplied entry results. Their source may depend on the edit.
theorem read_at_switch (xs : Wave.Algebra.Array (Value N))
    (old new : List (Interpretation N)) (value : Fin xs.length → Option (Value N))
    (k : Fin xs.length) :
    let sites := (List.finRange xs.length).filter fun j =>
      (ArrayItems.schemaAt old none xs j).isNone && (ArrayItems.schemaAt new none xs j).isSome
    (sites.foldl (fun fields j => fields.write j (value j)) xs.fields).read k =
      if old.length ≤ k.val ∧ k.val < new.length then value k else xs.read k := by
  intro sites
  rw [read_supplied]
  have absent (x : Option (Interpretation N)) : x.isNone = !x.isSome := by cases x <;> rfl
  simp [sites, absent, assigned, Wave.Algebra.Array.read]

#print axioms read_at_switch

-- With items omitted, a collision occurs precisely in the newly covered
-- interval. Elsewhere the stored value follows the ordinary removal law.
theorem after_remove (a : Wave.Algebra.Array (Value N)) (i : Nat)
    (old new : List (Interpretation N)) (k : Fin (a.remove i).length) :
    let moved := a.remove i
    let sites := (List.finRange moved.length).filter fun j =>
      (ArrayItems.schemaAt old none moved j).isNone &&
      (ArrayItems.schemaAt new none moved j).isSome
    let enter : Object (Fin moved.length) (Value N) → Fin moved.length →
        Object (Fin moved.length) (Value N) := fun fields j =>
      let cleared := (Wave.Algebra.Array.ofObject moved.length fields).write j none
      (cleared.write j (atIndex child defaults j.val (cleared.read j))).fields
    let result := Wave.Algebra.Array.ofObject moved.length (sites.foldl enter moved.fields)
    result.length = moved.length ∧
    some (result.read k) =
      if old.length ≤ k.val ∧ k.val < new.length then some (atIndex child defaults k.val none)
      else a.items[if k.val < i then k.val else k.val + 1]? := by
  intro moved sites enter result
  refine ⟨rfl, ?_⟩
  let value := fun j : Fin moved.length => atIndex child defaults j.val none
  have atKey := (read_entries child defaults moved sites k).trans
    ((read_supplied moved.fields sites value k).symm.trans (read_at_switch moved old new value k))
  change some ((sites.foldl enter moved.fields).read k) = _
  rw [show (sites.foldl enter moved.fields).read k = _ from atKey]
  split
  · rfl
  · have shifted := Wave.Algebra.Array.getElem?_remove a i k.val
    rw [Wave.Algebra.Array.getElem?_items, dite_eq_left k.isLt] at shifted
    by_cases left : k.val < i
    · rw [ite_eq_left left] at shifted ⊢
      exact shifted
    · rw [ite_eq_right left] at shifted ⊢
      exact shifted

-- A single switch closes the tail without moving or editing any slot.
-- The previous assignment distinguishes active children from parent data.
-- No assumption is made about how a surviving prefix is read.
theorem closed_tail (a : Wave.Algebra.Array (Value N))
    (old new : List (Interpretation N)) (items : Option (Interpretation N))
    (j : Fin a.length) (outside : new.length ≤ j.val) :
    let prior := ArrayItems.schemaAt old items a
    let visible := Wave.Algebra.Array.ofObject a.length (Branch.bindings a.fields fun k v =>
      match prior k with
      | none => some v
      | some r => if (ArrayItems.schemaAt new none a k).isSome then some v else observe r false (some v))
    let closed := ArrayItems.readArray new (ArrayItems.Tail.forbidden (N := N)).rule?
      visible (fun _ r => r.apply)
    closed.length = a.length ∧
    closed.read j = (if (prior j).isSome then none else a.read j) ∧
    (closed.read j = a.read j ↔ prior j = none ∨ a.read j = none) := by
  intro prior visible closed
  have read : closed.read j = visible.read j :=
    ArrayItems.read_extra new visible (fun _ r => r.apply) j outside
  have atSlot : visible.read j = (if (prior j).isSome then none else a.read j) := by
    unfold visible Wave.Algebra.Array.read
    rw [Wave.Algebra.Array.fields_ofObject]
    erw [Branch.read_bindings]
    cases prior j with
    | none => simp; rfl
    | some r => cases a.fields.read j <;> simp [assigned, Nat.not_lt_of_le outside, observe]
  refine ⟨rfl, read.trans atSlot, ?_⟩
  rw [read, atSlot]
  cases prior j <;> simp [eq_comm]

-- Compare a previously active field with a parent extra at a fixed
-- position. No intervening edits, moves, or separate frozen originals.
-- A reappearing field uses the same entry rule and defaults on both paths.
theorem vacancy_iff (a : Wave.Algebra.Array (Value N)) (j : Fin a.length)
    (rule : Interpretation N) :
    let raw := a.read j
    let frozen := update rule true false none raw raw
    let hidden := observe rule false frozen
    let cleared := (a.write j none).read j
    let enter := atIndex child defaults j.val
    frozen = raw ∧
    (hidden = raw ↔ raw = none) ∧
    (frozen = cleared ↔ raw = none) ∧
    (hidden = raw → enter frozen = enter cleared) := by
  intro raw frozen hidden cleared enter
  have forget : cleared = none := Wave.Algebra.Array.read_write a j none
  have keep : frozen = raw := rfl
  have hide : hidden = none := frozen_hidden rule frozen
  rw [hide, keep, forget]
  exact ⟨rfl, eq_comm, Iff.rfl, fun h => congrArg enter h.symm⟩

-- One deletion followed by one structural evaluation. Before and after,
-- positions in the prefix are active and all others are frozen fields.
-- The rule and fallback belong to the selected destination. Neither the
-- branch selector nor the previous destination's default is needed here.
theorem reentry_interval (a : Wave.Algebra.Array (Value N)) (i n m : Nat)
    (j : Fin (a.remove i).length) (rule : Interpretation N) (fallback : Option (Value N)) :
    let source := if j.val < i then j.val else j.val + 1
    let was := decide (source < n)
    let now := decide (j.val < m)
    let raw := (a.remove i).read j
    let result := update rule was now fallback a.items[source]?.join raw
    a.items[source]? = some raw ∧
    (was = false ∧ now = true ↔ (if i < n then n - 1 else n) ≤ j.val ∧ j.val < m) ∧
    result = if (if i < n then n - 1 else n) ≤ j.val ∧ j.val < m ∧ Field.read rule raw = none
      then usable rule fallback <|> raw else raw := by
  intro source was now raw result
  have origin : a.items[source]? = some raw := by
    have moved := Wave.Algebra.Array.getElem?_remove a i j.val
    rw [Wave.Algebra.Array.getElem?_items, dite_eq_left j.isLt] at moved
    unfold source
    split <;> split at moved <;> first | exact moved.symm | omega
  have crossing : was = false ∧ now = true ↔ (if i < n then n - 1 else n) ≤ j.val ∧ j.val < m := by
    simp only [was, now, decide_eq_false_iff_not, decide_eq_true_eq, source]
    split <;> split <;> omega
  refine ⟨origin, crossing, ?_⟩
  unfold result
  simp only [origin, ← and_assoc, ← crossing]
  cases was <;> cases now <;> simp [update, start]

-- One deletion with a fixed prefix of active fields. Every surviving
-- item is a field, including those frozen outside the prefix. The rule
-- and fallback are those at the destination, not the deleted item's data.
theorem reentry_after_remove (a : Wave.Algebra.Array (Value N)) (i n : Nat)
    (j : Fin (a.remove i).length) (rule : Interpretation N) (fallback : Option (Value N)) :
    let source := if j.val < i then j.val else j.val + 1
    let was := decide (source < n)
    let now := decide (j.val < n)
    let raw := (a.remove i).read j
    let result := update rule was now fallback a.items[source]?.join raw
    a.items[source]? = some raw ∧
    (was = false ∧ now = true ↔ i < n ∧ j.val + 1 = n) ∧
    result = if i < n ∧ j.val + 1 = n ∧ Field.read rule raw = none
      then usable rule fallback <|> raw else raw := by
  have boundary : ((if i < n then n - 1 else n) ≤ j.val ∧ j.val < n) ↔
      i < n ∧ j.val + 1 = n := by split <;> omega
  simpa only [← and_assoc, boundary] using reentry_interval a i n n j rule fallback

-- Compare the two first reads under the same pre-selection schema.
-- A fixed active prefix has only one possible crossing. At that crossing
-- an observable difference also rules out a default on the moved field.
theorem first_read_after_remove (a : Wave.Algebra.Array (Value N)) (i n : Nat)
    (schemas : List (Interpretation N)) (tail : Option (Interpretation N))
    (j : Fin (a.remove i).length) (rule : Interpretation N)
    (assigned : ArrayItems.schemaAt schemas tail (a.remove i) j = some rule) :
    let moved := a.remove i
    let source := fun k : Nat => if k < i then k else k + 1
    let view := fun pos : Nat → Nat =>
      ArrayItems.readArray schemas tail moved fun k r v =>
        observe r (decide (pos k.val < n)) (some v)
    let slot := (view id).read j
    let item := (view source).read j
    let raw := moved.read j
    (slot ≠ item ↔ i < n ∧ j.val + 1 = n ∧ Field.read rule raw ≠ none) ∧
    (slot ≠ item → ∀ fallback, update rule (decide (source j.val < n))
      (decide (j.val < n)) fallback a.items[source j.val]?.join raw = raw) := by
  intro moved source view slot item raw
  have read (pos : Nat → Nat) :
      (view pos).read j = observe rule (decide (pos j.val < n)) raw := by
    unfold view
    rw [ArrayItems.read_assigned _ _ _ _ _ assigned]
    change raw.bind _ = _
    cases raw <;> simp [observe, Field.read]
  have diff : slot ≠ item ↔ i < n ∧ j.val + 1 = n ∧ Field.read rule raw ≠ none := by
    unfold slot item
    rw [read, read]
    have ordered : j.val ≤ source j.val := by unfold source; split <;> omega
    have crossing := (reentry_after_remove a i n j rule none).2.1
    change (decide (source j.val < n) = false ∧ decide (j.val < n) = true ↔ _) at crossing
    rw [← and_assoc, ← crossing]
    simp only [id_eq, observe]
    by_cases was : source j.val < n
    · simp [was, Nat.lt_of_le_of_lt ordered was]
    · by_cases now : j.val < n <;> simp [was, now]
  refine ⟨diff, fun h fallback => ?_⟩
  exact (reentry_after_remove a i n j rule fallback).2.2.trans
    (ite_eq_right fun test => (diff.mp h).2.2 test.2.2)

#print axioms first_read_after_remove
#print axioms reentry_interval
#print axioms reentry_after_remove
#print axioms vacancy_iff
#print axioms closed_tail
#print axioms read_entries
#print axioms after_remove

end Checks.Schema.Lifecycle.ArrayEntry
