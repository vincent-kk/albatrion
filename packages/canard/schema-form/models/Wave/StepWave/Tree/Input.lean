import Wave.StepWave.Tree.Settlement

namespace Wave.StepWave.Tree

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Integrated

variable {N X I J : Type} {C : Channel N}
    (m : Model N X I J C) (x : X) (root : Raw N)

-- The caller supplies the authorized raw input with defaults applied,
-- and the shape obtained in its single structural evaluation.
def mark (before : String → Bool) (k : String) : Bool :=
  !before k && active (m.frame x) x k &&
    ((read? root (m.addr x k)).join.map fun v =>
      (Field.read ((m.frame x).rule x k) (some v)).isSome && m.protect x k v).getD false

def start : State N X I J C :=
  ⟨root, x, mark m x root (fun _ => false), fun _ => none, fun _ => none⟩

theorem initial : aligned m (start m x root) := by
  intro k off
  simp only [start] at off ⊢
  simp [mark, off]

variable (old : Model N X I J C) (s : State N X I J C)
    (fromKey : String → Option String)

-- Match identities before applying the destination's interpretation.
-- No previous observation is taken from a displaced occupant.
def transfer : State N X I J C :=
  let before := fun k => ((fromKey k).map (active (old.frame s.shape) s.shape)).getD false
  ⟨root, x, mark m x root before,
    fun k => (fromKey k).bind s.lastF, fun k => (fromKey k).bind s.lastH⟩

theorem transferred : aligned m (transfer m x root old s fromKey) := by
  intro k off
  simp only [transfer] at off ⊢
  simp [mark, off]

theorem carried (k prior : String) (row : fromKey k = some prior)
    (on : active (old.frame s.shape) s.shape prior = true) :
    let t := transfer m x root old s fromKey
    t.held k = false ∧ t.lastF k = s.lastF prior ∧ t.lastH k = s.lastH prior := by
  simp [transfer, mark, row, on]

theorem fresh (k : String) (new : fromKey k = none) :
    let t := transfer m x root old s fromKey
    t.held k = (start m x root).held k ∧ t.lastF k = none ∧ t.lastH k = none := by
  simp [transfer, mark, start, new]

-- If a continuing source sees its own prior record, moving unrelated
-- siblings cannot trigger the injection, even if it reads the root.
theorem quiet [DecidableEq C.Input] [DecidableEq J] (k prior : String) (row : fromKey k = some prior)
    (same : seenH (evaluator m x) (context m (transfer m x root old s fromKey)) k =
      s.lastH prior) :
    request (evaluator m x) (context m (transfer m x root old s fromKey)) k = none := by
  let t := context m (transfer m x root old s fromKey)
  have prev : t.lastH k = s.lastH prior := by simp [t, context, transfer, row]
  change request _ t k = none
  change seenH (evaluator m x) t k = _ at same
  rw [request, same, prev, onChange_same]

#print axioms initial
#print axioms transferred
#print axioms carried
#print axioms fresh
#print axioms quiet

end Wave.StepWave.Tree
