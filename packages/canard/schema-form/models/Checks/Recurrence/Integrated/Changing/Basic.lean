import Checks.Recurrence.Integrated.Observation
import Checks.Recurrence.Integrated.Protection

open Checks.Recurrence

namespace Wave.StepWave.Integrated.Changing

open Wave.Algebra Wave.Schema Wave.Schema.Controls

-- The shape selects a finite frame, with no common bound on its
-- length. A key must keep its meaning when shared between frames.
-- A missing position freezes. A new occupant created by a move
-- requires alignment before this calculation.
variable {N X I J : Type} {C : Channel N} (g : X → Plan N X I J C) (s : Memory N X I J C)

-- The union is used for completion only. Keep the previous frame's
-- declarations and order for calculation. The new structure has
-- already been evaluated once. No callback runs over this union.
def scope (x y : X) : Plan N X I J C :=
  {g x with
    keys := (g x).keys ++ (g y).keys
    live := fun z => active (g z) z
    rule := fun z => (g z).rule z
    fallback := fun z => (g z).fallback z
    resolve := fun _ => y}

theorem left (x y : X) :
    active (scope g x y) x = active (g x) x := by
  funext k
  by_cases h : k ∈ (g x).keys <;> simp [active, scope, h]

theorem right (x y : X) :
    active (scope g x y) y = active (g y) y := by
  funext k
  by_cases h : k ∈ (g y).keys <;> simp [active, scope, h]

theorem priorF (y : X) : seenF (scope g s.shape y) s = seenF (g s.shape) s := by
  funext k
  have num : observed (scope g s.shape y) s = observed (g s.shape) s := by
    funext i
    simp only [observed, read, left]
    rfl
  simp only [seenF, formula, num, left]
  rfl

theorem priorH (y : X) : seenH (scope g s.shape y) s = seenH (g s.shape) s := by
  funext k
  simp only [seenH, handler, observed, read, left]
  rfl

-- Completion for a structural change is the same lifecycle on the
-- two finite sets. Keys outside both are unaffected.
def complete (p : Fields N) : Memory N X I J C :=
  let y := (finish (g s.shape) s p).shape
  finish (scope g s.shape y) s p

theorem same_frame (p : Fields N) (eq : g (finish (g s.shape) s p).shape = g s.shape) :
    complete g s p = finish (g s.shape) s p := by
  let y := (finish (g s.shape) s p).shape
  have next : (g s.shape).resolve (read (g s.shape) s.shape
      (AfterWrite.restore s.raw s.held p)) = y := rfl
  have frame : g y = g s.shape := eq
  have select : grant (scope g s.shape y) s y = grant (g s.shape) s y := by
    funext k
    simp only [grant, left, right]
    simp only [scope, frame]
  have chosen (f : String → Option (Value N)) :
      (scope g s.shape y).resolve f = y := rfl
  change finish (scope g s.shape y) s p = _
  simp only [finish, next, priorF, priorH, chosen, left, right, select, frame]
  congr 1
  apply Object.ext
  intro k
  simp only [replace_at, scope, List.mem_append, frame, or_self]

theorem same (p : Fields N) (eq : (finish (g s.shape) s p).shape = s.shape) :
    complete g s p = finish (g s.shape) s p :=
  same_frame _ _ _ (congrArg g eq)

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

def step := complete g s (proposal (g s.shape) s)

theorem choice : (step g s).shape = (wave (g s.shape) s).shape := rfl

theorem fixed : step g s = s ↔ wave (g s.shape) s = s := by
  constructor
  · intro eq
    have shape := (choice g s).symm.trans (congrArg Memory.shape eq)
    exact (same g s _ shape).symm.trans eq
  · intro eq
    exact (same g s _ (congrArg Memory.shape eq)).trans eq

#print axioms left
#print axioms right
#print axioms priorF
#print axioms priorH
#print axioms same_frame
#print axioms same
#print axioms choice
#print axioms fixed

end Wave.StepWave.Integrated.Changing
