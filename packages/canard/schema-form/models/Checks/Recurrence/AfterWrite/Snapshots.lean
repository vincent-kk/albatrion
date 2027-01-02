import Checks.Recurrence.AfterWrite.Observations
import Checks.Schema.Activity.Dependence
import Wave.Recurrence.Settlement.Laws

namespace Checks.Recurrence.AfterWrite.Snapshots

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

variable {N : Type} (a b : Derived.Schema N) (x y : Fields N)

-- Formula records contain argument tuples, not the source names or the
-- function bodies. This equivalence also covers a change of expression.
theorem subscriptions_iff :
    Derived.watch a x = Derived.watch b y ↔
      a.formulas.has = b.formulas.has ∧
      ∀ k e f, a.formulas.read k = some e → b.formulas.read k = some f →
        e.readings (a.read x) = f.readings (b.read y) := by
  constructor
  · intro eq
    refine ⟨congrArg (fun w => w.has) eq, ?_⟩
    intro k e f he hf
    have h := congrArg (fun w => w.read k) eq
    simpa only [Derived.read_watch, he, hf, Option.map_some, Option.some.injEq] using h
  · rintro ⟨keys, readings⟩
    apply Object.ext
    intro k
    have both : (a.formulas.read k).isSome = (b.formulas.read k).isSome := by
      simp only [Object.isSome_read, keys]
    rw [Derived.read_watch, Derived.read_watch]
    cases he : a.formulas.read k <;> cases hf : b.formulas.read k <;>
      simp [he, hf] at both ⊢
    exact readings k _ _ he hf

theorem same_formulas (same : a.formulas = b.formulas) :
    Derived.watch a x = Derived.watch b y ↔
      ∀ k e, a.formulas.read k = some e →
        ∀ j ∈ e.sources, a.read x j = b.read y j := by
  rw [subscriptions_iff, ← same, and_iff_right rfl]
  constructor
  · intro all k e he
    exact List.map_eq_map_iff.mp (all k e e he he)
  · intro all k e f he hf
    have eq := Option.some.inj (he.symm.trans hf)
    subst f
    exact List.map_eq_map_iff.mpr (all k e he)

-- With both sources hidden their numeric readings are already equal.
-- Equal readings alone cannot distinguish active missing from hidden.
theorem source_iff (k : String) :
    (if a.active k then some (a.read x k) else none) =
      (if b.active k then some (b.read y k) else none) ↔
    a.active k = b.active k ∧ a.read x k = b.read y k := by
  cases ha : a.active k <;> cases hb : b.active k <;> simp
  rw [Derived.read_inactive a x k ha, Derived.read_inactive b y k hb]

variable {g : Schema N}

-- The prior evaluation has already used the current originals. Only a
-- change of visibility at a sensitive input can now change a gate.
theorem structure_iff (old : Flags g.gates) (s : State g)
    (evaluated : evaluate g.rule g.gates s.data.core.fields old = s.flags) :
    evaluate g.rule g.gates s.data.core.fields s.flags = s.flags ↔
    ∀ k (h : g.gates.has k = true),
      let e := g.gates.value k h
      e.eval (numericReading g.rule (s.data.core.fields.read e.source)) ≠ e.eval none →
      active g.gates old e.source = active g.gates s.flags e.source := by
  rw [← sameNext, evaluated, eq_comm]

-- A single source's old flags and reading suffice even if other gates
-- switch at the same time. Collect all such tests in declaration order.
theorem sources_iff (hs : List (Inject.Handler N)) :
    (∀ h ∈ hs, (if a.active h.source then some (a.read x h.source) else none) =
      (if b.active h.source then some (b.read y h.source) else none)) ↔
    ∀ h ∈ hs, a.active h.source = b.active h.source ∧ a.read x h.source = b.read y h.source := by
  simp only [source_iff]

-- The previous selection of formulas can differ from the current one.
-- The shared handler declarations compare the same sources on both sides.
theorem checks_iff (s : State g) (old : Flags g.gates) (fs : Object String (Formula N))
    (evaluated : evaluate g.rule g.gates s.data.core.fields old = s.flags)
    (recorded : s.data.core.last = Derived.watch ⟨g.rule, fs, active g.gates old⟩ x) :
    let first : Derived.Schema N := ⟨g.rule, fs, active g.gates old⟩
    let c := (current g s).derived
    let last := first.read x
    let now := c.read s.data.core.fields
    (evaluate g.rule g.gates s.data.core.fields s.flags = s.flags ∧
      Derived.watch c s.data.core.fields = s.data.core.last ∧
      ∀ h ∈ g.handlers, (if first.active h.source then some (last h.source) else none) =
        (if c.active h.source then some (now h.source) else none)) ↔
    (∀ k (h : g.gates.has k = true),
      let e := g.gates.value k h
      e.eval (numericReading g.rule (s.data.core.fields.read e.source)) ≠ e.eval none →
      active g.gates old e.source = active g.gates s.flags e.source) ∧
    (fs.has = g.formulas.has ∧
      ∀ k e f, fs.read k = some e → g.formulas.read k = some f →
        e.readings last = f.readings now) ∧
    (∀ h ∈ g.handlers, first.active h.source = c.active h.source ∧
      last h.source = now h.source) := by
  intro first c last now
  rw [structure_iff old s evaluated, recorded, eq_comm (a := Derived.watch _ _),
    subscriptions_iff]
  exact and_congr_right fun _ => and_congr_right fun _ =>
    sources_iff first c x s.data.core.fields g.handlers

#print axioms sources_iff
#print axioms checks_iff

-- Compare the criterion to the actual protected recurrence on its
-- original domain (continuously active writers). No stability premise
-- on computed values, gates, or the number of gate changes is required.
theorem after_wave_iff [DecidableEq N] (defaults : Fields N) (u : State g × Fields N)
    (ready : First.view u.2 u.1.data = u.1.data) :
    let v := Transition.wave defaults u
    let old := (current g u.1).derived.read u.1.data.core.fields
    let now := (current g v.1).derived.read v.1.data.core.fields
    Transition.wave defaults v = v ↔
    (∀ k (h : g.gates.has k = true),
      let e := g.gates.value k h
      e.eval (numericReading g.rule (v.1.data.core.fields.read e.source)) ≠ e.eval none →
      active g.gates u.1.flags e.source = active g.gates v.1.flags e.source) ∧
    (∀ k e, g.formulas.read k = some e → ∀ j ∈ e.sources, old j = now j) ∧
    (∀ h ∈ g.handlers, old h.source = now h.source) := by
  intro v old now
  have pair : Transition.wave defaults v = v ↔ step g v.1 = v.1 :=
    Transition.after_wave defaults u
  have records := Transition.histories defaults u.1 u.2 ready
  have watch : v.1.data.core.last =
      Derived.watch (current g u.1).derived u.1.data.core.fields := records.1
  have before : v.1.data.previous = g.handlers.map (fun h => old h.source) := records.2
  rw [pair, AfterWrite.fixed_iff, structure_iff u.1.flags v.1 (Transition.evaluated defaults u),
    watch, before]
  rw [eq_comm (a := Derived.watch _ _),
    same_formulas (current g u.1).derived (current g v.1).derived _ _ rfl]
  exact and_congr_right fun _ => and_congr_right fun _ =>
    List.map_eq_map_iff (f := fun h : Inject.Handler N => old h.source)
      (g := fun h => now h.source)

-- A signature is used only for comparison. It includes the active flags,
-- the arguments observed by the fixed formulas and the source readings
-- of the fixed handlers. Observations use the protected incoming view.
-- No recurrence on signatures, or equality of hidden originals, is assumed.
theorem settlement_by_observation [DecidableEq N] (defaults : Fields N)
    (states : Nat → State g × Fields N)
    (run : ∀ i, states (i + 1) = Transition.wave defaults (states i)) :
    let seen := fun n =>
      let u := states n
      let c := current g u.1
      let data := First.view u.2 u.1.data
      (u.1.flags, Derived.watch c.derived data.core.fields, Inject.Ordered.observations c data)
    (∀ i, seen (i + 1) = seen i → states (i + 2) = states (i + 1)) ∧
    (Settlement.Settles states ↔ Settlement.Settles seen) ∧
    (Settlement.Diverges states ↔ Settlement.Diverges seen) := by
  intro seen
  have caught (i : Nat) (same : seen (i + 1) = seen i) :
      states (i + 2) = states (i + 1) := by
    let u := states i
    let v := Transition.wave defaults u
    have flags : v.1.flags = u.1.flags := by
      rw [show v = states (i + 1) from (run i).symm]
      exact congrArg Prod.fst same
    have records := congrArg Prod.snd same
    dsimp only [seen] at records
    rw [run i, Transition.aligned] at records
    have pair : Transition.wave defaults v = v ↔ step g v.1 = v.1 :=
      Transition.after_wave defaults u
    rw [run (i + 1), run i]
    change Transition.wave defaults v = v
    rw [pair, AfterWrite.fixed_iff]
    refine ⟨?_, (congrArg Prod.fst records).trans ?_, ?_⟩
    · have stable := Transition.evaluated defaults u
      change evaluate g.rule g.gates v.1.data.core.fields v.1.flags = v.1.flags
      rw [flags]
      exact stable.trans flags
    · rfl
    · exact (congrArg Prod.snd records).symm
  have settles : Settlement.Settles states ↔ Settlement.Settles seen := by
    constructor
    · rintro ⟨i, eq⟩
      exact ⟨i, by simp only [seen, eq]⟩
    · rintro ⟨i, eq⟩
      exact ⟨i + 1, caught i eq⟩
  exact ⟨caught, settles, by rw [Settlement.diverges_iff, Settlement.diverges_iff, settles]⟩

#print axioms settlement_by_observation

#print axioms after_wave_iff

#print axioms subscriptions_iff
#print axioms same_formulas
#print axioms source_iff
#print axioms structure_iff

end Checks.Recurrence.AfterWrite.Snapshots
