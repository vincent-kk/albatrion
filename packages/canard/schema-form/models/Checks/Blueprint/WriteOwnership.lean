import Wave.StepWave.Engine

namespace Checks.Blueprint.WriteOwnership

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Activity.Extras
open Wave.StepWave.Tree (Raw Addr)

variable {N : Type}

-- Split only the incoming object, never an entire stored tree with
-- dormant field originals. The command is already authorized.
theorem single (names : Ownership.Keys) (o : Extras N) (k : String) (v : Raw N) :
    (fields names (o.write k v),clean (o.write k v) names) =
      if names.has k then ((fields names o).write k v,clean o names)
      else (fields names o,(clean o names).write k v) := by
  cases active : names.has k <;> simp only [Bool.false_eq_true,ite_false,ite_true]
  all_goals apply Prod.ext <;> apply Object.ext <;> intro j
  all_goals
    by_cases eq : j = k
    · subst j
      simp only [fields,parent_read,read_clean,active,Object.read_write,
        Bool.false_eq_true,ite_false,ite_true]
    · simp only [fields,parent_read,read_clean,Object.read_write_of_ne _ _ _ eq]

-- The two projections of every incoming replacement agree after
-- folding an arbitrary suffix of typed child writes into its payload.
theorem replacement (names : Nested.Names) (root parent : Raw N)
    (p : Addr) (before after : List (Addr × Raw N)) :
    let split := fun r => (Partition.strip names [] r,Partition.extra names r)
    let put := fun r (w : Addr × Raw N) => write r (p ++ w.1) w.2
    split ((before ++ ([],parent) :: after).foldl put root) =
      split (write root p (after.foldl (fun r w => write r w.1 w.2) parent)) := by
  intro split put
  exact congrArg split (Ordered.last_parent root p parent before after)

-- A key in the parent data cannot populate the incoming field original.
theorem collision (names next : Ownership.Keys) (o : Extras N) (k : String) (v : Raw N)
    (free : names.has k = false) (owned : next.has k = true) :
    (fields names (o.write k v)).read k = none ∧
    (clean (o.write k v) names).read k = v ∧
    (clean (clean (o.write k v) names) next).read k = none := by
  simp only [fields,parent_read,read_clean,free,owned,Object.read_write,
    Bool.false_eq_true,ite_false,ite_true]
  simp

-- When an owner is replaced the projected key and slot come from its
-- payload, even if the old owner had no extra or a different value.
theorem incoming (names : Nested.Names) (root v : Raw N) (xs : Nested.Data N)
    (p : Addr) (on : Partition.inside names [] p = true)
    (present : (read? root p).isSome = true) (k : String) (i : Nat)
    (key : (names p).has k = false) (slot : names.slot p i = false) :
    let out := (Partition.put names (root,xs) (p,v)).2
    (out p).read k = (Value.fields v).read k ∧
    out.slot p i = (read? v [.index i]).join := by
  have same (b : Bool) : Partition.keeps p p b = false := by
    clear on present key slot
    induction p with
    | nil => rfl
    | cons j q ih => cases j <;> simp [Partition.keeps,ih]
  obtain ⟨z,h⟩ := Option.isSome_iff_exists.mp present
  have written := read?_write root p v z h
  simp [Partition.field _ _ _ _ _ on,Partition.replace,same,Partition.extra,Nested.prune,
    on,read_join_append,written,read_clean,key,slot]

def terminal : Nested.Names := ⟨fun _ => Object.empty,fun _ _ => false⟩

-- Given one payload, changing which paths own its parts is lossless
-- at sufficient depth. Either assignment may be terminal. This does
-- not select the payload from live fields, frozen originals or extras.
theorem repartition (before after : Nested.Names) (r : Raw N) :
    ∃ depth, ∀ n, depth ≤ n →
      let x := Nested.view before (Partition.extra before r) [] (Partition.strip before [] r) n
      Nested.view after (Partition.extra after x) [] (Partition.strip after [] x) n = r := by
  obtain ⟨a,ha⟩ := Partition.roundtrip before r
  obtain ⟨b,hb⟩ := Partition.roundtrip after r
  refine ⟨max a b, fun n h => ?_⟩
  dsimp only
  rw [ha n (by omega), hb n (by omega)]

-- An out-of-range index still constructs an empty array. Returning to
-- an object in the next write cannot bring back the original extra.
theorem changedKind (o : Extras N) (v : Raw N) :
    let start := (some (Value.object (Object.empty : Extras N)),
      {Nested.Data.empty with keys := fun _ => o})
    let a := Partition.put terminal start ([.index 0],v)
    let b := Partition.put terminal a ([.key "b"],v)
    (b.2 []).read "z" = none := by
  rfl

#print axioms repartition
#print axioms changedKind
#print axioms incoming
#print axioms single
#print axioms replacement
#print axioms collision

end Checks.Blueprint.WriteOwnership
