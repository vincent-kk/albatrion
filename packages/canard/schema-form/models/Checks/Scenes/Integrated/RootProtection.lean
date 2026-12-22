import Checks.Scenes.Integrated.ProtectionReplay
import Checks.Recurrence.Tree.Protection.Cover

open Wave.StepWave

namespace Checks.Scenes.RootProtection

open Wave.Algebra Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Checks.Scenes.ProtectionReplay.Rows
open Wave.Algebra.Value.Protection (support original raw_keeps)

def supplied := original first.1.root (m.view first.1.shape first.1.root)

theorem cover : covered m supplied first.1 first.2 := by
  apply initial_cover
  · exact ⟨"root", by change "root" ∈ TreeRows.keys true; simp [TreeRows.keys], rfl, rfl⟩
  · intro k mem on
    change k ∈ TreeRows.keys true at mem
    simp [TreeRows.keys] at mem
    rcases mem with rfl | rfl | rfl | rfl | rfl | rfl | rfl <;>
      first | exact ⟨rfl, rfl⟩ | contradiction

theorem stable (i : Nat) : (Protection.trace m first i).1.shape = first.1.shape := by
  cases i <;> rfl

theorem reduced (i : Nat) :
    rootTrace m first.1 (support supplied) i = (Protection.trace m first i).1 :=
  replay m supplied first.1 first.2 cover (raw_keeps _ _) (initial _ _ _) i
    (fun j _ => by rw [stable j]; exact ⟨rfl,rfl⟩)

theorem exact_first :
    rootTrace m first.1 (support supplied) 1 ≠ rootTrace m first.1 (support supplied) 0 ∧
    rootTrace m first.1 (support supplied) 2 = rootTrace m first.1 (support supplied) 1 := by
  rw [reduced, reduced, reduced]
  constructor
  · intro eq
    have h : TreeRows.cell true true second.1 "ca" = none :=
      congrArg (fun s => TreeRows.cell true true s "ca") (show second.1 = first.1 from eq)
    rw [reads.1] at h
    contradiction
  · exact congrArg Prod.fst first_fixed.2

#print axioms cover
#print axioms stable
#print axioms reduced
#print axioms exact_first

end Checks.Scenes.RootProtection
