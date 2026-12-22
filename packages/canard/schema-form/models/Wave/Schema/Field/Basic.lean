import Wave.Schema.Interpretation.Basic

namespace Wave.Schema.Field

open Wave.Algebra

variable {Number : Type} (rule : Interpretation Number)

/-- Interpret a stored field under the currently selected types. -/
def read (stored : Option (Value Number)) : Option (Value Number) :=
  stored.bind rule.apply

end Wave.Schema.Field
