import Wave.StepWave.Activity.Extras

namespace Wave.StepWave.Activity.Extras

open Wave.Algebra

variable {N : Type} (x y : Extras N) (f : Object String (Option (Value N)))

-- Preserve the entire parent reading for a fixed family of field readings.
-- The candidate y need not have been obtained by deleting keys from x.
theorem indistinguishable :
    x.overlay f = y.overlay f ↔ clean x f = clean y f := by
  constructor
  · intro eq
    apply Object.ext
    intro k
    have h := congrArg (fun z => z.read k) eq
    simp only [Object.read_overlay] at h
    rw [read_clean,read_clean,← Object.isSome_read]
    cases hit : f.read k with
    | none => rw [hit] at h; exact h
    | some => rfl
  · intro eq
    rw [← (parent x f).1,← (parent y f).1,eq]

-- The residue is a least element under inclusion of bindings.
theorem least :
    (clean x f).overlay f = x.overlay f ∧
    ∀ z : Extras N, z.overlay f = x.overlay f →
      ∀ k v, (clean x f).read k = some v → z.read k = some v := by
  refine ⟨(parent x f).1,?_⟩
  intro z eq k v hit
  have same := (indistinguishable z x f).mp eq
  rw [← same,read_clean] at hit
  split at hit
  · contradiction
  · exact hit

-- Disjoint storage and preserving the parent determine the update uniquely.
theorem unique :
    (y.overlay f = x.overlay f ∧ (∀ k, f.has k = true → y.read k = none)) ↔
      y = clean x f := by
  constructor
  · rintro ⟨same,apart⟩
    rw [← (indistinguishable y x f).mp same]
    apply Object.ext
    intro k
    rw [read_clean]
    split
    · exact apart k (by assumption)
    · rfl
  · rintro rfl
    exact parent _ _

theorem order {S T : Type} (a : Object String S) (b : Object String T) :
    clean (clean x a) b = clean (clean x b) a := by
  apply Object.ext
  intro k
  simp only [read_clean]
  cases a.has k <;> cases b.has k <;> rfl

theorem idempotent {S : Type} (a : Object String S) : clean (clean x a) a = clean x a := by
  apply Object.ext
  intro k
  simp only [read_clean]
  cases a.has k <;> rfl

-- A read of a declared field, including an absent reading, reserves its key.
def bindings (names : Object String Unit) (values : Extras N) : Object String (Option (Value N)) :=
  ⟨names.toDomain,fun k _ => values.read k⟩

theorem parent_read (names : Object String Unit) (k : String) :
    (x.overlay (bindings names y)).read k = if names.has k then y.read k else x.read k := by
  rw [Object.read_overlay]
  cases h : names.has k <;> simp [Object.read,bindings,h]

-- Split an input using the current declarations, before type interpretation.
def fields (names : Object String Unit) (values : Extras N) :=
  Object.empty.overlay (bindings names values)

theorem partition (names : Object String Unit) :
    (clean x names).overlay (bindings names (fields names x)) = x := by
  apply Object.ext
  intro k
  rw [parent_read,read_clean,fields,parent_read]
  cases names.has k <;> rfl

#print axioms indistinguishable
#print axioms least
#print axioms unique
#print axioms order
#print axioms idempotent
#print axioms parent_read
#print axioms partition

end Wave.StepWave.Activity.Extras
