import Checks.Recurrence.Fragments.Request

namespace Wave.Recurrence.Derived

open Wave.Algebra Wave.Schema Wave.Schema.Controls

/-- A fixed set of active formulas, at most one per target.
    Referenced siblings may be inactive. Activity is supplied for the
    current configuration, never stored in the data object. -/
structure Schema (N : Type) where
  rule : Interpretation N
  formulas : Object String (Formula N)
  active : String → Bool := fun _ => true

structure State (N : Type) where
  fields : Fields N
  last : Object String (List (Option N))

variable {N : Type} (g : Schema N) (s : State N)

/-- Every consumer sees the same reading of each sibling. -/
def Schema.read (g : Schema N) (fields : Fields N) (key : String) : Option N :=
  observedNumber g.rule (g.active key) (fields.read key)

def initial (input : Object String (Input N)) : State N :=
  ⟨Value.fields (Input.object input).overwrite, Object.empty⟩

/-- A direct setValue at a declared sibling leaves the subscriptions intact. -/
def setValue (key : String) (input : Input N) : State N :=
  {s with fields := s.fields.write key input.overwrite}

/-- One external write at the parent. All siblings stay active, so the
    last observation survives both kinds of object write. -/
def mergeObject (patch : Object String (Input N)) : State N :=
  {s with fields := Value.fields ((Input.object patch).merge (some (.object s.fields)))}

def overwriteObject (input : Object String (Input N)) : State N :=
  {s with fields := Value.fields (Input.object input).overwrite}

/-- Observe the whole argument list for each target in the same object. -/
def watch (fields : Fields N) : Object String (List (Option N)) :=
  ⟨g.formulas.toDomain, fun k h => (g.formulas.value k h).readings (g.read fields)⟩

variable [DecidableEq N]

def request (k : String) : Option (Option (Value N)) :=
  (g.formulas.read k).bind fun expr =>
    let now := expr.readings (g.read s.fields)
    let target := Lifecycle.observe g.rule (g.active k) (s.fields.read k)
    (answer expr.eval (s.last.read k) now target).map (Option.map Value.number)

/-- Record only issued requests. A present request with no value clears its key. -/
def writes : Object String (Option (Value N)) :=
  Object.ofRead (request g s) (by
    obtain ⟨keys, bound⟩ := g.formulas.finite
    exact ⟨keys, fun k outside => by simp [request, Object.read, bound k outside]⟩)

/-- Read all formulas from the same incoming object, then apply their writes together. -/
def step : State N :=
  ⟨s.fields.overlay (writes g s), watch g s.fields⟩

def run : Nat → State N
  | 0 => s
  | n + 1 => step g (run n)

end Wave.Recurrence.Derived
