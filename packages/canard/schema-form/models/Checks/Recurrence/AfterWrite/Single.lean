import Checks.Recurrence.AfterWrite.Laws

namespace Checks.Recurrence.AfterWrite.Single

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

-- One declaration, with an observation only while its source is active.
variable {N : Type} {r : Interpretation N} {gs : Gates N}
  {fs : Object String (Formula N)} {h : Inject.Handler N}
  (s : State ⟨r, gs, fs, [h]⟩)

variable [DecidableEq N]

def step : State ⟨r, gs, fs, [h]⟩ :=
  let c := (current _ s).derived
  let d := Derived.step c s.data.core
  let on := c.active h.source
  let fields := if on then
    d.fields.overlay (Inject.writes ⟨c, h⟩ ⟨s.data.core, s.data.previous.head?⟩)
    else d.fields
  finish _ s.flags ⟨{d with fields}, if on then [c.read s.data.core.fields h.source] else []⟩

theorem enabled (on : active gs s.flags h.source = true) :
    step s = AfterWrite.step _ s := by
  simp only [step, current, on, ↓reduceIte]
  rfl

theorem inactive (off : active gs s.flags h.source = false) :
    step s = finish _ s.flags ⟨Derived.step (current _ s).derived s.data.core, []⟩ := by
  simp [step, current, off]

theorem read_step (k : String) :
    let c := (current _ s).derived
    let batch := if c.active h.source then
        Inject.writes ⟨c, h⟩ ⟨s.data.core, s.data.previous.head?⟩ else Object.empty
    (step s).data.core.fields.read k =
      (batch.read k).getD ((Derived.request c s.data.core k).getD (s.data.core.fields.read k)) := by
  cases on : active gs s.flags h.source <;>
    simp [step, finish, current, on, Derived.read_step]

theorem first (on : active gs s.flags h.source = true) (fresh : s.data.previous.head? = none) :
    let c := (current _ s).derived
    let x : Inject.State N := ⟨s.data.core, s.data.previous.head?⟩
    let read := c.read s.data.core.fields
    c.active h.source = true ∧ Inject.fires ⟨c, h⟩ x = true ∧
    Inject.writes ⟨c, h⟩ x = h.eval (read h.source) read :=
  ⟨on, Inject.first_observation _ _ fresh⟩

theorem reappears (off : active gs s.flags h.source = false)
    (on : active gs (step s).flags h.source = true) :
    let t := step s
    let c := (current _ t).derived
    let x : Inject.State N := ⟨t.data.core, t.data.previous.head?⟩
    let read := c.read t.data.core.fields
    c.active h.source = true ∧ Inject.fires ⟨c, h⟩ x = true ∧
    Inject.writes ⟨c, h⟩ x = h.eval (read h.source) read := by
  apply first _ on
  rw [inactive s off]
  rfl

theorem fixed_iff :
    let c := (current _ s).derived
    step s = s ↔
      evaluate r gs s.data.core.fields s.flags = s.flags ∧
      Derived.watch c s.data.core.fields = s.data.core.last ∧
      s.data.previous = if c.active h.source then [c.read s.data.core.fields h.source] else [] := by
  cases on : active gs s.flags h.source with
  | true =>
    rw [enabled s on, AfterWrite.fixed_iff]
    simp [current, on, Inject.Ordered.observations]
  | false =>
    rw [inactive s on]
    simpa [current, on, Inject.Ordered.observations, Inject.Ordered.step,
      Inject.Ordered.batches, Inject.Ordered.collect] using
      finish_fixed_iff _ s ⟨(current _ s).derived, []⟩

-- At a fixed point both observation histories can be recovered from the
-- fields and flags. This does not hold at arbitrary intermediate states.
theorem sameFixed {a b : State ⟨r, gs, fs, [h]⟩} (fa : step a = a) (fb : step b = b)
    (flags : a.flags = b.flags) (fields : a.data.core.fields = b.data.core.fields) : a = b := by
  have ha := (fixed_iff a).mp fa
  have hb := (fixed_iff b).mp fb
  have same : (current _ a).derived = (current _ b).derived := by
    simp only [current, flags]
  have last := ha.2.1.symm
  rw [same, fields, hb.2.1] at last
  have prev := ha.2.2
  rw [same, fields, ← hb.2.2] at prev
  change (⟨⟨⟨a.data.core.fields, a.data.core.last⟩, a.data.previous⟩, a.flags⟩ :
    State ⟨r, gs, fs, [h]⟩) = b
  rw [fields, last, prev, flags]

#print axioms fixed_iff
#print axioms read_step
#print axioms enabled
#print axioms inactive
#print axioms first
#print axioms reappears
#print axioms sameFixed

end Checks.Recurrence.AfterWrite.Single
