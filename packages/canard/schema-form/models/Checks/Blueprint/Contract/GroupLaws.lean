import Checks.Blueprint.Contract.Parts

namespace Checks.Blueprint.Contract.Parts

open Wave.Algebra Wave.StepWave.Form Wave.StepWave.Form.Fragments

variable (kinds : Kinds)

-- Nested unions can only restrict the kinds of edges at this occurrence.
theorem carries_widen (d : Site) (accepted containers : List Value.Kind) (k : Value.Kind) :
    (d.widen accepted containers).carries k = true ↔
      k ∈ containers ∧ d.carries k = true := by
  simp [Site.widen,Site.carries]

#print axioms carries_widen

-- Only a group without selectors requires an open witness.
theorem groupAllows (selective : Bool) (arms : List Arm) (k : Value.Kind) :
    (group kinds selective arms).all (fun d => d.allows kinds k) = true ↔
      (∀ a ∈ arms, a.isOpen = false → ∀ d ∈ a.sites, d.allows kinds k = true) ∧
      (selective = false → (∃ a ∈ arms, a.isOpen = true) →
        ∃ a ∈ arms, a.isOpen = true ∧ ∀ d ∈ a.sites, d.allows kinds k = true) := by
  have mem : k ∈ Value.Kind.all := by cases k <;> decide
  simp only [group, List.all_eq_true, List.mem_flatMap]
  constructor
  · intro h
    constructor
    · intro a ha closed d hd
      exact h d ⟨a,ha,by simpa [closed]⟩
    · rintro rfl ⟨a,ha,openA⟩
      cases hs : a.sites with
      | nil => exact ⟨a,ha,openA,by simp [hs]⟩
      | cons d ds =>
        have incl := h _ ⟨a,ha,by rw [ite_eq_left openA,hs,List.map_cons]; exact .head _⟩
        simp only [Bool.false_eq_true, ite_false, Site.allows, Site.widen, Option.map_some, Option.getD_some,
          List.contains_iff_mem, List.mem_filter, mem, true_and, List.any_eq_true,
          Bool.and_eq_true, List.all_eq_true] at incl
        obtain ⟨b,hb,ob,ok⟩ := incl
        exact ⟨b,hb,ob,by simpa only [Site.allows,List.contains_iff_mem] using ok⟩
  · rintro ⟨closed,opened⟩ d ⟨a,ha,inA⟩
    cases oa : a.isOpen with
    | false => exact closed a ha oa d (by simpa [oa] using inA)
    | true =>
      rw [ite_eq_left oa] at inA
      obtain ⟨s,_,rfl⟩ := List.mem_map.mp inA
      cases selective with
      | true => simp [Site.allows,Site.widen,mem]
      | false =>
        obtain ⟨b,hb,ob,ok⟩ := opened rfl ⟨a,ha,oa⟩
        simp only [Bool.false_eq_true, ite_false, Site.allows, Site.widen, Option.map_some, Option.getD_some,
          List.contains_iff_mem, List.mem_filter, mem, true_and, List.any_eq_true,
          Bool.and_eq_true, List.all_eq_true]
        exact ⟨b,hb,ob,by simpa only [Site.allows,List.contains_iff_mem] using ok⟩

-- At this address only selected arms can narrow a selective group.
-- In particular the initial reading (no sample) admits every kind here.
theorem selectedOnly (bs : List (Option Gate × Part)) (sample : Option (Gate → Bool))
    (selective : bs.any (·.1.isSome) = true) (k : Value.Kind) :
    (group kinds (bs.any (·.1.isSome)) (armsAt kinds sample bs)).all
      (fun d => d.allows kinds k) = true ↔
      ∀ b ∈ bs, ∀ g, b.1 = some g → sample.any (· g) = true →
        ∀ d ∈ resolve kinds sample b.2, d.allows kinds k = true := by
  rw [selective, groupAllows]
  simp only [Bool.true_eq_false, false_implies, and_true]
  clear selective
  induction bs with
  | nil => simp [armsAt]
  | cons b bs ih =>
    obtain ⟨_|g,p⟩ := b
    · simpa [armsAt] using ih
    · cases hit : sample.any (· g) <;> simp [armsAt,hit,ih]

theorem firstUnrestricted (bs : List (Option Gate × Part))
    (selective : bs.any (·.1.isSome) = true) (k : Value.Kind) :
    (resolve kinds none (.oneOf bs)).all (fun d => d.allows kinds k) = true ∧
    (resolve kinds none (.anyOf bs)).all (fun d => d.allows kinds k) = true := by
  simp only [resolve, selectedOnly kinds bs none selective k]
  simp

def source (d : Site) := (d.ptr,d.rank,d.scope)

-- For a child edge, preserve order and multiplicity. An open arm can
-- contribute only when its own effective types admit this container.
theorem childSources (selective : Bool) (arms : List Arm) (k : Value.Kind)
    (container : k = .object ∨ k = .array) :
    ((group kinds selective arms).filter (·.carries k)).map source =
      arms.flatMap fun a =>
        if a.isOpen && !a.sites.all (fun d => d.allows kinds k) then []
        else (a.sites.filter (·.carries k)).map source := by
  have mem : k ∈ [Value.Kind.object,.array] := by simp [container]
  simp only [group,List.filter_flatMap,List.map_flatMap]
  apply congrArg (fun f => arms.flatMap f)
  funext a
  cases h : a.isOpen
  · simp
  cases ok : a.sites.all (fun d => d.allows kinds k) <;>
    simp [List.filter_map,List.map_map,Function.comp_def,Site.widen,Site.carries,source,mem,ok]
  all_goals rfl

#print axioms childSources

theorem groupSources (selective : Bool) (arms : List Arm) :
    (group kinds selective arms).map source = (arms.flatMap Arm.sites).map source := by
  simp only [group]
  generalize (if selective then Value.Kind.all else Value.Kind.all.filter _) = ks
  induction arms with
  | nil => rfl
  | cons a rest ih =>
    simp only [List.flatMap_cons,List.map_append,ih]
    cases h : a.isOpen <;> simp [List.map_map,Function.comp_def,source,Site.widen]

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
  · rename_i bs ih; exact (groupSources kinds _ _).trans ih
  · rename_i bs ih; exact (groupSources kinds _ _).trans ih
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
#print axioms selectedOnly
#print axioms firstUnrestricted
#print axioms groupSources
#print axioms sameSites

end Checks.Blueprint.Contract.Parts
