import Wave.StepWave.Form.Structure.Kind

namespace Wave.StepWave.Form.Selection

open Fragments
variable {G D K : Type} (test : G → Bool) (check : D → Bool)

-- Only the outer guards need to agree with the current kind.
-- Inner conditions continue to use the original host tests.
theorem restrict (xs : List (G × Effective D))
    (required : ∀ x ∈ xs, x.2.valid = true → test x.1 = true) (exclusive : Bool) :
    branches test exclusive xs =
      branches test exclusive (xs.filter fun x => test x.1) := by
  have keep :
      (xs.filter fun x => test x.1).filter (fun x => x.2.valid) = xs.filter (fun x => x.2.valid) ∧
      shown test (xs.filter fun x => test x.1) = shown test xs := by
    induction xs with
    | nil => exact ⟨rfl,rfl⟩
    | cons x xs ih =>
      have head := required x (by simp)
      obtain ⟨a,b⟩ := ih fun y h => required y (by simp [h])
      unfold shown at b ⊢
      cases ht : test x.1 <;> cases hv : x.2.valid <;>
        simp [ht,hv,List.flatMap_cons,a,b] at head ⊢
  unfold branches
  unfold shown at keep
  rw [keep.1,keep.2]

variable [DecidableEq K] (labels : G → List K) (k : K)
    (bs : List (G × Part G D))

theorem filtered (agree : ∀ b ∈ bs, test b.1 = Kind.hit labels k b.1)
    (necessary : ∀ b ∈ bs, (compile test check b.2).valid = true → test b.1 = true) :
    let os := options test check bs
    (os.filter fun x => test x.1) =
      options test check (bs.filter fun x => Kind.hit labels k x.1) ∧
    ∀ x ∈ os, x.2.valid = true → test x.1 = true := by
  induction bs with
  | nil => simp [options]
  | cons b bs ih =>
    obtain ⟨g,p⟩ := b
    obtain ⟨a,b⟩ := ih (fun x h => agree x (by simp [h]))
      (fun x h => necessary x (by simp [h]))
    constructor
    · have h : test g = Kind.hit labels k g := agree (g,p) (by simp)
      rw [options,List.filter_cons,List.filter_cons]
      cases yes : test g <;> simp [← h,yes,options,a]
    · intro x mem
      rw [options,List.mem_cons] at mem
      rcases mem with rfl | rest
      · exact necessary (g,p) (by simp)
      · exact b x rest

def pick (bs : List (G × Part G D)) : Effective D :=
  match bs.find? (fun b => Kind.hit labels k b.1) with
  | none => ⟨false,[]⟩
  | some b => compile test check b.2

theorem single (name : String) (supported : Kind.accepts labels name bs = true)
    (agree : ∀ b ∈ bs, test b.1 = Kind.hit labels k b.1)
    (necessary : ∀ b ∈ bs, (compile test check b.2).valid = true → test b.1 = true) :
    compile test check (.oneOf bs) = pick test check labels k bs ∧
    compile test check (.anyOf bs) = pick test check labels k bs := by
  obtain ⟨eq,req⟩ := filtered test check labels k bs agree necessary
  have bound := ((Kind.exact_test labels name bs).mp supported).2 k
  rw [compile,compile,restrict test _ req true,restrict test _ req false,eq]
  unfold pick
  rw [← List.head?_filter]
  cases h : bs.filter (fun x => Kind.hit labels k x.1) with
  | nil => exact ⟨rfl,rfl⟩
  | cons b rest =>
    have mem := List.mem_filter.mp (show b ∈ bs.filter (fun x => Kind.hit labels k x.1)
      from h.symm ▸ List.mem_cons_self)
    have yes := (agree b mem.1).trans mem.2
    rw [h] at bound
    obtain rfl : rest = [] := by simpa using bound
    obtain ⟨g,p⟩ := b
    change test g = true at yes
    cases val : compile test check p with
    | mk ok sites =>
      cases ok <;> simp [branches,options,val,yes]

#print axioms restrict
#print axioms filtered
#print axioms single
end Wave.StepWave.Form.Selection
