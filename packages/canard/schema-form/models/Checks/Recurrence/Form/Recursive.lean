import Wave.StepWave.Form.Structure.Recursive
import Checks.Schema.Graph.Repetition

namespace Wave.StepWave.Form.Schema

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema.Graph
open Wave.StepWave.Tree (Addr Raw)

-- The same two references occur on every node. With a guard the node
-- contributes child names only if a value was supplied at this occurrence.
def binary (guarded : Bool) : Schema Nat Bool where
  roots := [true]
  properties enabled := if enabled then [("left",true),("right",true)] else []
  items _ _ := []
  expand r p _ := [!guarded || (read? r p).join.isSome]

theorem finite_binary (r : Raw Nat) :
    ∃ fuel paths, (binary true).visit r fuel [[]] = some paths := by
  apply finite_by_rank _ _ (fun _ => 0)
  intro p k missing hit
  apply False.elim
  apply hit
  apply represented
  have off : ∀ d ∈ (binary true).sites r p, d = false := by
    have casesP : p = [] ∨ ∃ q last, p = q ++ [last] := by
      have eq := List.reverse_reverse p
      cases h : p.reverse with
      | nil => left; simpa [h] using eq.symm
      | cons last q => exact .inr ⟨q.reverse,last,by simpa [h] using eq.symm⟩
    rcases casesP with rfl | ⟨p,last,rfl⟩
    · simp [sites,walk,select,arrange,binary,missing]
    ·
      rw [extend]
      unfold advance admitted
      have stop : ∀ d ∈ ((binary true).targets ((binary true).sites r p) last).flatMap
          ((binary true).expand r (p ++ [last])), d = false := by
        intro d mem
        obtain ⟨_,_,present⟩ := List.mem_flatMap.mp mem
        simpa [binary,missing] using present
      have combined : ∀ d ∈ (binary true).select r (p ++ [last])
          ((binary true).targets ((binary true).sites r p) last), d = false := by
        unfold select
        split
        · exact stop
        · simp
      split
      · simp
      split <;> first | exact combined | simp
  intro mem
  obtain ⟨u,declared,_⟩ := List.mem_map.mp mem
  obtain ⟨d,h,prop⟩ := List.mem_flatMap.mp declared
  rw [off d h] at prop
  contradiction

theorem infinite_binary :
    ∀ fuel, (binary false).visit none fuel [[]] = none := by
  let a := binary false
  have many : ¬ FiniteBelow (a.edges none) [] := by
    intro finite
    obtain ⟨n,bound⟩ := (finite_iff_bounded _ _).mp finite
    have path (i : Nat) :
        let p := List.replicate i (Step.key "left")
        a.sites none p = [true] ∧ follow (a.edges none) [] p = some p := by
      induction i with
      | zero => exact ⟨rfl,rfl⟩
      | succ i ih =>
        let p := List.replicate i (Step.key "left")
        have empty : read? (none : Raw Nat) p = some none := by
          have law (j : Nat) : read? (none : Raw Nat) (List.replicate j (.key "left")) = some none := by
            induction j with
            | zero => rfl
            | succ j prev => rw [List.replicate_succ]; exact prev
          exact law i
        have site : a.sites none (p ++ [.key "left"]) = [true] := by
          rw [extend,ih.1]
          unfold advance admitted
          rw [empty]
          rfl
        have edge : (a.edges none p).read (.key "left") = some (p ++ [.key "left"]) := by
          apply (projected_child _ _ _ _ _ _).mpr
          exact ⟨rfl,by rw [site];simp,by rw [read?_append,empty];simp [read?]⟩
        simp only [List.replicate_succ']
        refine ⟨site,?_⟩
        rw [follow_append,ih.2]
        exact (show follow (a.edges none) p [.key "left"] = _ from by simp [follow,edge];rfl)
    have h := (path n).2
    rw [bound _ (by simp)] at h
    contradiction
  intro fuel
  cases eq : (binary false).visit none fuel [[]] with
  | none => rfl
  | some ps => exact False.elim (many (((binary false).terminates none).mp ⟨fuel,ps,eq⟩))

theorem shared :
    let o := some (Value.object (Number := Nat) Object.empty)
    (binary true).visit o 2 [[]] = none ∧
    (binary true).visit o 3 [[]] = some [[],[.key "left"],[.key "right"]] := by
  exact ⟨rfl,rfl⟩

#print axioms finite_binary
#print axioms infinite_binary
#print axioms shared

end Wave.StepWave.Form.Schema
