import Checks.Recurrence.Fragments.Inject.Ordered.Basic
import Wave.StepWave.Integrated.Observation
import Checks.Recurrence.AfterWrite.Selected
import Checks.Recurrence.AfterWrite.Mask

open Checks.Recurrence

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.AfterWrite

variable {N X I J : Type} {C : Channel N} (g : Plan N X I J C)

variable (s : Memory N X I J C)

-- A user proposal has already been produced by the authorized
-- algebra operation. Apply the lifecycle once, after choosing the
-- structure. Existing protection belongs to the previous input.
def external (before : String → Bool) (old proposed : Fields N) (next : X)
    (priorF : String → Option (I × List (Option C.Input))) (priorH : String → Option (J × Option C.Input)) :
    Memory N X I J C :=
  let raw := replace g.keys proposed fun k =>
    Lifecycle.update (g.rule next k) (before k) (active g next k)
      (g.fallback next k) (old.read k) (proposed.read k)
  ⟨raw, next, fun k => !before k && (read g next raw k).isSome, priorF, priorH⟩

-- Initial visibility for the first test grants no previous activity.
-- Reset uses this same operation with the saved input.
def initial (input : Fields N) : Memory N X I J C :=
  let next := g.resolve fun k =>
    Lifecycle.observe (g.initialRule k) (decide (k ∈ g.keys)) (input.read k)
  external g (fun _ => false) input input next (fun _ => none) (fun _ => none)

def edit (proposed : Fields N) : Memory N X I J C :=
  external g (active g s.shape) s.raw proposed (g.resolve (read g s.shape proposed)) s.lastF s.lastH

-- A wave uses the original from before calculation when a field
-- appears. An unreadable candidate leaves the request available.
def grant (next : X) (k : String) : Option (Value N) :=
  if !active g s.shape k && active g next k then
    let v := Lifecycle.start (g.rule next k) true (g.fallback next k) (s.raw.read k)
    if (Field.read (g.rule next k) v).isSome then v else none
  else none

def finish (proposed : Fields N) : Memory N X I J C :=
  let view := restore s.raw s.held proposed
  let next := g.resolve (read g s.shape view)
  let raw := replace g.keys s.raw fun k =>
    Lifecycle.update (g.rule next k) (active g s.shape k) (active g next k)
      none (s.raw.read k) (grant g s next k <|> view.read k)
  let held := fun k => active g next k &&
    (if active g s.shape k then s.held k else (grant g s next k).isSome)
  ⟨raw, next, held, seenF g s, seenH g s⟩

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

def base := g.keys.foldl (fun fields k =>
  match ask g s k with
  | none => fields
  | some v => fields.write k (some (C.put v))) s.raw

-- Only flat sibling checks can forget all but the final entry per key.
def flat (entries : Inject.Entries N) : Inject.Ordered.Batch N :=
  entries.foldl (fun b e => b.write e.1 (some e.2)) Object.empty

def proposal : Fields N :=
  g.keys.foldl (fun fields k =>
    match request g s k with
    | none => fields
    | some writes => fields.overlay (flat writes)) (base g s)

def wave : Memory N X I J C := finish g s (proposal g s)

def run : Nat → Memory N X I J C
  | 0 => s
  | n+1 => wave g (run n)

end Wave.StepWave.Integrated
