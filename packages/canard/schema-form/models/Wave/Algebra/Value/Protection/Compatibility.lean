import Wave.Algebra.Value.Protection.Laws

namespace Wave.Algebra.Value.Protection

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Observation
variable {N : Type} (x y : Raw N)

theorem at_key (o : Object String (Value N)) (k : String) :
    (Value.fields (fill (some (.object o)) y)).read k =
      fill (o.read k) ((Value.fields y).read k) :=
  object (fun _ => true) y o k rfl

theorem at_slot (a : Wave.Algebra.Array (Value N)) (i : Fin a.length) :
    child (fill (some (.array a)) y) (.index i.val) =
      fill (a.read i) (child y (.index i.val)) :=
  array (fun _ => true) y a i.val i.isLt rfl

theorem arity (a : Wave.Algebra.Array (Value N)) :
    (positions (fill (some (.array a)) y)).length = a.length :=
  length (fun _ => true) y a rfl

theorem no_growth (a : Wave.Algebra.Array (Value N)) (i : Nat) (out : a.length ≤ i) :
    read? (fill (some (.array a)) y) [.index i] = none :=
  read?_outside _ [] i (by rw [arity]; exact out)

theorem vacant (a : Wave.Algebra.Array (Value N)) (i : Fin a.length)
    (hole : a.read i = none) :
    read? (fill (some (.array a)) y) [.index i.val] = some (child y (.index i.val)) := by
  have yes : i.val < (positions (fill (some (.array a)) y)).length := by
    rw [arity]; exact i.isLt
  have eq := at_slot y a i
  rw [hole] at eq
  change child _ _ = child _ _ at eq
  rw [← eq]
  simp [child, read?, yes]

-- The old fill treats an array as a single binding. The new rule
-- has exactly the old result on array-free protected data, even
-- when the fallback introduces arrays at previously absent paths.
def NoArrays (x : Raw N) : Prop :=
  ∀ p a, (read? x p).join ≠ some (.array a)

theorem compatible (free : NoArrays x) : fill x y = Value.fill x y := by
  apply complete
  intro p
  induction p generalizing x y with
  | nil =>
    cases x with
    | none => rfl
    | some v =>
      rw [fill, top _ _ _ rfl]
      cases v with
      | object o =>
        have h := Value.fill_object y o
        conv => rhs; rw [h]
        rfl
      | array a => exact False.elim (free [] a rfl)
      | _ => rfl
  | cons k p ih =>
    cases x with
    | none => rfl
    | some v =>
      cases v with
      | array a => exact False.elim (free [] a rfl)
      | object o =>
        rw [tail, tail (Value.fill _ _)]
        cases k with
        | key n =>
          have inner : NoArrays (o.read n) := by
            intro q a
            have h := free ([.key n] ++ q) a
            rw [read_join_append] at h
            exact h
          change probe ((Value.fields _).read n) p = probe ((Value.fields _).read n) p
          rw [at_key, Value.read_fill_object, ih _ _ inner]
        | index i =>
          conv => rhs; rw [Value.fill_object y o]
          rfl
      | _ => rfl

theorem changed_slot (n : N) :
    let a := Wave.Algebra.Array.ofItems [none]
    let b := Wave.Algebra.Array.ofItems [some (.number n)]
    fill (some (Value.array a)) (some (.array b)) ≠
      Value.fill (some (.array a)) (some (.array b)) := by
  intro a b same
  have h := congrArg (fun root => child root (.index 0)) same
  contradiction

#print axioms at_key
#print axioms at_slot
#print axioms arity
#print axioms no_growth
#print axioms vacant
#print axioms compatible
#print axioms changed_slot

end Wave.Algebra.Value.Protection
