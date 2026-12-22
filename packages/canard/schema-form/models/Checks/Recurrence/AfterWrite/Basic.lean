import Checks.Schema.Activity.Basic
import Checks.Recurrence.Fragments.Inject.Ordered.Basic

namespace Checks.Recurrence.AfterWrite

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Checks.Schema.Activity

-- Fixed numeric siblings without defaults. All formulas and handlers
-- remain active and all writes target continuously active fields.
-- Their inputs may be gated. Entry and exit of writers are out of scope.
structure Schema (N : Type) where
  rule : Interpretation N
  gates : Gates N
  formulas : Object String (Formula N)
  handlers : List (Inject.Handler N)

variable {N : Type} (g : Schema N)

structure State where
  data : Inject.Ordered.State N
  flags : Flags g.gates

/-- Finish an atomic write by reading the resulting originals with the
    incoming flags. No condition sees a peer's result in this evaluation. -/
def finish (x : Flags g.gates) (data : Inject.Ordered.State N) : State g :=
  ⟨data, evaluate g.rule g.gates data.core.fields x⟩

-- Keep alternative inputs to the first evaluation available for comparison.
def initialWith (seed : Flags g.gates) (input : Object String (Input N)) : State g :=
  finish g seed (Inject.Ordered.initial input)

/-- The first evaluation reads typed originals before any gate has run.
    This grants no prior appearance or observation to any field. -/
def initial (input : Object String (Input N)) : State g :=
  initialWith g (fun _ _ => true) input

def setValue (s : State g) (key : String) (input : Input N) : State g :=
  finish g s.flags {s.data with core := Derived.setValue s.data.core key input}

def current (s : State g) : Inject.Ordered.Schema N :=
  ⟨⟨g.rule, g.formulas, active g.gates s.flags⟩, g.handlers⟩

variable [DecidableEq N]

/-- Even an empty batch is followed by one structural evaluation. -/
def step (s : State g) : State g :=
  finish g s.flags (Inject.Ordered.step (current g s) s.data)

def run (s : State g) : Nat → State g
  | 0 => s
  | n + 1 => step g (run s n)

end Checks.Recurrence.AfterWrite
