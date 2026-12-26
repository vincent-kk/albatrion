import Wave.StepWave.Engine
import Checks.Blueprint.Contract.Transition.WriteLaws

namespace Checks.Blueprint.Contract.Transition

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw Change)
open Wave.StepWave.Form.Origin
open Wave.StepWave.Activity.Extras.Nested (Names Data)

variable {N : Type}

open Wave.Schema Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (Channel active)
open Value.Protection

variable {X I J : Type} {C : Channel N} (m : Tree.Model N X I J C)
    (s : Tree.State N X I J C) (y : X) (k : String) (proposal : Raw N)

-- If a claim actually contributes a location, the join restores the old
-- label there, even against a proposal deleting an ancestor.
theorem winning (t : Frame N X I J C) (ks : List String) (mem : k ∈ ks)
    (q : Addr) (hit : support (Joint.claim m t k) (m.addr t.1.shape k ++ q) = true) :
    Value.Observation.probe (Combined.combine m t ks proposal) (m.addr t.1.shape k ++ q) =
      Value.Observation.probe t.1.root (m.addr t.1.shape k ++ q) := by
  have old := Joint.compatible m t ks _ (List.mem_map.mpr ⟨k,mem,rfl⟩) _ hit
  refine Eq.trans ?_ old.symm
  unfold Value.Observation.probe
  rw [read_join_append,read_join_append]
  unfold support at hit
  rw [read_join_append] at hit
  exact Combined.owner m t ks proposal k mem q hit

variable (before : active (m.frame s.shape) s.shape k = false)
    (after : active (m.frame y) y k = true) (held connected : Bool)
include before after in
theorem originalWins (v x : Value N)
    (src : (read? s.root (m.addr y k)).join = some v)
    (ok : Field.read ((m.frame y).rule y k) (some v) = some x) :
    select ((m.frame y).rule y k) (some v) proposal (Tree.grant m s y k)
      held connected = (some v,true) := by
  simp [Tree.grant,before,after,src,Lifecycle.start_readable _ _ _ ok,ok,select]

include before after in
theorem defaultWins (v : Value N) (src : Field.read ((m.frame y).rule y k)
      (read? s.root (m.addr y k)).join = none)
    (given : (m.frame y).fallback y k = some v)
    (ok : (Field.read ((m.frame y).rule y k) (some v)).isSome = true) :
    select ((m.frame y).rule y k) (read? s.root (m.addr y k)).join proposal
      (Tree.grant m s y k) held connected = (some v,false) := by
  simp [Tree.grant,before,after,given,Lifecycle.start_missing _ _ src ok,ok,src,select]

theorem afterDelete (names : Names) (r supply : Raw N) (p : Addr)
    (field : Partition.inside names [] p = true) (rule : Interpretation N) :
    select rule r proposal none held
      (Frozen.present (project names (project names r (p,none)) (p,supply)) p) =
      if held then (proposal,true) else (none,false) := by
  simp [select,Frozen.present,deleted _ _ _ _ field]

#print axioms winning
#print axioms originalWins
#print axioms defaultWins
#print axioms afterDelete

end Checks.Blueprint.Contract.Transition
