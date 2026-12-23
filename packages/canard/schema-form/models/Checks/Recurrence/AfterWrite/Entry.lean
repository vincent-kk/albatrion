import Checks.Recurrence.AfterWrite.Single
import Checks.Schema.Activity.Laws

namespace Checks.Recurrence.AfterWrite.Entry

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

variable {N : Type} {g : Schema N} (key : String) (d : Value N)

/-- One surviving field with a default. The proposal already includes one
    evaluation of the gates. No formula or handler targets this field. -/
def complete (prior : Option (State g)) (proposal : State g) : State g :=
  let f := proposal.data.core.fields
  let on := active g.gates proposal.flags key
  let value := match prior with
    | none => Lifecycle.start g.rule on (some d) (f.read key)
    | some s => Lifecycle.update g.rule (active g.gates s.flags key) on (some d)
        (s.data.core.fields.read key) (f.read key)
  {proposal with data.core.fields := f.write key value}

-- The gate reads the proposal. A later read of the same source may differ.
theorem gate (prior : Option (State g)) (flags : Flags g.gates) (data : Inject.Ordered.State N)
    (k : String) (e : Unary N Bool) (atKey : g.gates.read k = some e) :
    let t := complete key d prior (finish g flags data)
    active g.gates t.flags k =
      e.eval (Checks.Schema.Activity.read g.rule g.gates data.core.fields flags e.source) :=
  evaluate_at g.rule g.gates data.core.fields flags k e atKey

theorem entering (prior : Option (State g)) (t : State g)
    (fresh : ∀ s, prior = some s → active g.gates s.flags key = false)
    (on : active g.gates t.flags key = true)
    (missing : Field.read g.rule (t.data.core.fields.read key) = none)
    (valid : (Field.read g.rule (some d)).isSome = true) :
    (complete key d prior t).data.core.fields.read key = some d := by
  cases prior with
  | none => simp [complete, on, Lifecycle.start_missing _ _ missing valid]
  | some s => simp [complete, on, fresh s rfl, Lifecycle.update_appearing,
      Lifecycle.start_missing _ _ missing valid]

theorem continuing (s t : State g) (on : active g.gates s.flags key = true) :
    complete key d (some s) t = t := by
  simp [complete, on, Lifecycle.update_active]

-- When a wave leaves this original alone, applying the lifecycle changes
-- which states can be reached, but preserves the test for a fixed point.
theorem fixed_iff (s t : State g)
    (untouched : t.data.core.fields.read key = s.data.core.fields.read key) :
    complete key d (some s) t = s ↔ t = s := by
  have unchanged (flags : t.flags = s.flags) : complete key d (some s) t = t := by
    have keep : Lifecycle.update g.rule (active g.gates s.flags key)
        (active g.gates t.flags key) (some d) (s.data.core.fields.read key)
        (t.data.core.fields.read key) = t.data.core.fields.read key := by
      rw [flags, untouched]
      cases active g.gates s.flags key <;> rfl
    simp only [complete, keep, Object.write_read]
  constructor
  · intro eq
    have flags := congrArg State.flags eq
    exact (unchanged flags).symm.trans eq
  · intro eq
    exact (unchanged (congrArg State.flags eq)).trans eq

-- The handler and its root view see the same interpreted default.
theorem first_call [DecidableEq N] {r : Interpretation N} {gs : Gates N}
    {fs : Object String (Formula N)} {h : Inject.Handler N}
    (prior : Option (State ⟨r, gs, fs, [h]⟩)) (t : State ⟨r, gs, fs, [h]⟩)
    (fresh : ∀ s, prior = some s → active gs s.flags h.source = false)
    (on : active gs t.flags h.source = true)
    (missing : Field.read r (t.data.core.fields.read h.source) = none)
    (unseen : t.data.previous.head? = none) :
    let u := complete h.source d prior t
    let read := (current _ u).derived.read u.data.core.fields
    read h.source = numericReading r (some d) ∧
    Inject.writes ⟨(current _ u).derived, h⟩ ⟨u.data.core, u.data.previous.head?⟩ =
      h.eval (numericReading r (some d)) read := by
  intro u read
  have value : read h.source = numericReading r (some d) := by
    change observedNumber r (active gs t.flags h.source) (u.data.core.fields.read h.source) = _
    rw [on]
    cases valid : Field.read r (some d) with
    | some v =>
      rw [entering h.source d prior t fresh on missing (Option.isSome_iff_exists.mpr ⟨v,valid⟩)]
    | none =>
      have stored : u.data.core.fields.read h.source = t.data.core.fields.read h.source := by
        unfold u
        cases prior with
        | none => simp [complete,on,Lifecycle.start_invalid r _ _ true valid]
        | some s => simp [complete,on,fresh s rfl,Lifecycle.update_appearing,Lifecycle.start_invalid r _ _ true valid]
      rw [stored]
      simp [numericReading,observedNumber,Lifecycle.observe,missing,valid]
  exact ⟨value, (Single.first u on unseen).2.2.trans
    (congrArg (fun v => h.eval v read) value)⟩

#print axioms gate
#print axioms entering
#print axioms continuing
#print axioms fixed_iff
#print axioms first_call

end Checks.Recurrence.AfterWrite.Entry
