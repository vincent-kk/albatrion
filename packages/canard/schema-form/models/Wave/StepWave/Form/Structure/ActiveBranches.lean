import Wave.StepWave.Form.Structure.NoMatch

namespace Wave.StepWave.Form.ActiveBranches

open Fragments
open Wave.StepWave.Tree (Addr Raw)

variable {G D N : Type}

-- Lower selection only. Each guard is sampled at its original host.
-- Keep the original expression for validation.
mutual
  def lower : Part G D → Part G D
    | .site d => .site d
    | .cond g a b => .cond g (lower a) (lower b)
    | .allOf ps => .allOf (parts ps)
    | .oneOf bs => .allOf (guards bs)
    | .anyOf bs => .allOf (guards bs)
  def parts : List (Part G D) → List (Part G D)
    | [] => []
    | p :: ps => lower p :: parts ps
  def guards : List (G × Part G D) → List (Part G D)
    | [] => []
    | (g,p) :: bs => .cond g (lower p) (.allOf []) :: guards bs
end

variable (test : G → Bool) (check : D → Bool)

theorem sites (p : Part G D) :
    (compile test check (lower p)).sites = (compile test check p).sites := by
  induction p using Part.rec
    (motive_2 := fun ps => (chain test check (parts ps)).flatMap Effective.sites =
      (chain test check ps).flatMap Effective.sites)
    (motive_3 := fun bs => (chain test check (guards bs)).flatMap Effective.sites =
      shown test (options test check bs))
    (motive_4 := fun x => (compile test check (lower x.2)).sites =
      (compile test check x.2).sites)
  · rfl
  · rename_i g a b ha hb
    cases h : test g <;> simp [lower,compile,h,ha,hb]
  · rename_i ps ih; exact ih
  · rename_i ps ih; exact ih
  · rename_i ps ih; exact ih
  · rfl
  · rename_i p ps hp ih; simp only [parts,chain,List.flatMap_cons,hp,ih]
  · rfl
  · rename_i x ps hp ih
    obtain ⟨g,p⟩ := x
    change (compile test check (lower p)).sites = (compile test check p).sites at hp
    unfold shown at *
    cases h : test g <;> simp [guards,chain,compile,options,h,List.flatMap_cons,hp,ih]
  · rename_i g p ih; exact ih

theorem graph_eq (roots : List D) (props : D → List (String × D))
    (items : D → Nat → List D) (source : D → Part G D)
    (sample : Raw N → Addr → G → Bool) (validate other : Raw N → Addr → D → Bool) :
    graph roots props items (fun d => lower (source d)) sample other =
      graph roots props items source sample validate := by
  unfold graph
  congr 1
  funext r p d
  rw [sites,independent _ _ (validate r p)]

#print axioms sites
#print axioms graph_eq
end Wave.StepWave.Form.ActiveBranches
