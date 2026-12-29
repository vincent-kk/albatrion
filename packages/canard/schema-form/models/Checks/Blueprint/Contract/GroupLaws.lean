import Checks.Blueprint.Contract.Parts

namespace Checks.Blueprint.Contract.Parts

open Wave.Algebra Wave.StepWave.Form Wave.StepWave.Form.Fragments

variable (kinds : Kinds)

-- A selected arm is mandatory. If open arms exist, at least one of
-- them must admit the kind. This includes an unconstrained arm.
theorem groupAllows (arms : List Arm) (k : Value.Kind) :
    (group kinds arms).all (fun d => d.allows kinds k) = true ↔
      (∀ a ∈ arms, a.isOpen = false → ∀ d ∈ a.sites, d.allows kinds k = true) ∧
      ((∃ a ∈ arms, a.isOpen = true) →
        ∃ a ∈ arms, a.isOpen = true ∧ ∀ d ∈ a.sites, d.allows kinds k = true) := by
  have mem : k ∈ Value.Kind.all := by cases k <;> decide
  simp only [group, List.all_eq_true, List.mem_flatMap]
  constructor
  · intro h
    constructor
    · intro a ha closed d hd
      exact h d ⟨a,ha,by simpa [closed]⟩
    · rintro ⟨a,ha,openA⟩
      cases hs : a.sites with
      | nil => exact ⟨a,ha,openA,by simp [hs]⟩
      | cons d ds =>
        have incl := h _ ⟨a,ha,by rw [ite_eq_left openA,hs,List.map_cons]; exact .head _⟩
        simp only [Site.allows, Option.getD_some, List.contains_iff_mem, List.mem_filter,
          mem, true_and, List.any_eq_true, List.all_eq_true] at incl
        obtain ⟨b,⟨hb,ob⟩,ok⟩ := incl
        exact ⟨b,hb,ob,by simpa only [Site.allows,List.contains_iff_mem] using ok⟩
  · rintro ⟨closed,opened⟩ d ⟨a,ha,inA⟩
    cases oa : a.isOpen with
    | false => exact closed a ha oa d (by simpa [oa] using inA)
    | true =>
      rw [ite_eq_left oa] at inA
      obtain ⟨s,_,rfl⟩ := List.mem_map.mp inA
      obtain ⟨b,hb,ob,ok⟩ := opened ⟨a,ha,oa⟩
      simp only [Site.allows, Option.getD_some, List.contains_iff_mem, List.mem_filter,
        mem, true_and, List.any_eq_true, List.all_eq_true]
      exact ⟨b,⟨hb,ob⟩,by simpa only [Site.allows,List.contains_iff_mem] using ok⟩

def source (d : Site) := (d.ptr,d.rank,d.scope)

theorem groupSources (arms : List Arm) :
    (group kinds arms).map source = (arms.flatMap Arm.sites).map source := by
  simp only [group]
  generalize Value.Kind.all.filter _ = ks
  induction arms with
  | nil => rfl
  | cons a rest ih =>
    simp only [List.flatMap_cons,List.map_append,ih]
    cases h : a.isOpen <;> simp [List.map_map,Function.comp_def,source]

-- For any fixed readings, the original selection semantics and arbitrary
-- validation results give exactly the same ordered declaration identities.
theorem sameSites (test : Gate → Bool) (check : Site → Bool) (p : Part) :
    (resolve kinds (some test) p).map source =
      (Fragments.compile (·.all test) check p).sites.map source := by
  induction p using Fragments.Part.rec
    (motive_2 := fun ps => (together kinds (some test) ps).map source =
      ((chain (·.all test) check ps).flatMap Effective.sites).map source)
    (motive_3 := fun bs => ((armsAt kinds (some test) bs).flatMap Arm.sites).map source =
      (shown (·.all test) (options (·.all test) check bs)).map source)
    (motive_4 := fun x => (resolve kinds (some test) x.2).map source =
      (Fragments.compile (·.all test) check x.2).sites.map source)
  · rfl
  · rename_i g a b ha hb
    cases h : g.all test <;> simp [resolve,Fragments.compile,h,ha,hb]
  · rename_i ps ih; exact ih
  · rename_i bs ih; exact (groupSources kinds _).trans ih
  · rename_i bs ih; exact (groupSources kinds _).trans ih
  · rfl
  · rename_i p ps hp ih
    simp only [together,chain,List.flatMap_cons,List.map_append,hp,ih]
  · rfl
  · rename_i x ps hp ih
    obtain ⟨g,p⟩ := x
    change (resolve kinds (some test) p).map source =
      (Fragments.compile (·.all test) check p).sites.map source at hp
    unfold shown at *
    cases h : g.all test <;> simp [armsAt,options,h,List.flatMap_cons,hp,ih]
  · rename_i g p ih; exact ih

#print axioms groupAllows
#print axioms groupSources
#print axioms sameSites

end Checks.Blueprint.Contract.Parts
