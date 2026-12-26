import Wave.StepWave.Form.Structure.ActiveBranches
import Wave.StepWave.Form.Settlement.Compact

namespace Wave.StepWave.Form.GuardedRun

open Fragments Wave.StepWave.Tree
open Wave.StepWave.Integrated (Channel)

variable {G D N I J : Type} {C : Channel N}

-- A selector can guard a local condition at the same occurrence.
theorem conjunction (test : G → Bool) (check : D → Bool) (g h both : G)
    (same : test both = (test g && test h)) (p : Part G D) :
    compile test check (.cond g (.cond h p (.allOf [])) (.allOf [])) =
      compile test check (.cond both p (.allOf [])) := by
  cases hg : test g <;> cases hh : test h <;> simp [compile,same,hg,hh]

theorem common (test : G → Bool) (check : D → Bool) (g : G)
    (off : test g = false) (d : D) (p : Part G D) :
    (compile test check (.allOf [.site d,.cond g p (.allOf [])])).sites = [d] ∧
    (compile test check (.cond g (.allOf [.site d,p]) (.allOf []))).sites = [] := by
  simp [compile,chain,off]

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] [DecidableEq D]

-- Keep all program inputs other than the display graph unchanged.
theorem outcome (a : Program N D I J C) (roots : List D)
    (props : D → List (String × D)) (items : D → Nat → List D)
    (source : D → Part G D) (sample : Raw N → Addr → G → Bool)
    (validate other : Raw N → Addr → D → Bool)
    (t : Checked.State N D I J C) (past : List String) (budget : Nat) :
    let before := {a with graph := graph roots props items source sample validate}
    let after := {a with graph := graph roots props items (fun d => ActiveBranches.lower (source d)) sample other}
    Compact.run after t past budget = Compact.run before t past budget := by
  dsimp only
  rw [ActiveBranches.graph_eq roots props items source sample validate other]

#print axioms conjunction
#print axioms common
#print axioms outcome
end Wave.StepWave.Form.GuardedRun
