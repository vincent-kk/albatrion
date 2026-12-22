import Wave.StepWave.Form.Structure.Fragments

namespace Wave.StepWave.Form.Kind

-- Labels belong to branch occurrences in one group. A repeated label
-- inside one occurrence still selects that occurrence only once.
variable {K G D : Type} [DecidableEq K] (labels : G → List K)

def hit (k : K) (g : G) := decide (k ∈ labels g)

def accepts (name : String) (bs : List (G × D)) : Bool :=
  decide (name = "kind") &&
    decide (bs.Pairwise fun a b => ∀ k ∈ labels a.1, k ∉ labels b.1)

theorem unique (bs : List (G × D)) :
    bs.Pairwise (fun a b => ∀ k ∈ labels a.1, k ∉ labels b.1) ↔
    ∀ k, (bs.filter fun x => hit labels k x.1).length ≤ 1 := by
  induction bs with
  | nil => simp
  | cons a bs ih =>
    rw [List.pairwise_cons,ih]
    constructor
    · rintro ⟨avoid,tail⟩ k
      by_cases h : k ∈ labels a.1
      · have empty : (bs.filter fun x => hit labels k x.1) = [] := by
          apply List.filter_eq_nil_iff.mpr
          intro b mem
          simp [hit,avoid b mem k h]
        rw [List.filter_cons,empty]
        simp [hit,h]
      · simpa [List.filter_cons,hit,h] using tail k
    · intro bound
      constructor
      · intro b mem k ka kb
        have pos : 0 < (bs.filter fun x => hit labels k x.1).length :=
          List.length_pos_of_mem (a := b) (List.mem_filter.mpr ⟨mem,by simp [hit,kb]⟩)
        specialize bound k
        have yes : hit labels k a.1 = true := by simp [hit,ka]
        rw [List.filter_cons,ite_eq_left yes,List.length_cons] at bound
        omega
      · intro k
        specialize bound k
        rw [List.filter_cons] at bound
        split at bound
        · rw [List.length_cons] at bound; omega
        · exact bound

theorem exact_test (name : String) (bs : List (G × D)) :
    accepts labels name bs = true ↔
      name = "kind" ∧ ∀ k, (bs.filter fun x => hit labels k x.1).length ≤ 1 := by
  simp [accepts,unique]

#print axioms unique
#print axioms exact_test
end Wave.StepWave.Form.Kind
