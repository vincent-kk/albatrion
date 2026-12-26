import Wave.Schema.Graph.Discriminator
import Wave.Schema.Declarations.ReadingOrder
import Wave.StepWave.Form.Structure.Fragments

namespace Wave.StepWave.Form.TagSelection

open Wave.Algebra Wave.Schema
open Wave.Schema.Graph
open Wave.Schema.Declarations (joint)
open Wave.StepWave.Form.Fragments

variable {N D : Type} (base : Interpretation N) (allow : D → Value.Kind → Bool)
    (raw : Option (Value N)) (common ds : List D)

-- An address-only host contributes no restriction. No common type
-- yields the supplied value, including its original kind.
theorem unrestricted : Wave.Schema.Field.read (joint base allow []) raw = raw := by
  cases raw with
  | none => rfl
  | some v => exact (Wave.Schema.Declarations.accepts base allow [] v).mpr (by simp)

theorem stable (choose : Option (Value N) → D → Bool)
    (admits : ∀ v d, d ∈ ds → choose (some v) d = true → allow d v.kind = true) :
    let read := fun parts => Wave.Schema.Field.read (joint base allow parts) raw
    let selected := ds.filter (choose (read common))
    read (common ++ selected) = read common ∧
    ds.filter (choose (read (common ++ selected))) = selected := by
  intro read selected
  have keep : read (common ++ selected) = read common := by
    apply (Wave.Schema.Declarations.ReadingOrder.host base allow raw common selected).mpr
    intro v hv d hd
    obtain ⟨mem,h⟩ := List.mem_filter.mp hd
    change read common = some v at hv
    rw [hv] at h
    exact admits v d mem h
  exact ⟨keep,by rw [keep]⟩

variable (matchesTag check : D → Bool)

-- One site per alternative, with an independent validation result.
-- An enclosing object's common sites remain outside these alternatives.
def optionsFor (ds : List D) : List (D × Part D D) := ds.map fun d => (d,.site d)

theorem choices :
    let bs := optionsFor ds
    let sites := ds.filter matchesTag
    let wins := (ds.filter check).length
    compile matchesTag check (.oneOf bs) = ⟨decide (wins = 1),sites⟩ ∧
    compile matchesTag check (.anyOf bs) = ⟨decide (0 < wins),sites⟩ := by
  have eq :
      let os := options matchesTag check (optionsFor ds)
      (os.filter (fun x => x.2.valid)).length = (ds.filter check).length ∧
        os.flatMap (fun x => if matchesTag x.1 then x.2.sites else []) = ds.filter matchesTag := by
    induction ds with
    | nil => exact ⟨rfl,rfl⟩
    | cons d ds ih =>
      simp only [optionsFor,List.map_cons,options,compile,List.filter_cons,List.flatMap_cons] at ih ⊢
      cases matchesTag d <;> cases check d <;> simp [ih]
  simp only [compile,branches,eq.1,eq.2,ite_true,Bool.false_eq_true,ite_false,and_self]

theorem unknown (miss : ds.filter matchesTag = [])
    (necessary : ∀ d ∈ ds, check d = true → matchesTag d = true) :
    compile matchesTag check (.oneOf (optionsFor ds)) = ⟨false,[]⟩ ∧
    compile matchesTag check (.anyOf (optionsFor ds)) = ⟨false,[]⟩ := by
  have bound := (Discriminator.count ds matchesTag check necessary).1
  rw [miss,List.length_nil] at bound
  simp only [(choices ds matchesTag check).1,(choices ds matchesTag check).2,
    miss,Nat.eq_zero_of_le_zero bound]
  exact ⟨rfl,rfl⟩

theorem display_independent (other : D → Bool) :
    (compile matchesTag check (.oneOf (optionsFor ds))).valid =
      (compile other check (.oneOf (optionsFor ds))).valid ∧
    ((compile matchesTag check (.oneOf (optionsFor ds))).sites =
      (compile other check (.oneOf (optionsFor ds))).sites ↔
        ds.filter matchesTag = ds.filter other) := by
  rw [(choices ds matchesTag check).1,(choices ds other check).1]
  exact ⟨rfl,Iff.rfl⟩

-- With exactly the tag fixed, a branch may still be missing user input.
-- Which sites could pass after filling the remaining fields?
theorem possible {R : Type} (valid : D → R → Prop)
    (required : ∀ d ∈ ds, ∀ r, valid d r → matchesTag d = true)
    (feasible : ∀ d ∈ ds, matchesTag d = true → ∃ r, valid d r)
    (d : D) :
    d ∈ (compile matchesTag check (.oneOf (optionsFor ds))).sites ↔
      d ∈ ds ∧ ∃ r, valid d r := by
  rw [(choices ds matchesTag check).1]
  change d ∈ ds.filter matchesTag ↔ _
  rw [List.mem_filter]
  exact and_congr_right fun mem => ⟨feasible d mem,fun ⟨r,h⟩ => required d mem r h⟩

#print axioms unrestricted
#print axioms stable
#print axioms choices
#print axioms unknown
#print axioms display_independent
#print axioms possible

end Wave.StepWave.Form.TagSelection
