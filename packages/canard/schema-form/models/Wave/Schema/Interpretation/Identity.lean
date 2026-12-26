import Wave.Schema.Interpretation.Basic

namespace Wave.Schema.Interpretation

-- A field already read through its schema keeps that interpretation.
def accept (N : Type) : Interpretation N where
  allows _ := true
  fallback _ := none

end Wave.Schema.Interpretation
