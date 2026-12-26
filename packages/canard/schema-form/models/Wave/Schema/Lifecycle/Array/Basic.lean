import Wave.Schema.Lifecycle.Defaults.Basic
import Wave.Schema.ArrayItems.Insertion.Basic

namespace Wave.Schema.Lifecycle

open Wave.Algebra

/-- Finish entry only for a newly inserted position. A supplied input or
    a value produced by entry (including child defaults) takes precedence. -/
def insertedValue {N : Type} (schema : Option (Interpretation N))
    (input entered : Option (Value N)) : Option (Value N) :=
  match schema, input, entered with
  | some rule, none, none =>
    match Value.Kind.all.filter rule.allows with
    | [.object] => some (.object Object.empty)
    | [.array] => some (.array (Algebra.Array.ofItems []))
    | _ => none
  | _, _, _ => entered

variable {N : Type} (prefixItems : List (Interpretation N)) (items : ArrayItems.Tail N)
  (child : Nat → Entry N) (defaults a : Algebra.Array (Value N))

/-- An inserted field appears at i. Existing fields that only move retain their
    originals. The same index and length restrictions apply to every proposal. -/
def insert (i : Nat) (input : Option (Value N)) : Algebra.Array (Value N) :=
  let schema := prefixItems[i]? <|> items.rule?
  ArrayItems.insert prefixItems items a i
    (insertedValue schema input (atIndex child defaults i input))

def push (input : Option (Value N)) : Algebra.Array (Value N) :=
  insert prefixItems items child defaults a a.length input

end Wave.Schema.Lifecycle
