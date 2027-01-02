import Checks.Recurrence.Fragments.Request

namespace Wave.Recurrence.Single

open Wave.Algebra Wave.Schema.Controls

/-- One numeric formula. Remember the last observed subscription, not a
    copy of the whole previous object. -/
structure State (N : Type) where
  fields : Fields N
  last : Option (Option N)

variable {N : Type} (b : Binding N) (s : State N)

/-- The initial object has never been observed. -/
def initial (input : Object String (Input N)) : State N :=
  ⟨Value.fields (Input.object input).overwrite, none⟩

/-- Each external merge starts from the settled result of the preceding input. -/
def submit (patch : Object String (Input N)) : State N :=
  ⟨merge b s.fields patch, s.last⟩

variable [DecidableEq N]

/-- An inactive formula sends no request. -/
def request : Option (Option N) :=
  match watch b s.fields with
  | none => none
  | some q => answer b.derived.eval s.last q (visible b s.fields)

/-- Evaluation and the remembered subscription both use the incoming state. -/
def step : State N :=
  let next := match request b s with
    | none => s.fields
    | some result => s.fields.write b.target (result.map Value.number)
  ⟨next, watch b s.fields⟩

end Wave.Recurrence.Single
