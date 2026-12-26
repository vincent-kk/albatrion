import Checks.Recurrence.Tree.Protection.Cover

namespace Wave.StepWave.Tree.Protection

open Wave.Algebra Wave.Recurrence.Settlement Wave.Algebra.Value.Protection
open Wave.StepWave.Integrated (Channel active)
variable {N X I J : Type} {C : Channel N} [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (m : Model N X I J C) (x : Raw N) (s : State N X I J C) (d : Interior)

-- A finite collection of paths determines the entire root mask.
theorem exact_paths : ∃ ps : List Addr, ∀ p, support x p = true ↔ p ∈ ps := by
  obtain ⟨ps, contains⟩ := finite_mask x
  refine ⟨ps.filter (support x), fun p => ?_⟩
  rw [List.mem_filter]
  exact ⟨fun h => ⟨contains p h,h⟩, And.right⟩

-- The single root pass need not consult or retain any field bits.
-- Erasure is performed once at the input, before the reduced run.
theorem erased (ok : covered m x s d) (kept : Keeps x s.root)
    (valid : aligned m s) (n : Nat)
    (stable : ∀ i ≤ n,
      let y := (trace m (s,d) i).1.shape
      active (m.frame s.shape) s.shape = active (m.frame y) y ∧ m.addr s.shape = m.addr y) :
    rootTrace m {s with held := fun _ => false} (support x) n =
      {(trace m (s,d) n).1 with held := fun _ => false} := by
  induction n with
  | zero => rfl
  | succ n ih =>
    have past : ∀ i ≤ n,
      let y := (trace m (s,d) i).1.shape
      active (m.frame s.shape) s.shape = active (m.frame y) y ∧ m.addr s.shape = m.addr y := fun i h => stable i (by omega)
    obtain ⟨covers,keeps⟩ := through m x s d ok kept valid n past
    let t := trace m (s,d) n
    let free : State N X I J C := {t.1 with held := fun _ => false}
    let ws := formulas m t.1 ++ injections m t.1
    let r := combine m t.1 t.2 ws
    have same : active (m.frame t.1.shape) t.1.shape =
        active (m.frame (step m t).1.shape) (step m t).1.shape :=
      (past n (by omega)).1.symm.trans (stable (n+1) (by omega)).1
    rw [rootTrace, ih past]
    change Tree.complete m free (mix (support x) t.1.root (applyAll t.1.root ws)) =
      {(finish m t.1 t.2 r).1 with held := fun _ => false}
    rw [(unchanged_activity m t.1 t.2 r same).1, recover _ _ _ keeps, ← once _ _ _ _ covers keeps]
    change Tree.complete m free r =
      {(Tree.complete m t.1 r) with held := fun _ => false}
    have clean := same_held m free (resolve m free.shape r) (fun _ _ => rfl) same
    simp only [Tree.complete, Tree.completeAt, clean]
    rfl

theorem exact_step (ok : covered m x s d) (kept : Keeps x s.root)
    (valid : aligned m s) (n : Nat)
    (stable : ∀ i ≤ n+1,
      let y := (trace m (s,d) i).1.shape
      active (m.frame s.shape) s.shape = active (m.frame y) y ∧ m.addr s.shape = m.addr y) :
    let reduced := rootTrace m {s with held := fun _ => false} (support x)
    reduced (n+1) = reduced n ↔ trace m (s,d) (n+1) = trace m (s,d) n := by
  intro reduced
  have past : ∀ i ≤ n,
      let y := (trace m (s,d) i).1.shape
      active (m.frame s.shape) s.shape = active (m.frame y) y ∧ m.addr s.shape = m.addr y := fun i h => stable i (by omega)
  unfold reduced
  rw [erased _ _ _ _ ok kept valid _ stable, erased _ _ _ _ ok kept valid _ past]
  constructor
  · intro eq
    let t := trace m (s,d) n
    have shown : aligned m t.1 := by
      unfold t
      cases n with
      | zero => exact valid
      | succ i => exact valid_next _ _
    apply (criterion m t shown).mpr
    have a := congrArg State.lastF eq
    have b := congrArg State.lastH eq
    change Wave.StepWave.Integrated.seenF (evaluator m t.1.shape) (context m t.1) = t.1.lastF at a
    change Wave.StepWave.Integrated.seenH (evaluator m t.1.shape) (context m t.1) = t.1.lastH at b
    have same := congrArg State.shape eq
    change (step m t).1.shape = t.1.shape at same
    obtain ⟨f,h⟩ := silent m t.1 a b
    unfold step at same
    rw [f, h, List.nil_append, empty] at same
    exact ⟨same,a,b⟩
  · intro h
    rw [h]

theorem exact_run (ok : covered m x s d) (kept : Keeps x s.root)
    (valid : aligned m s) (stable : ∀ i,
      let y := (trace m (s,d) i).1.shape
      active (m.frame s.shape) s.shape = active (m.frame y) y ∧ m.addr s.shape = m.addr y) :
    let reduced := rootTrace m {s with held := fun _ => false} (support x)
    (Settles reduced ↔ Settles (trace m (s,d))) ∧
    (Diverges reduced ↔ Diverges (trace m (s,d))) := by
  have hit := fun n => exact_step m x s d ok kept valid n (fun i _ => stable i)
  exact ⟨exists_congr hit, forall_congr' fun n => not_congr (hit n)⟩

#print axioms exact_paths
#print axioms erased
#print axioms exact_step
#print axioms exact_run

end Wave.StepWave.Tree.Protection
