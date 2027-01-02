import Checks.Recurrence.Fragments.Inject.Ordered.Basic
import Checks.Recurrence.Fragments.Inject.Laws

namespace Wave.Recurrence.Inject.Ordered

open Wave.Algebra Wave.Schema.Controls

variable {N : Type}

private theorem skipped (fields : Fields N) (bs : List (Batch N)) (k : String)
    (absent : ∀ b ∈ bs, b.read k = none) :
    (bs.foldl Object.overlay fields).read k = fields.read k := by
  induction bs generalizing fields with
  | nil => rfl
  | cons b bs ih =>
    rw [List.foldl_cons, ih _ (fun c mem => absent c (by simp [mem]))]
    simp [absent b (by simp)]

variable [DecidableEq N] (g : Schema N) (s : State N)

/-- Agreement on active originals suffices even for an ordered list of
    handlers that can read the entire root and choose arbitrary keys. -/
theorem batches_eq_of_active_eq (t : State N) (prior : s.previous = t.previous)
    (same : ∀ k, g.derived.active k = true → s.core.fields.read k = t.core.fields.read k) :
    observations g s = observations g t ∧ batches g s = batches g t := by
  have eq := Derived.read_eq_of_active_eq g.derived s.core.fields t.core.fields same
  refine ⟨by simp only [observations, eq], ?_⟩
  unfold batches
  rw [prior]
  generalize t.previous = prev
  induction g.handlers generalizing prev with
  | nil => rfl
  | cons h rest ih =>
    rw [collect, collect, ih]
    rw [(Inject.writes_eq_of_active_eq ⟨g.derived, h⟩
      ⟨s.core, prev.head?⟩ ⟨t.core, prev.head?⟩ rfl same).2]

/-- The last handler naming a key wins, even if it clears the key.
    A later handler may issue any number of writes to unrelated keys. -/
theorem last_write (k : String) (v : Option (Value N))
    (before after : List (Batch N)) (b : Batch N)
    (order : batches g s = before ++ b :: after)
    (issued : b.read k = some v)
    (later : ∀ c ∈ after, c.read k = none) :
    (step g s).core.fields.read k = v := by
  simp only [step, order, List.foldl_append, List.foldl_cons]
  rw [skipped _ after k later]
  simp [issued]

theorem no_injection (k : String) (absent : ∀ b ∈ batches g s, b.read k = none) :
    (step g s).core.fields.read k =
      (Derived.request g.derived s.core k).getD (s.core.fields.read k) := by
  simp only [step, skipped _ _ k absent, Derived.read_step]

/-- A singleton list reproduces the original wave, including the distinction
    between no previous observation and a previous missing reading. -/
theorem singleton (one : Inject.Schema N) (t : Inject.State N) :
    step ⟨one.derived, [one.handler]⟩ ⟨t.core, t.previous.toList⟩ =
      ⟨(Inject.step one t).core, (Inject.step one t).previous.toList⟩ := by
  cases t with
  | mk core prior => cases prior <;> rfl

private theorem quiet (formulas : Derived.Schema N) (core : Derived.State N)
    (hs : List (Handler N)) (fields : Fields N) :
    let prior := hs.map fun h => formulas.read core.fields h.source
    (collect formulas core hs prior).foldl Object.overlay fields = fields := by
  induction hs with
  | nil => rfl
  | cons h hs ih =>
    simp only [List.map_cons, collect, List.head?_cons, List.tail_cons, List.foldl_cons]
    rw [Inject.skip_unchanged _ _ rfl, Object.overlay_empty]
    exact ih

theorem fixed_iff :
    step g s = s ↔ Derived.step g.derived s.core = s.core ∧
      s.previous = observations g s := by
  have idle (same : s.previous = observations g s) :
      step g s = ⟨Derived.step g.derived s.core, observations g s⟩ := by
    simp only [step, batches, same, observations, quiet]
  constructor
  · intro h
    have same : s.previous = observations g s := (congrArg State.previous h).symm
    rw [idle same] at h
    exact ⟨congrArg State.core h, same⟩
  · rintro ⟨fixed, same⟩
    rw [idle same, fixed, ← same]

end Wave.Recurrence.Inject.Ordered
