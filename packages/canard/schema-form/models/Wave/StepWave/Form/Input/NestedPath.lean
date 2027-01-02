import Wave.StepWave.Form.Input.NestedOriginal
import Wave.StepWave.Form.Input.Partition

namespace Wave.StepWave.Form.NestedPath

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Activity.Extras (Extras)
open Wave.StepWave.Activity.Extras.Nested (Names route)
open NestedOriginal

variable {N : Type} (before now : Names) (rule : Addr → Interpretation N)
    (fallback : Addr → Raw N) (keys : List String)

-- Every object on the route, including the owner, admits keys.
def objects (base : Addr) (ks : List String) :=
  ∀ pre : List String, pre <+: ks → (rule (base ++ pre.map Step.key)).allows .object = true

-- A route through previously active fields. All intermediate objects
-- are present in the proposal, hence no ancestor default can replace them.
theorem owner (ks : List String) (base : Addr) (old v : Raw N) (n : Nat) (o : Extras N)
    (access : objects rule base ks)
    (prior : route before base (ks.map Step.key))
    (obj : (read? v (ks.map Step.key)).join = some (.object o)) :
    let p := ks.map Step.key
    (read? (assemble before now rule fallback keys (n+p.length) base old v) p).join =
      assemble before now rule fallback keys n (base ++ p) (read? old p).join (some (.object o)) := by
  induction ks generalizing base old v with
  | nil =>
    change v = some (.object o) at obj
    simp [read?,obj]
  | cons k ks ih =>
    obtain ⟨was,rest⟩ := prior
    change (before base).has k = true at was
    have present : ∃ data, v = some (.object data) := by
      have absent (ts : List String) : (read? (none : Raw N) (ts.map Step.key)).join = none := by
        induction ts with
        | nil => rfl
        | cons j ts h => exact h
      cases v with
      | none => exact False.elim (by rw [absent] at obj; contradiction)
      | some v =>
        cases v <;> try exact ⟨_,rfl⟩
        all_goals
          change (read? (none : Raw N) (ks.map Step.key)).join = _ at obj
          rw [absent] at obj
          contradiction
    obtain ⟨data,rfl⟩ := present
    simp only [List.map_cons,List.length_cons,← Nat.add_assoc,read?]
    have yes : (rule base).allows .object = true := by simpa using access [] ⟨k::ks,rfl⟩
    have deeper : objects rule (base ++ [.key k]) ks := by
      rintro pre ⟨tail,ht⟩
      simpa using access (k::pre) ⟨tail,by simp [ht]⟩
    rw [key]
    simp only [yes,ite_true]
    simp only [was,Bool.true_or,ite_true,Lifecycle.update]
    have eq := ih (base ++ [.key k]) ((Value.fields old).read k) (data.read k) deeper rest obj
    dsimp only at eq
    rw [List.append_assoc] at eq
    exact eq

theorem terminal (p : Addr) (r v : Raw N) (n : Nat)
    (leaf : ∀ o, v ≠ some (.object o))
    (noKeys : Lifecycle.vacantObject (rule p) v = true → ∀ j, (now p).has j = false)
    (opaqueSlots : ∀ a, v = some (.array a) → ∀ i : Fin a.length,
      before.slot p i.val = false ∧ now.slot p i.val = false) :
    assemble before now rule fallback keys n p r v = v := by
  cases n with
  | zero => rfl
  | succ n =>
    have blocked (o : Extras N) :
        (Lifecycle.vacantObject (rule p) v && Supply.madeAt keys (now p) o) = false := by
      cases h : Lifecycle.vacantObject (rule p) v with
      | false => rfl
      | true => simp [Supply.madeAt,List.any_eq_false,noKeys h]
    cases v with
    | none => simp only [assemble,blocked,Bool.false_eq_true,ite_false]
    | some v =>
      cases v
      case object => exact False.elim (leaf _ rfl)
      case array a =>
        simp only [assemble,blocked,Bool.false_eq_true,ite_false]
        apply congrArg some
        apply congrArg Value.array
        conv => rhs; rw [← Wave.Algebra.Array.ofObject_fields a]
        unfold rowsAt
        apply congrArg (Wave.Algebra.Array.ofObject a.length)
        apply Object.ext
        intro i
        simp [opaqueSlots a rfl i,Wave.Algebra.Array.read]
      all_goals simp only [assemble,blocked,Bool.false_eq_true,ite_false]

theorem at_key (ks : List String) (old v : Raw N) (n : Nat) (o : Extras N)
    (access : objects rule [] ks)
    (prior : route before [] (ks.map Step.key))
    (obj : (read? v (ks.map Step.key)).join = some (.object o)) (k : String) :
    let p := ks.map Step.key
    let q := p ++ [.key k]
    let raw := (read? old q).join
    let selected := Lifecycle.update (rule q) ((before p).has k) ((now p).has k)
      (fallback q) raw (o.read k)
    let result := assemble before now rule fallback keys (n+1+p.length) [] old v
    (read? result q).join =
      if (before p).has k || (now p).has k then
        assemble before now rule fallback keys n q raw selected
      else raw := by
  intro p q raw selected result
  unfold q result
  rw [read_join_append,owner before now rule fallback keys ks [] old v (n+1) o access prior obj,List.nil_append]
  unfold selected raw q
  rw [read_join_append]
  have yes : (rule p).allows .object = true := by simpa [p] using access ks ⟨[],by simp⟩
  have h := key before now rule fallback keys p (read? old p).join o k n
  simp only [yes,ite_true] at h
  exact h

theorem preserved (ks : List String) (old v : Raw N) (n : Nat) (o : Extras N)
    (access : objects rule [] ks)
    (prior : route before [] (ks.map Step.key))
    (obj : (read? v (ks.map Step.key)).join = some (.object o)) (k : String)
    (off : (before (ks.map Step.key)).has k = false)
    (hidden : (now (ks.map Step.key)).has k = false) :
    let p := ks.map Step.key
    let result := assemble before now rule fallback keys (n+1+p.length) [] old v
    ∀ tail, (read? result ((p ++ [.key k]) ++ tail)).join =
      (read? old ((p ++ [.key k]) ++ tail)).join := by
  intro p result tail
  rw [read_join_append,read_join_append old]
  have eq := at_key before now rule fallback keys ks old v n o access prior obj k
  simp only [off,hidden,Bool.false_or,Bool.false_eq_true,ite_false] at eq
  rw [eq]

#print axioms owner
#print axioms terminal
#print axioms at_key
#print axioms preserved
end Wave.StepWave.Form.NestedPath
