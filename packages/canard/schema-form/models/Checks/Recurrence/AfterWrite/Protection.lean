import Checks.Recurrence.AfterWrite.Entry
import Checks.Recurrence.Fragments.First.Laws

namespace Checks.Recurrence.AfterWrite.Protection

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

variable {N : Type} {g : Schema N} (key : String) (fallback : Option (Value N))
  (s t : State g)

-- Select just the entering field, using the original that survived until
-- this wave. This operation covers entry, not subsequent waves of protection.
def selected : Fields N :=
  let raw := s.data.core.fields.read key
  let supplied := Object.empty.write key (Lifecycle.start g.rule true fallback raw)
  First.select (current g t).derived
    (fun k => !active g.gates s.flags k && active g.gates t.flags k) supplied

def onEntry : State g :=
  {t with data := First.view (selected key fallback s t) t.data}

theorem reading (off : active g.gates s.flags key = false)
    (on : active g.gates t.flags key = true) :
    (current g t).derived.read (onEntry key fallback s t).data.core.fields key =
      (numericReading g.rule (Lifecycle.start g.rule true fallback
        (s.data.core.fields.read key)) <|>
        (current g t).derived.read t.data.core.fields key) := by
  unfold onEntry selected
  exact First.read_on_entry t.data _ _ _ key (by simp [off, on]) on _ _ (Object.read_write _ _ _)

theorem outside (k : String) (ne : k ≠ key) :
    (onEntry key fallback s t).data.core.fields.read k = t.data.core.fields.read k := by
  simp [onEntry, selected, First.read_view, First.read_select, Object.read_write_at, ne]

theorem unchanged (same : t.flags = s.flags) : onEntry key fallback s t = t := by
  have empty : selected key fallback s t = Object.empty := by
    apply Object.ext
    intro k
    simp [selected, First.read_select, same]
  simp [onEntry, empty, First.view_empty]

-- No premise about the writes in the proposal is needed: any actual
-- appearance already distinguishes the two states by their flags.
theorem fixed_iff : onEntry key fallback s t = s ↔ t = s := by
  constructor
  · intro eq
    have flags := congrArg State.flags eq
    exact (unchanged key fallback s t flags).symm.trans eq
  · intro eq
    exact (unchanged key fallback s t (congrArg State.flags eq)).trans eq

-- With the incoming flags, no gate can distinguish the injection
-- proposal from the protected result. The next evaluation uses new flags.
theorem sameEvaluation :
    evaluate g.rule g.gates (onEntry key fallback s t).data.core.fields s.flags =
      evaluate g.rule g.gates t.data.core.fields s.flags := by
  have same (k : String) :
      Checks.Schema.Activity.read g.rule g.gates
        (onEntry key fallback s t).data.core.fields s.flags k =
      Checks.Schema.Activity.read g.rule g.gates t.data.core.fields s.flags k := by
    unfold Checks.Schema.Activity.read
    by_cases eq : k = key
    · subst k
      cases prev : active g.gates s.flags key with
      | false => rfl
      | true => simp [onEntry, First.read_view, selected, First.read_select, prev]
    · rw [outside key fallback s t k eq]
  funext k h
  simp only [evaluate, same]

theorem evaluated [DecidableEq N] :
    let u := onEntry key fallback s (step g s)
    evaluate g.rule g.gates u.data.core.fields s.flags = u.flags :=
  sameEvaluation key fallback s (step g s)

-- In the overlap with the default-only experiment, compare the entire
-- state, including the original representation and both histories.
theorem agrees (d : Value N) {v : N}
    (valid : numericReading g.rule (some d) = some v)
    (untouched : t.data.core.fields.read key = s.data.core.fields.read key) :
    onEntry key (some d) s t = Entry.complete key d (some s) t := by
  suffices same : (onEntry key (some d) s t).data.core.fields =
      (Entry.complete key d (some s) t).data.core.fields from
    congrArg (fun fields => {t with data.core.fields := fields}) same
  apply Object.ext
  intro k
  by_cases eq : k = key
  · subst k
    simp only [onEntry, First.read_view, selected, First.read_select, current,
      Derived.Schema.read, Object.read_write, Entry.complete, untouched]
    cases prev : active g.gates s.flags key <;> cases now : active g.gates t.flags key <;>
      simp [Lifecycle.update]
    cases h : Field.read g.rule (s.data.core.fields.read key) with
    | none =>
      have usable : (Field.read g.rule (some d)).isSome = true := by
        cases read : Field.read g.rule (some d) with
        | none => simp [numericReading,observedNumber,Lifecycle.observe,read] at valid
        | some => rfl
      rw [Lifecycle.start_missing _ _ h usable]
      simp [numericReading] at valid
      simp [valid]
    | some w =>
      rw [Lifecycle.start_readable _ _ _ h]
      split <;> cases s.data.core.fields.read key <;> rfl
  · rw [outside _ _ _ _ _ eq]
    exact (Object.read_write_of_ne _ _ _ eq).symm

#print axioms reading
#print axioms outside
#print axioms unchanged
#print axioms fixed_iff
#print axioms sameEvaluation
#print axioms evaluated
#print axioms agrees

end Checks.Recurrence.AfterWrite.Protection
