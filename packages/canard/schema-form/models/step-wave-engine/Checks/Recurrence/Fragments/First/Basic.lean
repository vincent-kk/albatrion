import Checks.Recurrence.Fragments.Inject.Ordered.Basic
import Wave.Schema.Branch.Basic

namespace Wave.Recurrence.First

open Wave.Algebra Wave.Schema Wave.Schema.Controls
open Wave.Recurrence.Inject.Ordered (State)

variable {N : Type}

/-- Take only readable originals supplied for this appearance, after
    Lifecycle.start has resolved input and defaults. The caller selects
    entering fields, never all existing siblings of a newly added field. -/
def select (g : Derived.Schema N) (entering : String → Bool) (supplied : Fields N) : Fields N :=
  Branch.bindings supplied fun k raw =>
    if entering k && (g.read supplied k).isSome then some raw else none

/-- A view for one settlement, preserving both observation histories.
    The chosen originals are parameters, not part of the persistent state. -/
def view (chosen : Fields N) (s : State N) : State N :=
  let fields := s.core.fields.overlay ⟨chosen.toDomain, fun k h => some (chosen.value k h)⟩
  {s with core := {s.core with fields}}

variable [DecidableEq N] (g : Inject.Ordered.Schema N) (chosen : Fields N)

/-- All computations, including dynamic injection destinations, see
    the same view. Only the visible result is carried to the next wave. -/
def step (s : State N) : State N :=
  view chosen (Inject.Ordered.step g (view chosen s))

def run (s : State N) : Nat → State N
  | 0 => view chosen s
  | n + 1 => view chosen (Inject.Ordered.step g (run s n))

end Wave.Recurrence.First
