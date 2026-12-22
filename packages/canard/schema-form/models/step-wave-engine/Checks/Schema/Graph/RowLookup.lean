import Wave.Schema.Graph.Reading
import Wave.Algebra.Array.Methods.Laws

namespace Wave.Schema.Graph.Reading

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema

variable {N : Type} (rule : List Step → Interpretation N)
  (shown : List Step → Bool) (base : List Step)
  (live : shown base = true) (allowed : (rule base).allows .array = true)
include live allowed

-- Read through the container in the chosen structure. The destination
-- provides the interpretation even if the original came from elsewhere.
theorem row_at (rows : Wave.Algebra.Array (Value N)) (j depth : Nat) (q : List Step) :
    (read? (compose rule shown base (some (.array rows)) (depth+1)) (.index j :: q)).join =
    (read? (compose rule shown (base ++ [.index j]) rows.items[j]?.join depth) q).join := by
  rw [show Step.index j :: q = [Step.index j] ++ q from rfl, read_join_append, one_step]
  have parent : Lifecycle.observe (rule base) (shown base) (some (.array rows)) =
      some (.array rows) := by
    rw [live]
    exact Interpretation.apply_allowed _ _ allowed
  have raw : inputAt rule shown base (some (.array rows)) [.index j] = rows.items[j]?.join := by
    rw [inputAt, parent, inputAt, Wave.Algebra.Array.getElem?_items]
    simp only [read?, positions]
    by_cases h : j < rows.length <;> simp [h]
  rw [raw]

-- A query fixed at the former index and a query moved with the
-- surviving row. On removal the former index can fall out of bounds.
theorem two_paths (rows : Wave.Algebra.Array (Value N)) (j : Fin rows.length)
    (depth : Nat) (q : List Step) :
    let read := fun (a : Wave.Algebra.Array (Value N)) i =>
      (read? (compose rule shown base (some (.array a)) (depth+1)) (.index i :: q)).join
    let atRow := fun i raw =>
      (read? (compose rule shown (base ++ [.index i]) raw depth) q).join
    (∀ i, i < j.val →
      read (rows.remove i) (j.val-1) = atRow (j.val-1) rows.items[j.val]?.join ∧
      read (rows.remove i) j.val = atRow j.val rows.items[j.val+1]?.join) ∧
    (∀ i v, i ≤ j.val →
      read (rows.insert i v) (j.val+1) = atRow (j.val+1) rows.items[j.val]?.join ∧
      read (rows.insert i v) j.val =
        atRow j.val (if i = j.val then v else rows.items[j.val-1]?.join)) := by
  intro read atRow
  have localize (a i) : read a i = atRow i a.items[i]?.join :=
    row_at rule shown base live allowed a i depth q
  constructor
  · intro i h
    rw [localize, localize, Wave.Algebra.Array.getElem?_remove,
      Wave.Algebra.Array.getElem?_remove, ite_eq_right (by omega), ite_eq_right (by omega),
      Nat.sub_add_cancel (by omega)]
    exact ⟨rfl, rfl⟩
  · intro i v h
    rw [localize, localize, Wave.Algebra.Array.getElem?_insert _ _ _ _ (by omega),
      Wave.Algebra.Array.getElem?_insert _ _ _ _ (by omega), ite_eq_right (by omega),
      ite_eq_right (by omega), ite_eq_right (by omega)]
    by_cases equal : i = j.val
    · simp [equal]
    · simp [equal, Ne.symm equal]

-- If the old and new positions have the same interpretation, the
-- entire distinction comes from the two originals. The old row may
-- be vacant. Its right neighbor may be absent altogether.
theorem homogeneous_remove (rows : Wave.Algebra.Array (Value N)) (j : Fin rows.length)
    (i : Nat) (before : i < j.val) (q : List Step) (depth : Nat)
    (sameRules : ∀ p, rule (base ++ [.index (j.val-1)] ++ p) = rule (base ++ [.index j.val] ++ p))
    (sameVisibility : ∀ p, shown (base ++ [.index (j.val-1)] ++ p) =
      shown (base ++ [.index j.val] ++ p)) :
    let read := fun (a : Wave.Algebra.Array (Value N)) k =>
      (read? (compose rule shown base (some (.array a)) (depth+1)) (.index k :: q)).join
    let old := fun k =>
      (read? (compose rule shown (base ++ [.index j.val]) rows.items[k]?.join depth) q).join
    read (rows.remove i) (j.val-1) = read rows j.val ∧
    (read (rows.remove i) j.val = read rows j.val ↔ old (j.val+1) = old j.val) := by
  intro read old
  have eq (d : Nat) (p : List Step) (raw : Option (Value N)) :
      compose rule shown (base ++ [.index (j.val-1)] ++ p) raw d =
        compose rule shown (base ++ [.index j.val] ++ p) raw d := by
    induction d generalizing p raw with
    | zero => rw [compose, compose, sameRules, sameVisibility]
    | succ d ih =>
      rw [compose, compose, sameRules, sameVisibility]
      have sub (k : Step) (v : Value N) := ih (p ++ [k]) (some v)
      simp only [List.append_assoc] at sub ⊢
      simp only [sub]
  obtain ⟨moved, fixed⟩ := (two_paths rule shown base live allowed rows j depth q).1 i before
  have prior : read rows j.val = old j.val := row_at rule shown base live allowed rows j.val depth q
  have atOld := eq depth [] rows.items[j.val]?.join
  simp only [List.append_nil] at atOld
  rw [prior]
  constructor
  · exact moved.trans (congrArg (fun v => (read? v q).join) atOld)
  · change read (rows.remove i) j.val = old (j.val+1) at fixed
    rw [fixed]

#print axioms homogeneous_remove
#print axioms row_at
#print axioms two_paths

end Wave.Schema.Graph.Reading
