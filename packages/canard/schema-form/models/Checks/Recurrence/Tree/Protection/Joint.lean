import Wave.StepWave.Tree.Protection.Joint
import Checks.Recurrence.Tree.Protection.Settlement

namespace Wave.StepWave.Tree.Protection.Joint

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Integrated (Channel)
open Wave.Algebra.Value.Protection
open Wave.Algebra.Value.Observation (probe)

variable {N X I J : Type} {C : Channel N}

variable (m : Model N X I J C) (t : Frame N X I J C)

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

def step :=
  let ws := formulas m t.1 ++ injections m t.1
  finish m t.1 t.2 (fill (join m t (m.frame t.1.shape).keys) (applyAll t.1.root ws))

theorem fixed (ok : aligned m t.1) : step m t = t ↔ Protection.step m t = t := by
  let keys := (m.frame t.1.shape).keys
  let put := fun ws => fill (join m t keys) (applyAll t.1.root ws)
  have quiet : put [] = t.1.root :=
    ((simultaneous m t keys t.1.root).2).mpr fun k mem =>
      compatible m t keys _ (List.mem_map.mpr ⟨k,mem,rfl⟩)
  let v := put (formulas m t.1 ++ injections m t.1)
  have cmp : Tree.complete m t.1 v = t.1 ↔ Protection.step m t = t :=
    (fixed_using m t.1 ok put quiet).trans (criterion _ _ ok).symm
  change finish m t.1 t.2 v = t ↔ _
  rw [← cmp]
  constructor
  · intro h
    have same : resolve m t.1.shape v = t.1.shape := congrArg (fun u => u.1.shape) h
    rw [stationary _ _ _ _ same] at h
    exact congrArg Prod.fst h
  · intro h
    rw [stationary _ _ _ _ (congrArg State.shape h), h]

-- In the absence of fresh supplies the structural pass leaves the
-- combined tree alone. No constancy of the selected formulas is needed.
theorem survives (k : String) (v : Raw N)
    (mem : k ∈ (m.frame t.1.shape).keys) (held : t.1.held k = true)
    (marks : mask t.1 t.2 k = support v)
    (kept : Keeps v (read? t.1.root (m.addr t.1.shape k)).join)
    (quiet : enter m t.1 (step m t).1.shape = []) :
    Keeps v (read? (step m t).1.root (m.addr t.1.shape k)).join := by
  let keys := (m.frame t.1.shape).keys
  let proposal := applyAll t.1.root (formulas m t.1 ++ injections m t.1)
  let value := fill (join m t keys) proposal
  have eq : (step m t).1.root = value := by
    change enter m t.1 (resolve m t.1.shape value) = [] at quiet
    change (finish m t.1 t.2 value).1.root = value
    simp [finish,finishAt,quiet]
  have keep := local_result m t keys proposal k mem held
  dsimp only at keep
  rw [marks,recover _ _ _ kept,none_right] at keep
  rw [eq]
  exact keep

#print axioms survives
#print axioms fixed

end Wave.StepWave.Tree.Protection.Joint
