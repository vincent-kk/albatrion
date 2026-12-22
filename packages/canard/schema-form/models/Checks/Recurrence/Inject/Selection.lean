import Checks.Recurrence.AfterWrite.Single

namespace Checks.Recurrence.Inject.Selection

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Checks.Schema.Activity

variable {N : Type} [DecidableEq N]

-- Each pair supplies the history of this very declaration. No constraint
-- on the number of entries, the set of targets or the initial writes.
theorem apply_in_order (g : Derived.Schema N) (s : Derived.State N)
    (xs : List (Inject.Handler N × Option (Option N))) (base : Fields N) :
    ((xs.filter fun x => g.active x.1.source).map fun x =>
      Inject.writes ⟨g, x.1⟩ ⟨s, x.2⟩).foldl Object.overlay base =
    xs.foldl (fun fields x =>
      if g.active x.1.source then fields.overlay (Inject.writes ⟨g, x.1⟩ ⟨s, x.2⟩)
      else fields) base := by
  induction xs generalizing base with
  | nil => rfl
  | cons x xs ih =>
    cases on : g.active x.1.source <;> simp [on, ih]

-- If the declarations persist, both snapshots already determine the
-- requests. The right side uses only the schema order and source readings.
theorem from_readings (old now : Derived.Schema N) (before : Fields N)
    (s : Derived.State N) (hs : List (Inject.Handler N)) (base : Fields N) :
    let xs := hs.map fun h =>
      (h, if old.active h.source then some (old.read before h.source) else none)
    ((xs.filter fun x => now.active x.1.source).map fun x =>
      Inject.writes ⟨now, x.1⟩ ⟨s, x.2⟩).foldl Object.overlay base =
    hs.foldl (fun fields h =>
      if now.active h.source = true ∧
          (old.active h.source = false ∨ old.read before h.source ≠ now.read s.fields h.source)
      then fields.overlay (h.eval (now.read s.fields h.source) (now.read s.fields))
      else fields) base := by
  dsimp only
  rw [apply_in_order, List.foldl_map]
  induction hs generalizing base with
  | nil => rfl
  | cons h hs ih =>
    simp only [List.foldl_cons, ih]
    cases now.active h.source <;> cases old.active h.source <;>
      simp [Inject.writes, Inject.fires, Inject.reading, Inject.rootValue]
    split <;> simp

-- Inactivity can change a record without causing a call.
theorem records_iff (g : Derived.Schema N) (s : Derived.State N)
    (xs : List (Inject.Handler N × Option (Option N))) :
    xs.map Prod.snd = xs.map (fun x =>
      if g.active x.1.source then some (g.read s.fields x.1.source) else none) ↔
    (∀ x ∈ xs, g.active x.1.source = true →
      Inject.fires ⟨g, x.1⟩ ⟨s, x.2⟩ = false) ∧
    (∀ x ∈ xs, g.active x.1.source = false → x.2 = none) := by
  rw [List.map_eq_map_iff]
  have silent (h : Inject.Handler N) (p : Option (Option N)) :
      Inject.fires ⟨g, h⟩ ⟨s, p⟩ = false ↔ p = some (g.read s.fields h.source) := by
    unfold Inject.fires
    rw [decide_eq_false_iff_not]
    exact ⟨fun hne => Decidable.byContradiction hne, fun heq hne => hne heq⟩
  simp only [silent]
  constructor
  · intro same
    exact ⟨fun x mem on => by simpa [on] using same x mem,
      fun x mem off => by simpa [off] using same x mem⟩
  · rintro ⟨quiet, ended⟩ x mem
    cases on : g.active x.1.source
    · simpa [on] using ended x mem on
    · simpa [on] using quiet x mem on

-- The trigger cannot distinguish two callbacks when both are given the
-- same source and history. Neither callback is evaluated by this test.
theorem same_source (g : Derived.Schema N) (s : Inject.State N)
    (a b : Inject.Handler N) (same : a.source = b.source) :
    Inject.fires ⟨g, a⟩ s = Inject.fires ⟨g, b⟩ s := by
  have eq : Inject.reading ⟨g, a⟩ s = Inject.reading ⟨g, b⟩ s :=
    congrArg (g.read s.core.fields) same
  unfold Inject.fires
  rw [eq]

-- Compare a new declaration to one that inherited the old observation.
-- A different call need not change the object: the function may omit all
-- writes, repeat an existing value, or request a deletion of an absent key.
theorem new_or_continuing (g : Inject.Schema N) (s : Inject.State N) :
    let fresh := {s with previous := none}
    let batch := g.handler.eval (Inject.reading g s) (Inject.rootValue g s)
    let base := (Derived.step g.derived s.core).fields
    Inject.fires g fresh = true ∧
    (Inject.fires g fresh ≠ Inject.fires g s ↔ s.previous = some (Inject.reading g s)) ∧
    (Inject.step g fresh ≠ Inject.step g s ↔
      s.previous = some (Inject.reading g s) ∧ base.overlay batch ≠ base) := by
  intro fresh batch base
  obtain ⟨fire, writes⟩ := Inject.first_observation g fresh rfl
  refine ⟨fire, ?_, ?_⟩
  · rw [fire, Inject.fires]
    by_cases h : s.previous = some (Inject.reading g s) <;> simp [h]
  · have request : Inject.writes g fresh = batch := writes
    have same : Inject.reading g fresh = Inject.reading g s := rfl
    unfold Inject.step
    rw [request, same]
    by_cases h : s.previous = some (Inject.reading g s)
    · rw [Inject.skip_unchanged g s h]
      simp [fresh, h, base]
    · rw [Inject.fire_changed g s h]
      simp [fresh, h, batch]

-- At an active declaration the old observation belongs to the same field.
-- Hand it to the handler only if it was made by the current declaration.
-- The current root is still supplied by Inject.writes.
theorem selected_call {I : Type} [DecidableEq I] (g : Inject.Schema N)
    (core : Derived.State N) (prior : Option (I × Option N)) (current : I) :
    let carried := prior.bind fun p => if p.1 = current then some p.2 else none
    let s : Inject.State N := ⟨core, carried⟩
    let value := g.derived.read core.fields g.handler.source
    Inject.fires g s = decide (prior ≠ some (current, value)) ∧
    Inject.writes g s =
      if prior = some (current, value) then Object.empty
      else g.handler.eval value (g.derived.read core.fields) := by
  intro carried s value
  have eq : carried = some value ↔ prior = some (current, value) := by
    cases prior with
    | none => simp [carried]
    | some p =>
      obtain ⟨i, v⟩ := p
      by_cases same : i = current <;> simp [carried, same]
  have fire : Inject.fires g s = decide (prior ≠ some (current, value)) := by
    change decide (carried ≠ some value) = _
    simp only [ne_eq, eq]
  unfold Inject.writes
  rw [fire]
  by_cases same : prior = some (current, value) <;> simp [same] <;> rfl

#print axioms selected_call
#print axioms same_source
#print axioms new_or_continuing

open Checks.Recurrence.AfterWrite

variable {r : Interpretation N} {gs : Gates N} {fs : Object String (Formula N)}
  {h : Inject.Handler N} (s : State ⟨r, gs, fs, [h]⟩)

-- Compare the direct step against the former filtered schema for every
-- incoming state, including its complete observation and gate histories.
theorem single_step :
    let c := current _ s
    Single.step s = finish _ s.flags (Inject.Ordered.step
      {c with handlers := if c.derived.active h.source then [h] else []} s.data) := by
  cases on : active gs s.flags h.source <;>
    simp [Single.step, current, Inject.Ordered.step, Inject.Ordered.batches,
      Inject.Ordered.observations, Inject.Ordered.collect, on]

-- The stored observation comes from the start of the preceding wave.
-- An intervening external write may change both the fields and the flags.
theorem next_call_iff (t : State ⟨r, gs, fs, [h]⟩)
    (prior : t.data.previous = (Single.step s).data.previous) :
    let old := (current _ s).derived
    let now := (current _ t).derived
    (now.active h.source = true ∧
      Inject.fires ⟨now, h⟩ ⟨t.data.core, t.data.previous.head?⟩ = true) ↔
    now.active h.source = true ∧
      (old.active h.source = false ∨
        old.read s.data.core.fields h.source ≠ now.read t.data.core.fields h.source) := by
  cases on : active gs s.flags h.source <;>
    simp [prior, Single.step, current, on, finish, Inject.fires, Inject.reading, Inject.rootValue]

#print axioms apply_in_order
#print axioms from_readings
#print axioms next_call_iff
#print axioms records_iff
#print axioms single_step

end Checks.Recurrence.Inject.Selection
