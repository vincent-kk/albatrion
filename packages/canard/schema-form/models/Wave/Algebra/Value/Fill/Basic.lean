import Wave.Algebra.Input.Basic

namespace Wave.Algebra.Value

/-- Given a fallback, use the received bindings as the higher-priority input. -/
def fill {Number : Type} (received fallback : Option (Value Number)) : Option (Value Number) :=
  match received with
  | none => fallback
  | some v => (Input.ofValue v).merge fallback

end Wave.Algebra.Value
