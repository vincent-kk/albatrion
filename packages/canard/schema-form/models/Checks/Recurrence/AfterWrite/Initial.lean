import Checks.Recurrence.AfterWrite.Basic
import Checks.Schema.Activity.Dependence

namespace Checks.Recurrence.AfterWrite

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

variable {N : Type} (g : Schema N) (input : Object String (Input N))

-- Both seeds are inputs to the first evaluation only. They do not
-- represent a previous appearance, subscription or injection.
theorem firstRead (key : String) (h : g.gates.has key = true) :
    let e := g.gates.value key h
    let v := numericReading g.rule ((Inject.Ordered.initial input).core.fields.read e.source)
    (initial g input).flags key h = e.eval v ∧
    (initialWith g (fun _ _ => false) input).flags key h =
      e.eval (if g.gates.has e.source then none else v) := by
  intro e v
  change e.eval (Checks.Schema.Activity.read g.rule g.gates _
    (fun _ _ => true) e.source) = e.eval v ∧
    e.eval (Checks.Schema.Activity.read g.rule g.gates _
    (fun _ _ => false) e.source) = _
  cases hh : g.gates.has e.source <;>
    simp only [Checks.Schema.Activity.read, active, hh, Bool.false_eq_true, ↓reduceDIte,
      ↓reduceIte] <;> exact ⟨rfl, rfl⟩

-- Exposing only readable numbers gives exactly the same state as
-- exposing every field. Missing or unparseable originals stay stored.
theorem readableOnly :
    let f := (Inject.Ordered.initial input).core.fields
    initialWith g (fun k _ => (numericReading g.rule (f.read k)).isSome) input =
      initial g input := by
  intro f
  unfold initial initialWith finish
  congr 1
  apply (sameNext _ _ _ _ _).mpr
  intro k h
  dsimp only
  intro sensitive
  have visible : (numericReading g.rule (f.read (g.gates.value k h).source)).isSome = true := by
    cases hv : numericReading g.rule (f.read (g.gates.value k h).source) with
    | none => exact False.elim (sensitive (congrArg (g.gates.value k h).eval hv))
    | some => rfl
  simp [active, visible]

-- For unary gates, the two uniform seeds suffice to detect whether
-- this input's first state depends on any flag at all.
theorem uniform_iff :
    initial g input = initialWith g (fun _ _ => false) input ↔
    ∀ x y : Flags g.gates, initialWith g x input = initialWith g y input := by
  constructor
  · intro eq x y
    unfold initialWith finish
    congr 1
    apply (independent_iff _ _ _).mpr _ x y
    intro k h
    dsimp only
    intro controlled
    have reads := firstRead g input k h
    dsimp only at reads
    rw [ite_eq_left controlled] at reads
    exact reads.1.symm.trans ((congrArg (fun s => s.flags k h) eq).trans reads.2)
  · exact fun all => all (fun _ _ => true) (fun _ _ => false)

#print axioms firstRead
#print axioms readableOnly
#print axioms uniform_iff

end Checks.Recurrence.AfterWrite
