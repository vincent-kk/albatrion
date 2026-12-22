import Wave.Algebra.Value.Protection.Nested

namespace Wave.Algebra.Value.Protection

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Observation

variable {N : Type} (o : Object String (Value N)) (k : String) (v : Value N) (y : Raw N)

theorem object_ext (a b : Raw N)
    (left : a = some (.object (Value.fields a)))
    (right : b = some (.object (Value.fields b)))
    (same : ∀ j, (Value.fields a).read j = (Value.fields b).read j) : a = b :=
  left.trans ((congrArg (fun z => some (Value.object z)) (Object.ext same)).trans right.symm)

-- The new child may itself be an arbitrary tree.
theorem add_key (free : o.read k = none) :
    let parent := some (Value.object o)
    let all := some (Value.object (o.write k (some v)))
    let add := fun z => modify z [.key k] (fill (some v))
    add (fill parent y) = fill all y ∧
    fill parent (add y) = fill all y := by
  intro parent all add
  have get (z : Raw N) : Value.fields (add z) = (Value.fields z).write k (fill (some v) ((Value.fields z).read k)) := rfl
  constructor
  · apply object_ext _ _ rfl rfl
    intro j
    unfold parent all
    rw [at_key]
    simp only [get, Object.read_write_at]
    rw [at_key, at_key]
    by_cases h : j = k <;> simp [h,free,fill,mix]
  · apply object_ext _ _ rfl rfl
    intro j
    unfold parent all
    rw [at_key, at_key]
    simp only [get, Object.read_write_at]
    by_cases h : j = k <;> simp [h,free,fill,mix]

-- The two sources of protection can agree now and disagree on exit.
theorem loss_on_exit (free : o.read k = none) :
    let parent := some (Value.object o)
    let all := some (Value.object (o.write k (some v)))
    (∀ z, modify (fill parent z) [.key k] (fill (some v)) =
      modify (fill all z) [.key k] (fill (some v))) ∧
    fill parent none ≠ fill all none := by
  intro parent all
  constructor
  · intro z
    refine (add_key o k v z free).1.trans ?_
    exact (later all z [.key k] v (by simp [all,read?,Value.fields])).symm
  · rw [none_right, none_right]
    intro eq
    have h := congrArg (fun z => (Value.fields z).read k) eq
    simp [parent,all,Value.fields,free] at h

theorem add_slot (a : Wave.Algebra.Array (Value N)) (i : Fin a.length)
    (free : a.read i = none) :
    let parent := some (Value.array a)
    let add := fun z => Value.Path.modify z [.index i.val] (fill (some v))
    child (add (fill parent y)) (.index i.val) = fill (some v) (child y (.index i.val)) ∧
    (child (fill parent (add y)) (.index i.val) = fill (some v) (child y (.index i.val)) ↔
      i.val < (positions y).length) := by
  intro parent add
  constructor
  · unfold child add parent
    rw [read?_modify, vacant y a i free]
    rfl
  · unfold parent
    rw [at_slot, free]
    change child (add y) _ = _ ↔ _
    unfold child add
    rw [read?_modify]
    by_cases h : i.val < (positions y).length
    · simp [read?,h]
    · rw [read?_outside y [] i.val (by omega)]
      simp [none_right,h]

-- An absent slot in the proposal blocks a child-first restoration.
theorem missing_slot (v : Value N) :
    let parent := some (Value.array (Wave.Algebra.Array.ofItems [none]))
    let add := fun z => modify z [.index 0] (fill (some v))
    child (add (fill parent none)) (.index 0) = some v ∧
    child (fill parent (add none)) (.index 0) = none := by
  intro parent add
  rw [none_right]
  constructor
  · unfold child add
    rw [read?_modify]
    exact none_right (some v)
  · rfl

-- A protected array can occur at any depth. Restoring that array
-- establishes the domain on which the new child can be supplied.
theorem nested_slot (x : Raw N) (p : List Step)
    (a : Wave.Algebra.Array (Value N)) (i : Fin a.length)
    (hit : (read? x p).join = some (.array a)) (free : a.read i = none) :
    let q := p ++ [.index i.val]
    read? (modify (fill x y) q (fill (some v))) q =
      some (fill (some v) (read? y q).join) := by
  intro q
  have part := subtree x y p (.array a) hit
  have entered : read? (fill x y) p = some (fill (some (.array a)) (read? y p).join) := by
    cases h : read? (fill x y) p with
    | none => rw [h] at part; contradiction
    | some z => exact congrArg some (by rw [h] at part; exact part)
  unfold q
  rw [read?_modify,read?_append,entered,Option.bind_some, vacant _ a i free,read_join_append y]
  rfl

#print axioms nested_slot
#print axioms object_ext
#print axioms add_key
#print axioms loss_on_exit
#print axioms add_slot
#print axioms missing_slot

end Wave.Algebra.Value.Protection
