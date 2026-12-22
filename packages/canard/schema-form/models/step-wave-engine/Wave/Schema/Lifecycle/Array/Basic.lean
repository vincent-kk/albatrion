import Wave.Schema.Lifecycle.Defaults.Basic
import Wave.Schema.ArrayItems.Insertion.Basic

namespace Wave.Schema.Lifecycle

open Wave.Algebra

variable {N : Type} (prefixItems : List (Interpretation N)) (items : ArrayItems.Tail N)
  (child : Nat → Entry N) (defaults a : Algebra.Array (Value N))

/-- An inserted field appears at i. Existing fields that only move retain their
    originals. The same index and length restrictions apply to every proposal. -/
def insert (i : Nat) (input : Option (Value N)) : Algebra.Array (Value N) :=
  ArrayItems.insert prefixItems items a i (atIndex child defaults i input)

def push (input : Option (Value N)) : Algebra.Array (Value N) :=
  insert prefixItems items child defaults a a.length input

end Wave.Schema.Lifecycle
