import Checks.Recurrence.Tree.Protection.Settlement

namespace Wave.StepWave.Tree.Protection

open Wave.Algebra
open Wave.StepWave.Integrated (Channel active)
variable {N X I J : Type} {C : Channel N} [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (m : Model N X I J C) (t : Frame N X I J C)

theorem shift_trace (i n : Nat) :
    trace m t (i+n) = trace m (trace m t i) n := by
  induction n with
  | zero => rfl
  | succ n ih => rw [Nat.add_succ, trace, ih, trace]

theorem drop (k : String)
    (on : active (m.frame t.1.shape) t.1.shape k = true)
    (off : let y := (step m t).1.shape
      active (m.frame y) y k = false) :
    let u := step m t
    u.1.held k = false ∧ u.2 k = fun _ _ => false := by
  intro u
  have h := valid_next m t k off
  refine ⟨h,?_⟩
  let y := u.1.shape
  change active (m.frame y) y k = false at off
  change carry m t.1 y k = false at h
  funext a p
  unfold u step finish finishAt
  dsimp only
  simp only [advanceMarks, on]
  change (if true = active (m.frame y) y k then _ else carry m t.1 y k && _) = _
  simp [off,h]

-- The start of this appearance may follow any number of prior waves.
theorem returned (k : String) (i n : Nat)
    (off : let s := (trace m t i).1
      active (m.frame s.shape) s.shape k = false)
    (on : ∀ j ≤ n, let y := (trace m t (i+1+j)).1.shape
      active (m.frame y) y k = true) :
    let s := (trace m t i).1
    let u := trace m t (i+1+n)
    let y := (trace m t (i+1)).1.shape
    u.1.held k = ((grant m s y k).map (m.protect y k)).getD false ∧
    u.2 k = (trace m t (i+1)).2 k := by
  intro s u y
  have live := continuous m (trace m t (i+1)) k n (by
    intro j le
    rw [← shift_trace]
    exact on j le)
  rw [← shift_trace] at live
  refine ⟨live.1.trans ?_,live.2⟩
  change carry m s y k = _
  change active (m.frame s.shape) s.shape k = false at off
  simp [carry,off]

theorem new_interior (k : String)
    (off : active (m.frame t.1.shape) t.1.shape k = false)
    (on : let y := (step m t).1.shape
      active (m.frame y) y k = true) :
    let r := combine m t.1 t.2 (formulas m t.1 ++ injections m t.1)
    let y := resolve m t.1.shape r
    let view := m.view y (Tree.complete m t.1 r).root
    (step m t).2 k = fun a p => carry m t.1 y k &&
      inside (grant m t.1 y k) (Wave.Algebra.Value.Path.read? view (m.addr y k)).join a p := by
  intro r y view
  change active (m.frame y) y k = true at on
  change advanceMarks m t.1 t.2 view y k = _
  funext a p
  simp [advanceMarks,off,on]

#print axioms shift_trace
#print axioms drop
#print axioms returned
#print axioms new_interior

end Wave.StepWave.Tree.Protection
