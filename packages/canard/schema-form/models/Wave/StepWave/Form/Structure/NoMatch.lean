import Wave.StepWave.Form.Structure.Selection

namespace Wave.StepWave.Form.NoMatch

open Fragments

variable {G D K : Type} (test : G → Bool) (check : D → Bool)
    (bs : List (G × Part G D))

-- Include all matching occurrences, even if their validators fail.
theorem empty_iff :
    shown test (options test check bs) = [] ↔
      ∀ b ∈ bs, test b.1 = true → (compile test check b.2).sites = [] := by
  induction bs with
  | nil => simp [shown,options]
  | cons b bs ih =>
    obtain ⟨g,p⟩ := b
    unfold shown at ih ⊢
    cases h : test g <;> simp [options,h,List.flatMap_cons,ih]

theorem common (base : Part G D) (miss : ∀ b ∈ bs, test b.1 = false) :
    (compile test check (.allOf [base,.oneOf bs])).sites = (compile test check base).sites ∧
    (compile test check (.allOf [base,.anyOf bs])).sites = (compile test check base).sites := by
  have none := (empty_iff test check bs).mpr fun b h yes => by
    rw [miss b h] at yes
    contradiction
  unfold shown at none
  simp only [compile,chain,List.flatMap_cons,List.flatMap_nil,branches,none,List.append_nil,and_self]

variable [DecidableEq K] (labels : G → List K)

theorem absent (g : G) : Kind.hit (fun a => (labels a).map some) none g = false := by
  simp [Kind.hit]

theorem unknown (k : K) (g : G) :
    Kind.hit (fun a => (labels a).map some) (some k) g = false ↔ k ∉ labels g := by
  simp [Kind.hit]

#print axioms empty_iff
#print axioms common
#print axioms absent
#print axioms unknown
end Wave.StepWave.Form.NoMatch
