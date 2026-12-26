import Wave.Algebra.Value.Path.Basic
import Wave.Schema.Field.Basic

namespace Wave.Schema.Branch

open Wave.Algebra Value.Path

variable {Number : Type}

/-- Read the present children of either kind of branch. A missing result
    contributes no binding to the new object. -/
def bindings {K : Type} (o : Object K (Value Number))
    (child : K → Value Number → Option (Value Number)) : Object K (Value Number) :=
  Object.empty.overlay ⟨o.toDomain, fun k h => child k (o.value k h)⟩

/-- Interpret the parent first. Each child reader may itself read a branch.
    Array positions belong to the parent, even when a child has no reading. -/
def read (rule : Interpretation Number)
    (child : Step → Value Number → Option (Value Number))
    (stored : Option (Value Number)) : Option (Value Number) :=
  match Field.read rule stored with
  | some (.object o) => some (.object (bindings o (fun k => child (.key k))))
  | some (.array a) =>
    some (.array (Array.ofObject a.length (bindings a.fields (fun i => child (.index i.val)))))
  | other => other

end Wave.Schema.Branch
