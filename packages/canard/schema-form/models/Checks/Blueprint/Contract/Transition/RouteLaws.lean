import Wave.StepWave.Engine

namespace Checks.Blueprint.Contract.Transition

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw Change)
open Wave.StepWave.Form.Origin
open Wave.StepWave.Activity.Extras.Nested (Names Data)

variable {N : Type}
open Wave.Algebra.Value.Protection
open Wave.Algebra.Value.Observation (probe)
open Wave.StepWave.Tree.Protection

variable (keys : List String) (r : Raw N) (m : Mask) (p : Addr)
    (known : ∀ k, Step.key k ∈ p → k ∈ keys)
    (hit : support r p = true) (on : m p = true)

include known hit on in
theorem reachable : route keys r m [] = true := by
  induction p generalizing r m with
  | nil =>
    cases r with
    | none => contradiction
    | some v => cases v <;> simp [route,read?,marked,on]
  | cons j p ih =>
    have sub := ih (child r j) (fun q => m (j :: q))
      (fun k h => known k (List.mem_cons_of_mem j h))
      (by rw [← congrFun (shift r j) p]; exact hit) on
    cases r with
    | none => simp [support,Value.Observation.empty] at hit
    | some v =>
      cases j <;> cases v <;> try contradiction
      case key.object k o =>
        simp only [route,read?,List.nil_append,Option.join_some,Option.any_some,marked]
        apply Bool.or_eq_true_iff.mpr ∘ Or.inr
        apply List.any_eq_true.mpr
        refine ⟨k,known k (by simp),?_⟩
        by_cases h : o.has k <;> simp [route,child,read?,Value.fields,Object.read,h] at sub ⊢
        exact sub
      case index.array i a =>
        simp only [route,read?,List.nil_append,Option.join_some,Option.any_some,marked]
        apply Bool.or_eq_true_iff.mpr ∘ Or.inr
        apply List.any_eq_true.mpr
        by_cases lt : i < a.length
        · refine ⟨⟨i,lt⟩,List.mem_finRange _,?_⟩
          by_cases h : a.domain.has ⟨i,lt⟩ <;>
            simp [route,child,read?,positions,lt,Wave.Algebra.Array.read,
              Wave.Algebra.Array.fields,Object.read,h] at sub ⊢
          exact sub
        · simp [route,child,read?,positions,lt] at sub

include known hit on in
theorem projected :
    probe (mix (route keys r m) r none) p = probe r p := by
  induction p generalizing r m with
  | nil =>
    rw [top _ _ _ (reachable keys r m [] known hit on)]
    cases probe r [] <;> rfl
  | cons j p ih =>
    have reach := reachable keys r m (j :: p) known hit on
    have sub : support (child r j) p = true := by rw [← congrFun (shift r j) p]; exact hit
    have allow : admits r j = true := by
      cases h : admits r j with
      | true => rfl
      | false =>
        rw [blocked r j h] at sub
        simp [support,Value.Observation.empty] at sub
    have eq : (fun q => route keys r m (j :: q)) =
        route keys (child r j) (fun q => m (j :: q)) := by
      funext q
      simp only [route,show j :: q = [j] ++ q from rfl,read_join_append,child]
      rfl
    rw [tail,tail r,down _ _ _ _ reach,ite_eq_left allow,eq,
      show child (none : Raw N) j = none from Value.Observation.empty [j]]
    exact ih _ _ (fun k h => known k (List.mem_cons_of_mem j h)) sub on

include known hit on in
theorem protectedLabel (proposal : Raw N) :
    probe (preserve keys r proposal m) p = probe r p := by
  have eq := projected keys r m p known hit on
  exact (Routes.protect _ _ _ p on ((has_label _ _).mpr (by
    rw [eq]; exact (has_label _ _).mp hit))).trans eq

#print axioms reachable
#print axioms projected
#print axioms protectedLabel

end Checks.Blueprint.Contract.Transition
