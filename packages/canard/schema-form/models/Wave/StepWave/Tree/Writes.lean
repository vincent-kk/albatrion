import Wave.StepWave.Tree.Types
import Wave.Algebra.Value.Path.Ordered

namespace Wave.StepWave.Tree

open Wave.Algebra Wave.Algebra.Value.Path

abbrev Change (N : Type) := Addr × Raw N

variable {N : Type} (old : Raw N)

-- An absent request is not an element. An element with none
-- as its payload is an explicit replacement by absence.
def applyAll (writes : List (Change N)) : Raw N :=
  writes.foldl (fun root w => write root w.1 w.2) old

-- A strict descendant changing is incompatible with keeping the
-- ancestor equal, independent of the write order or storage layout.
theorem incompatible (next : Raw N) (p q : Addr)
    (diff : (read? old (p ++ q)).join ≠ (read? next (p ++ q)).join) :
    (read? old p).join ≠ (read? next p).join :=
  changed_at_prefix old p q next diff

#print axioms incompatible

end Wave.StepWave.Tree
