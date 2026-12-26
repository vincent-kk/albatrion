import Wave.Schema.Field.Basic

namespace Wave.Schema.Lifecycle

open Wave.Algebra

variable {N : Type} (rule : Interpretation N)

/-- Visibility belongs to the field. A frozen original can still be stored. -/
def observe (active : Bool) (stored : Option (Value N)) : Option (Value N) :=
  if active then Field.read rule stored else none

/-- Check the selected default using the field interpretation. Store its
    original representation if it reads, including through conversion. -/
def usable (fallback : Option (Value N)) : Option (Value N) :=
  if (Field.read rule fallback).isSome then fallback else none

/-- A first state has no previous activity. Keep even an unreadable original
    when no default is available. Never store a conversion just because it read. -/
def start (active : Bool) (fallback raw : Option (Value N)) : Option (Value N) :=
  if active && (Field.read rule raw).isNone then usable rule fallback <|> raw else raw

/-- One surviving field across an atomic write. The proposal is the raw
    result of the requested operation, including omission or deletion.
    Only a previously inactive field can be appearing or staying frozen. -/
def update (before after : Bool) (fallback stored proposed : Option (Value N)) :
    Option (Value N) :=
  if before then proposed
  else if after then start rule true fallback proposed
  else stored

end Wave.Schema.Lifecycle
