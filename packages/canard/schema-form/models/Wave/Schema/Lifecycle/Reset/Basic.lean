import Wave.Algebra.Value.Basic

namespace Wave.Schema.Lifecycle

open Wave.Algebra

/-- The form retains a reset input separately from its current state.
    S is left open so this does not prescribe a data node representation. -/
structure Form (N S : Type) where
  initial : Option (Value N)
  current : S

namespace Form

variable {N S : Type} (build : Option (Value N) → S)

/-- Both first construction and reset with a new input use this operation. -/
def beginWith (raw : Option (Value N)) : Form N S := ⟨raw, build raw⟩

/-- An ordinary operation acts only on the current state. -/
def change (s : Form N S) (op : S → S) : Form N S :=
  {s with current := op s.current}

/-- No argument means reusing the last original, including frozen fields. -/
def reset (s : Form N S) : Form N S := beginWith build s.initial

end Form

end Wave.Schema.Lifecycle
