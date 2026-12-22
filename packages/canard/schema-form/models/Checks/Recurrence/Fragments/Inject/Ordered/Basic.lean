import Checks.Recurrence.Fragments.Inject.Basic

namespace Wave.Recurrence.Inject.Ordered

open Wave.Algebra Wave.Schema.Controls

/-- A fixed list of continuously active handlers in source field order. -/
structure Schema (N : Type) where
  derived : Derived.Schema N
  handlers : List (Handler N)

structure State (N : Type) where
  core : Derived.State N
  /-- Empty on entry. Each observation, including a missing reading, occupies one slot. -/
  previous : List (Option N)

variable {N : Type} (g : Schema N) (s : State N)

def initial (input : Object String (Input N)) : State N :=
  ⟨Derived.initial input, []⟩

def observations : List (Option N) :=
  g.handlers.map fun h => g.derived.read s.core.fields h.source

variable [DecidableEq N]

/-- Only the previous readings advance along the list. No handler can
    observe fields produced by another handler in the same wave. -/
def collect (formulas : Derived.Schema N) (core : Derived.State N) :
    List (Handler N) → List (Option N) → List (Batch N)
  | [], _ => []
  | h :: rest, prior =>
    Inject.writes ⟨formulas, h⟩ ⟨core, prior.head?⟩ ::
      collect formulas core rest prior.tail

def batches := collect g.derived s.core g.handlers s.previous

def step : State N :=
  let next := Derived.step g.derived s.core
  ⟨{next with fields := (batches g s).foldl Object.overlay next.fields}, observations g s⟩

end Wave.Recurrence.Inject.Ordered
