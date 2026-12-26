import Checks.Recurrence.AfterWrite.Continuation

namespace Checks.Recurrence.AfterWrite.Transition

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

variable {N : Type} {g : Schema N}

/-- Only a gated field can enter or leave during a wave. Each key sees
    the same two snapshots, including when several gates switch at once. -/
private def across (g : Schema N) (base : Fields N) (f : String → Option (Value N)) :=
  base.overlay ⟨g.gates.toDomain, fun k _ => f k⟩

private theorem read_across (base : Fields N) (f : String → Option (Value N)) (k : String)
    (outside : g.gates.has k = false → f k = base.read k) :
    (across g base f).read k = f k := by
  rw [across, Object.read_overlay]
  cases h : g.gates.has k <;> simp [Object.read, h]
  exact (outside h).symm

variable (defaults : Fields N) (s t : State g)

-- Only the chosen original at this key is needed. The previous
-- construction built a singleton supply, selected an object and
-- overlaid a whole state for each such lookup.
def grant (k : String) : Option (Value N) :=
  if !active g.gates s.flags k && active g.gates t.flags k then
    let raw := Lifecycle.start g.rule true (defaults.read k) (s.data.core.fields.read k)
    if (numericReading g.rule raw).isSome then raw else none
  else none

theorem grant_eq (k : String) :
    grant defaults s t k = (Protection.selected k (defaults.read k) s t).read k := by
  rw [grant, Protection.selected, First.read_select]
  cases a : active g.gates s.flags k <;> cases b : active g.gates t.flags k <;>
    simp [current, Derived.Schema.read, Object.read_write, b, numericReading]

/-- Entry already used the fallback against the pre-calculation original.
    The lifecycle now enforces freezing without offering it a second time. -/
def complete : State g :=
  let fields := across g t.data.core.fields fun k =>
    Lifecycle.update g.rule (active g.gates s.flags k) (active g.gates t.flags k)
      none (s.data.core.fields.read k) (grant defaults s t k <|> t.data.core.fields.read k)
  {t with data.core.fields := fields}

/-- The selected originals are local to the current settlement. -/
def carry (chosen : Fields N) : Fields N :=
  across g chosen fun k =>
    if active g.gates s.flags k && active g.gates t.flags k then chosen.read k
    else grant defaults s t k

theorem selected_before (k : String) (on : active g.gates s.flags k = true) :
    (Protection.selected k (defaults.read k) s t).read k = none := by
  simp [Protection.selected, First.read_select, on]

theorem read_complete (k : String) :
    (complete defaults s t).data.core.fields.read k =
      Lifecycle.update g.rule (active g.gates s.flags k) (active g.gates t.flags k)
        none (s.data.core.fields.read k)
          ((Protection.selected k (defaults.read k) s t).read k <|> t.data.core.fields.read k) := by
  simp only [complete, grant_eq]
  apply read_across
  intro h
  have on : active g.gates s.flags k = true := by simp [active, h]
  rw [on, Lifecycle.update_active, selected_before _ _ _ k on]
  rfl

theorem read_carry (chosen : Fields N) (k : String) :
    (carry defaults s t chosen).read k =
      if active g.gates t.flags k then
        if active g.gates s.flags k then chosen.read k
        else (Protection.selected k (defaults.read k) s t).read k
      else none := by
  simp only [carry, grant_eq]
  rw [read_across (g := g)]
  · cases h : active g.gates t.flags k with
    | false => simp [Protection.selected, First.read_select, h]
    | true => simp
  · intro h
    simp [active, h]

theorem continuing (k : String) (on : active g.gates s.flags k = true) :
    (complete defaults s t).data.core.fields.read k = t.data.core.fields.read k := by
  rw [read_complete, on, Lifecycle.update_active, selected_before _ _ _ k on]
  rfl

theorem frozen (k : String) (off : active g.gates s.flags k = false)
    (still : active g.gates t.flags k = false) :
    (complete defaults s t).data.core.fields.read k = s.data.core.fields.read k := by
  rw [read_complete, off, still, Lifecycle.update_frozen]

theorem entering (k : String) (off : active g.gates s.flags k = false)
    (on : active g.gates t.flags k = true) :
    (complete defaults s t).data.core.fields.read k =
      (Protection.onEntry k (defaults.read k) s t).data.core.fields.read k := by
  rw [read_complete, off, on, Lifecycle.update_appearing, Lifecycle.start_no_default]
  exact (First.read_view _ _ _).symm

theorem sameEvaluation :
    evaluate g.rule g.gates (complete defaults s t).data.core.fields s.flags =
      evaluate g.rule g.gates t.data.core.fields s.flags := by
  have reads (k : String) :
      Checks.Schema.Activity.read g.rule g.gates (complete defaults s t).data.core.fields s.flags k =
      Checks.Schema.Activity.read g.rule g.gates t.data.core.fields s.flags k := by
    unfold Checks.Schema.Activity.read
    cases h : active g.gates s.flags k with
    | false => rfl
    | true => rw [continuing _ _ _ k h]
  funext k h
  simp only [evaluate, reads]

variable (chosen : Fields N)

theorem live (k : String) (off : active g.gates t.flags k = false) :
    (carry defaults s t chosen).read k = none := by
  rw [read_carry, off]
  rfl

-- When the flags are unchanged, only a proposal to a still hidden field
-- can distinguish the completion from the proposal.
theorem unchanged (same : t.flags = s.flags)
    (untouched : ∀ k, active g.gates s.flags k = false →
      t.data.core.fields.read k = s.data.core.fields.read k) :
    complete defaults s t = t := by
  suffices fields : (complete defaults s t).data.core.fields = t.data.core.fields from
    congrArg (fun f => {t with data.core.fields := f}) fields
  apply Object.ext
  intro k
  cases h : active g.gates s.flags k with
  | true => exact continuing _ _ _ _ h
  | false => exact (frozen _ _ _ _ h (same.symm ▸ h)).trans (untouched k h).symm

theorem carry_same (same : t.flags = s.flags)
    (support : ∀ k, active g.gates s.flags k = false → chosen.read k = none) :
    carry defaults s t chosen = chosen := by
  apply Object.ext
  intro k
  rw [read_carry, same]
  cases h : active g.gates s.flags k <;> simp [support, h]

-- A protected map embedded in the state can be recovered from membership alone.
theorem recover (ready : First.view chosen s.data = s.data) :
    chosen = Branch.bindings s.data.core.fields
      (fun k v => if chosen.has k then some v else none) := by
  apply Object.ext
  intro k
  have raw := congrArg (fun d => d.core.fields.read k) ready
  rw [First.read_view] at raw
  rw [Branch.read_bindings, ← Object.isSome_read]
  cases eq : chosen.read k with
  | none => cases s.data.core.fields.read k <;> rfl
  | some v =>
    rw [eq] at raw
    rw [← raw]
    rfl

-- Protection depends only on the proposed state, regardless of which
-- declarations requested writes.
theorem complete_aligned (p : Fields N) (ready : First.view p t.data = t.data) :
    First.view (carry defaults s t p) (complete defaults s t).data =
      (complete defaults s t).data := by
  let data := (complete defaults s t).data
  change First.view (carry defaults s t p) data = data
  suffices fields : (First.view (carry defaults s t p) data).core.fields = data.core.fields from
    congrArg (fun f => {data with core.fields := f}) fields
  apply Object.ext
  intro k
  rw [First.read_view, read_carry]
  cases now : active g.gates t.flags k with
  | false => rfl
  | true =>
    cases prev : active g.gates s.flags k with
    | true =>
      have raw := congrArg (fun d => d.core.fields.read k) ready
      rw [First.read_view] at raw
      simp only [data, continuing defaults s t k prev, ↓reduceIte]
      exact raw
    | false =>
      simp only [data, entering defaults s t k prev now, Protection.onEntry,
        First.read_view, Bool.false_eq_true, ↓reduceIte]
      cases (Protection.selected k (defaults.read k) s t).read k <;> rfl

variable [DecidableEq N]

/-- One calculation, one evaluation, then simultaneous lifecycle updates.
    The second component is the existing argument of Protection.advance. -/
def wave (x : State g × Fields N) : State g × Fields N :=
  let proposed := Protection.advance x.2 x.1
  (complete defaults x.1 proposed, carry defaults x.1 proposed x.2)

theorem aligned (x : State g × Fields N) :
    let y := wave defaults x
    First.view y.2 y.1.data = y.1.data :=
  complete_aligned defaults x.1 _ x.2 (Protection.aligned x.2 x.1)

theorem evaluated (x : State g × Fields N) :
    let u := (wave defaults x).1
    evaluate g.rule g.gates u.data.core.fields x.1.flags = u.flags :=
  sameEvaluation defaults x.1 (Protection.advance x.2 x.1)

theorem histories (ready : First.view chosen s.data = s.data) :
    let u := (wave defaults (s, chosen)).1
    u.data.core.last = (step g s).data.core.last ∧ u.data.previous = (step g s).data.previous :=
  Protection.histories chosen s ready

-- Histories are retained even for requests that do not survive completion.
-- As a result none of these corrections can simulate a fixed point.
theorem fixed_iff (ready : First.view chosen s.data = s.data) :
    (wave defaults (s, chosen)).1 = s ↔ step g s = s := by
  constructor
  · intro eq
    have flags := evaluated defaults (s, chosen)
    have records := histories defaults s chosen ready
    dsimp only at flags records
    rw [eq] at flags records
    rw [Checks.Recurrence.AfterWrite.fixed_iff]
    exact ⟨flags, records.1.symm, records.2⟩
  · intro eq
    have idle := (Protection.advance_fixed_iff chosen s).mpr ⟨ready, eq⟩
    change complete defaults s (Protection.advance chosen s) = s
    rw [idle]
    exact unchanged _ _ _ rfl (fun _ _ => rfl)

-- A change in the protected keys cannot occur silently on a reachable wave.
theorem pair_fixed_iff (ready : First.view chosen s.data = s.data)
    (support : ∀ k, active g.gates s.flags k = false → chosen.read k = none) :
    wave defaults (s, chosen) = (s, chosen) ↔ step g s = s := by
  constructor
  · exact fun eq => (fixed_iff defaults s chosen ready).mp (congrArg Prod.fst eq)
  · intro eq
    have idle := (Protection.advance_fixed_iff chosen s).mpr ⟨ready, eq⟩
    exact Prod.ext ((fixed_iff defaults s chosen ready).mpr eq)
      (carry_same defaults s _ chosen (congrArg State.flags idle) support)

theorem after_wave (x : State g × Fields N) :
    let y := wave defaults x
    wave defaults y = y ↔ step g y.1 = y.1 :=
  pair_fixed_iff defaults _ _ (aligned defaults x) (live defaults x.1 _ x.2)

omit [DecidableEq N] in
private theorem choose_again (k : String) (v : Value N) {n : N}
    (reads : Field.read g.rule (some v) = some (.number n))
    (off : active g.gates s.flags k = false) (on : active g.gates t.flags k = true)
    (stored : s.data.core.fields.read k = some v) :
    (Protection.selected k (defaults.read k) s t).read k = some v := by
  simp only [Protection.selected, First.read_select, current, Derived.Schema.read,
    Object.read_write, stored, Lifecycle.start_readable _ _ _ reads, off, on]
  simp [observedNumber, Lifecycle.observe, reads]

-- The induction invariant is local to one field. The other gates, originals,
-- and requests are unrestricted. In particular a return can coincide with a write.
omit [DecidableEq N] in
theorem complete_preserves (p : Fields N) (ready : First.view p t.data = t.data)
    (k : String) (v : Value N) {n : N}
    (reads : Field.read g.rule (some v) = some (.number n))
    (stored : s.data.core.fields.read k = some v)
    (held : active g.gates s.flags k = true → p.read k = some v) :
    (complete defaults s t).data.core.fields.read k = some v ∧
    (active g.gates t.flags k = true → (carry defaults s t p).read k = some v) := by
  rw [read_carry]
  cases prev : active g.gates s.flags k with
  | true =>
    have raw := congrArg (fun d => d.core.fields.read k) ready
    rw [First.read_view, held prev] at raw
    rw [continuing _ _ _ k prev]
    exact ⟨raw.symm, fun now => by simp [now, held prev]⟩
  | false =>
    cases now : active g.gates t.flags k with
    | false => exact ⟨(frozen _ _ _ _ prev now).trans stored, by simp⟩
    | true =>
      have value := choose_again defaults s t k v reads prev now stored
      rw [entering _ _ _ _ prev now, Protection.onEntry]
      simp only [First.read_view, value]
      exact ⟨rfl, fun _ => rfl⟩

theorem preserved (x : State g × Fields N) (k : String) (v : Value N) {n : N}
    (reads : Field.read g.rule (some v) = some (.number n))
    (stored : x.1.data.core.fields.read k = some v)
    (held : active g.gates x.1.flags k = true → x.2.read k = some v) :
    let y := wave defaults x
    y.1.data.core.fields.read k = some v ∧
      (active g.gates y.1.flags k = true → y.2.read k = some v) :=
  complete_preserves defaults x.1 _ x.2 (Protection.aligned x.2 x.1) k v reads stored held

theorem survives (states : Nat → State g × Fields N)
    (next : ∀ i, states (i + 1) = wave defaults (states i))
    (k : String) (v : Value N) {n : N}
    (reads : Field.read g.rule (some v) = some (.number n))
    (stored : (states 0).1.data.core.fields.read k = some v)
    (held : active g.gates (states 0).1.flags k = true → (states 0).2.read k = some v)
    (i : Nat) :
    (states i).1.data.core.fields.read k = some v ∧
      (active g.gates (states i).1.flags k = true → (states i).2.read k = some v) := by
  induction i with
  | zero => exact ⟨stored, held⟩
  | succ i ih =>
    rw [next]
    exact preserved defaults _ k v reads ih.1 ih.2

#print axioms grant_eq
#print axioms complete_preserves
#print axioms preserved
#print axioms survives

#print axioms selected_before
#print axioms read_complete
#print axioms read_carry
#print axioms continuing
#print axioms frozen
#print axioms entering
#print axioms sameEvaluation
#print axioms live
#print axioms unchanged
#print axioms carry_same
#print axioms recover
#print axioms complete_aligned
#print axioms aligned
#print axioms evaluated
#print axioms histories
#print axioms fixed_iff
#print axioms pair_fixed_iff
#print axioms after_wave

end Checks.Recurrence.AfterWrite.Transition
