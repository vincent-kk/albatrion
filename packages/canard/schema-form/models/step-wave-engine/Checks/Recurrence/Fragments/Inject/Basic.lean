import Wave.Recurrence.Inject.Types
import Checks.Recurrence.Fragments.Derived.Basic

namespace Wave.Recurrence.Inject

open Wave.Algebra Wave.Schema.Controls

-- The older flat sibling checks use one binding per key.
abbrev Ordered.Batch (N : Type) := Object String (Option (Value N))

abbrev Handler (N : Type) := Unary N (RootValue N → Object String (Option (Value N)))

/-- One handler from its first observation through continued activity.
    Its own reading triggers it. The current root is available during
    evaluation. Absent keys are skipped and named missing values clear their keys. -/
structure Schema (N : Type) where
  derived : Derived.Schema N
  handler : Handler N

structure State (N : Type) where
  core : Derived.State N
  /-- None before first observation, some none after reading a missing value. -/
  previous : Option (Option N)

variable {N : Type} (g : Schema N) (s : State N)

def initial (input : Object String (Input N)) : State N :=
  ⟨Derived.initial input, none⟩

def rootValue : RootValue N :=
  g.derived.read s.core.fields

def reading : Option N := rootValue g s g.handler.source

variable [DecidableEq N]

def fires : Bool := decide (s.previous ≠ some (reading g s))

def writes : Object String (Option (Value N)) :=
  if fires g s then g.handler.eval (reading g s) (rootValue g s) else Object.empty

/-- Both sets of requests use the incoming state. Remember the source
    even when the handler returns no writes. An issued injection takes
    priority over a derived request at the same key for this wave. -/
def step : State N :=
  let next := Derived.step g.derived s.core
  ⟨{next with fields := next.fields.overlay (writes g s)}, some (reading g s)⟩

def run : Nat → State N
  | 0 => s
  | n + 1 => step g (run n)

end Wave.Recurrence.Inject
