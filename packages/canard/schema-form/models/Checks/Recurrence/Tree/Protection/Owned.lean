import Wave.StepWave.Activity.Residual
import Checks.Recurrence.Tree.Protection.Joint

namespace Wave.StepWave.Tree.Protection.Owned

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Integrated (Channel)
open Wave.StepWave.Activity.Extras

-- One object with parent-only data, during a settlement that does
-- not write fresh extras. The caller supplies the active direct names.
abbrev Pair (N X I J : Type) (C : Channel N) := Frame N X I J C × Extras N

variable {N X I J : Type} {C : Channel N} (m : Model N X I J C)
    (names : X → Object String Unit) (xs : Extras N)

def attach : Model N X I J C :=
  {m with view := fun y r => match m.view y r with
    | some (.object o) => some (.object (xs.overlay (bindings (names y) o)))
    | other => other}

theorem source (s : State N X I J C) (y : X) (k : String) :
    grant (attach m names xs) s y k = grant m s y k := rfl

theorem parent_key (x : X) (r : Raw N) (o : Extras N)
    (obj : m.view x r = some (.object o)) (k : String) :
    (read? ((attach m names xs).view x r) [.key k]).join =
      if (names x).has k then o.read k else xs.read k := by
  simp only [attach,obj]
  exact parent_read xs o (names x) k

def begin (x : X) (input : Extras N) : Pair N X I J C :=
  let rest := clean input (names x)
  let a := attach m names rest
  (capture a (start a x (some (.object (fields (names x) input)))),rest)

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] (t : Pair N X I J C)

def step : Pair N X I J C :=
  let u := Joint.step (attach m names t.2) t.1
  (u,clean t.2 (names u.1.shape))

def run : Nat → Pair N X I J C
  | 0 => t
  | i+1 => step m names (run i)

theorem apart (k : String) (entered : (names (step m names t).1.1.shape).has k = true) :
    (step m names t).2.read k = none := by
  change (clean t.2 (names (step m names t).1.1.shape)).read k = _
  rw [read_clean,ite_eq_left entered]

theorem erased (i : Nat) (k : String)
    (entered : (names (run m names t (i+1)).1.1.shape).has k = true)
    (n : Nat) (le : i+1 ≤ n) : (run m names t n).2.read k = none := by
  let rest := fun j => (run m names t j).2
  have law (j : Nat) (q : String) :
      (rest (j+1)).read q = none ∨ (rest (j+1)).read q = (rest j).read q := by
    change (clean (rest j) (names (run m names t (j+1)).1.1.shape)).read q = none ∨
      (clean (rest j) (names (run m names t (j+1)).1.1.shape)).read q = _
    rw [read_clean]
    split <;> simp
  exact gone rest law (i+1) k (apart m names (run m names t i) k entered) n le

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem ready (x : X) (input : Extras N) :
    let u := begin m names x input
    clean u.2 (names u.1.1.shape) = u.2 := idempotent input _

theorem next_ready :
    let u := step m names t
    clean u.2 (names u.1.1.shape) = u.2 := idempotent t.2 _

theorem fixed (disjoint : clean t.2 (names t.1.1.shape) = t.2)
    (ok : aligned m t.1.1) :
    step m names t = t ↔ Protection.step (attach m names t.2) t.1 = t.1 := by
  rw [← Joint.fixed _ _ (show aligned (attach m names t.2) t.1.1 from ok)]
  constructor
  · exact fun eq => congrArg Prod.fst eq
  · intro eq
    simp only [step,eq,disjoint]

theorem no_revival (i : Nat) (k : String)
    (entered : (names (run m names t (i+1)).1.1.shape).has k = true)
    (n : Nat) (le : i+1 ≤ n) (o : Extras N)
    (obj : let s := (run m names t n).1.1
      m.view s.shape s.root = some (.object o))
    (hidden : (names (run m names t n).1.1.shape).has k = false) :
    let u := run m names t n
    (read? ((attach m names u.2).view u.1.1.shape u.1.1.root) [.key k]).join = none := by
  intro u
  rw [parent_key m names u.2 _ _ o obj,ite_eq_right (by rw [show (names u.1.1.shape).has k = false from hidden]; decide)]
  exact erased m names t i k entered n le

#print axioms no_revival
#print axioms source
#print axioms parent_key
#print axioms apart
#print axioms erased
#print axioms ready
#print axioms next_ready
#print axioms fixed

end Wave.StepWave.Tree.Protection.Owned
