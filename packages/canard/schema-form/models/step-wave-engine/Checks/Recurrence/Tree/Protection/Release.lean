import Checks.Recurrence.Tree.Protection.Settlement

namespace Wave.StepWave.Tree.Protection

open Wave.Algebra Wave.StepWave.Integrated

variable {N X I J : Type} {C : Channel N} [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (m : Model N X I J C) (t u : Frame N X I J C)

-- The test is independent of the whole protection record, even when
-- the current state was reached through changes of structure.
theorem release (ok : aligned m t.1) :
    let free : Frame N X I J C := ({t.1 with held := fun _ => false}, fun _ _ _ => false)
    step m free = free ↔ step m t = t := by
  intro free
  have valid : aligned m free.1 := fun _ _ => rfl
  rw [criterion _ _ valid, criterion _ _ ok]
  rfl

-- At rest the current reading determines the prior observations.
theorem observations (ok : aligned m t.1) (done : step m t = t)
    (valid : aligned m u.1) (stopped : step m u = u)
    (tree : t.1.root = u.1.root) (shape : t.1.shape = u.1.shape) :
    t.1.lastF = u.1.lastF ∧ t.1.lastH = u.1.lastH := by
  obtain ⟨_, f, h⟩ := (criterion _ _ ok).mp done
  obtain ⟨_, g, j⟩ := (criterion _ _ valid).mp stopped
  rw [← f, ← h, ← g, ← j]
  simp only [context, tree, shape]
  exact ⟨rfl,rfl⟩

-- The caller supplies the same authorized next input, including
-- defaults, row correspondence and the chosen destination structure.
theorem restart (ok : aligned m t.1) (done : step m t = t)
    (valid : aligned m u.1) (stopped : step m u = u)
    (tree : t.1.root = u.1.root) (shape : t.1.shape = u.1.shape)
    (next : Model N X I J C) (x : X) (root : Raw N) (prior : String → Option String) (i : Nat) :
    trace next (capture next (transfer next x root m t.1 prior)) i =
    trace next (capture next (transfer next x root m u.1 prior)) i := by
  obtain ⟨f,h⟩ := observations m t u ok done valid stopped tree shape
  simp only [transfer, shape, f, h]

#print axioms release
#print axioms observations
#print axioms restart

end Wave.StepWave.Tree.Protection
