import Wave.Schema.Lifecycle.Basic
import Wave.Algebra.Array.Methods.Basic

namespace Wave.Schema.Lifecycle

open Wave.Algebra

/-- An appearing child receives its parent's contribution and its own raw input.
    Branches can supply their own child rules at the next depth. -/
abbrev Entry (N : Type) := Option (Value N) → Option (Value N) → Option (Value N)

variable {N : Type}

/-- At a terminal, a local default takes precedence over an inherited one. -/
def terminal (rule : Interpretation N) (own : Option (Value N)) : Entry N :=
  fun inherited => start rule true (own <|> inherited)

/-- For an object branch, visit the selected keys even if absent from the input.
    Other raw bindings pass through without acquiring a child rule. -/
def startObject (children : Object String (Entry N))
    (defaults raw : Object String (Value N)) : Object String (Value N) :=
  raw.overlay ⟨children.toDomain, fun k h =>
    children.value k h (defaults.read k) (raw.read k)⟩

/-- A position outside the parent's default array contributes no fallback. -/
def atIndex (child : Nat → Entry N) (defaults : Algebra.Array (Value N)) (i : Nat) :
    Option (Value N) → Option (Value N) :=
  child i defaults.items[i]?.join

/-- A supplied array fixes the extent, even if empty. In its absence the
    default array supplies positions, while each entry still has its own priority. -/
def startArray (child : Nat → Entry N) (defaults : Algebra.Array (Value N))
    (raw : Option (Algebra.Array (Value N))) : Algebra.Array (Value N) :=
  let n := (raw.getD defaults).length
  Algebra.Array.ofItems (List.ofFn fun i : Fin n =>
    atIndex child defaults i.val (raw.bind fun a => a.items[i.val]?.join))

end Wave.Schema.Lifecycle
