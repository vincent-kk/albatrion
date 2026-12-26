import Wave.Schema.ArrayItems.Basic
import Wave.Algebra.Array.Methods.Basic

namespace Wave.Schema.ArrayItems

open Wave.Algebra

variable {N : Type}

/-- The tail after prefixItems can be left unspecified, governed by a
    field interpretation, or prohibited by items: false. -/
inductive Tail (N : Type) where
  | omitted
  | typed (rule : Interpretation N)
  | forbidden

def Tail.allowsLength (items : Tail N) (prefixItems : List (Interpretation N))
    (length : Nat) : Bool :=
  match items with
  | .forbidden => decide (length ≤ prefixItems.length)
  | _ => true

/-- Select the tail interpretation for reading stored positions. -/
def Tail.rule? : Tail N → Option (Interpretation N)
  | .typed rule => some rule
  | _ => none

variable (prefixItems : List (Interpretation N))
  (items : Tail N) (a : Algebra.Array (Value N))

/-- Only the index and the space for a new position matter here.
    The array algebra checks the index and stores the original input. -/
def insert (i : Nat) (input : Option (Value N)) : Algebra.Array (Value N) :=
  if items.allowsLength prefixItems (a.length + 1) then a.insert i input else a

/-- The new position at the end can itself belong to the prefix. -/
def push (input : Option (Value N)) : Algebra.Array (Value N) :=
  insert prefixItems items a a.length input

end Wave.Schema.ArrayItems
