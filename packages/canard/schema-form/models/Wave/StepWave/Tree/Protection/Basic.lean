import Wave.Algebra.Value.Protection.Compatibility
import Wave.Algebra.Value.Protection.Visible
import Wave.StepWave.Tree.Input

namespace Wave.StepWave.Tree.Protection

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave.Integrated
open Wave.Algebra.Value.Protection

-- The existing held bit is the root of each mask. Only proper
-- descendants can require additional information.
abbrev Interior := String → Step → Mask
abbrev Frame (N X I J : Type) (C : Channel N) := State N X I J C × Interior

variable {N X I J : Type} {C : Channel N} (m : Model N X I J C)
    (s : State N X I J C) (d : Interior)

def mask (k : String) : Mask
  | [] => s.held k
  | a :: p => d k a p

def inside (v publicValue : Raw N) (a : Step) (p : Addr) :=
  support v (a :: p) && support publicValue (a :: p)

theorem interior (v publicValue : Raw N) (a : Step) (p : Addr) :
    inside v publicValue a p = support (original v publicValue) (a :: p) :=
  (locations _ _ _).symm

-- Used immediately after start or an external transfer, once per input.
def capture : Frame N X I J C :=
  let view := m.view s.shape s.root
  (s, fun k a p =>
    let path := m.addr s.shape k
    s.held k && inside (read? s.root path).join (read? view path).join a p)

-- The incoming value at a newly active field has the same priority
-- over the proposal as an original at the start of settlement.
def supply (root : Raw N) (w : Change N) :=
  modify root w.1 (Wave.Algebra.Value.Protection.fill w.2)

theorem supplied (root : Raw N) (p : Addr) (v z : Raw N) (existsAt : read? root p = some z) :
    read? (supply root (p,v)) p = some (Wave.Algebra.Value.Protection.fill v z) := by
  simp [supply, read?_modify, existsAt]

-- The entry preview uses the supplied data before merging any
-- calculated children. Only readable locations qualify for priority.
def admitted (view : Raw N) (w : Change N) : Change N :=
  (w.1, original w.2 (read? view w.1).join)

def advanceMarks (view : Raw N) (y : X) : Interior :=
  fun k a p =>
    if active (m.frame s.shape) s.shape k = active (m.frame y) y k then d k a p
    else carry m s y k && inside (grant m s y k) (read? view (m.addr y k)).join a p

theorem same_marks (view : Raw N) : advanceMarks m s d view s.shape = d := by
  funext k a p
  simp [advanceMarks]

theorem entering (view : Raw N) (y : X) (k : String) (was : active (m.frame s.shape) s.shape k = false)
    (now : active (m.frame y) y k = true) (held : carry m s y k = true) :
    advanceMarks m s d view y k = inside (grant m s y k) (read? view (m.addr y k)).join := by
  funext a p
  simp [advanceMarks, was, now, held]

-- Split the admitted payload only at storage. Observation and protection
-- use the whole original, including components kept outside the field tree.
def finishAt (tree : Raw N) (y : X) (fields : Addr → Raw N → Raw N := fun _ => id) :
    Frame N X I J C :=
  let current := Tree.completeAt m s tree y
  let view := m.view y current.root
  let grants := (enter m s y).map fun w => (w.1, fields w.1 (admitted view w).2)
  ({current with root := grants.foldl supply tree}, advanceMarks m s d view y)

def finish (tree : Raw N) : Frame N X I J C :=
  finishAt m s d tree (resolve m s.shape tree)

theorem after (tree : Raw N) : aligned m (finish m s d tree).1 := by
  intro k
  let y := resolve m s.shape tree
  change active (m.frame y) y k = false → carry m s y k = false
  intro off
  simp [carry, grant, off]

theorem stationary (tree : Raw N) (same : resolve m s.shape tree = s.shape) :
    finish m s d tree = (Tree.complete m s tree, d) := by
  simp only [finish, finishAt, Tree.complete, Tree.completeAt, same, no_entry, same_marks]
  rfl

#print axioms interior
#print axioms supplied
#print axioms same_marks
#print axioms entering
#print axioms after
#print axioms stationary

end Wave.StepWave.Tree.Protection
