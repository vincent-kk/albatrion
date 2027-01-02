import Wave.StepWave.Tree.Protection.Combined
import Checks.Recurrence.Tree.Protection.Joint

namespace Wave.StepWave.Tree.Protection.Combined

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Integrated (Channel)
open Wave.Algebra.Value.Protection
open Wave.Algebra.Value.Observation (probe)
open Wave.StepWave.Activity.Extras (idempotent)
open Wave.StepWave.Activity.Extras.Nested (Names Data view prune)

variable {N X I J : Type} {C : Channel N}
    (m : Model N X I J C) (t : Frame N X I J C)

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

theorem fixed (ok : aligned m t.1) : step m t = t ↔ Protection.step m t = t :=
  (equilibrium m t ok).trans (criterion m t ok).symm

-- The caller supplies the visible direct names and sufficient depth at
-- each shape. The tree model supplies the interpreted field-only view.
variable (names : X → Names) (depth : X → Nat)
variable (u : Full N X I J C)

theorem stationary_iff (apart : prune (names u.1.1.shape) u.2 = u.2)
    (ok : aligned m u.1.1) :
    wave m names depth u = u ↔ Protection.step (attach m names depth u.2) u.1 = u.1 :=
  (observations m names depth u apart ok).trans (criterion (attach m names depth u.2) u.1 ok).symm

#print axioms fixed
#print axioms stationary_iff

end Wave.StepWave.Tree.Protection.Combined
