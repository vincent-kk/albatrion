import Wave.Algebra.Value.Path.Laws

namespace Wave.Algebra.Value.Path

variable {Number : Type} (root : Option (Value Number)) (pre left right : List Step)
  (f g : Option (Value Number) → Option (Value Number))

theorem read?_modify_other_key {i j : String} (h : j ≠ i) :
    read? (modify root (pre ++ .key i :: left) f) (pre ++ .key j :: right) =
      read? root (pre ++ .key j :: right) := by
  rw [read?_append, read?_modify_prefix, read?_append]
  cases read? root pre <;> simp [read?, modify, fields, Object.read_write_of_ne _ _ _ h]

theorem read?_modify_other_index {i j : Nat} (h : j ≠ i) :
    read? (modify root (pre ++ .index i :: left) f) (pre ++ .index j :: right) =
      read? root (pre ++ .index j :: right) := by
  rw [read?_append, read?_modify_prefix, read?_append]
  cases read? root pre with
  | none => rfl
  | some v =>
    by_cases hi : i < (positions v).length
    · by_cases hj : j < (positions v).length
      · have ne : (⟨j, hj⟩ : Fin (positions v).length) ≠ ⟨i, hi⟩ :=
          fun eq => h (congrArg Fin.val eq)
        simp [read?, modify, hi, hj, Array.read_write_of_ne _ _ _ ne]
      · simp [read?, modify, hi, hj]
    · simp [read?, modify, hi]
      rfl

theorem modify_keys_comm {i j : String} (h : j ≠ i) :
    modify (modify root (pre ++ .key i :: left) f) (pre ++ .key j :: right) g =
      modify (modify root (pre ++ .key j :: right) g) (pre ++ .key i :: left) f := by
  simp only [modify_append, modify_modify]
  apply congrArg (modify root pre)
  funext v
  simp only [Function.comp_apply, modify, fields, Object.read_write_of_ne _ _ _ h,
    Object.read_write_of_ne _ _ _ (Ne.symm h)]
  rw [Object.write_comm _ _ _ _ h]

private theorem update_comm (a : Array (Value Number)) (i j : Fin a.length) (h : j ≠ i) :
    let l := a.write i (f (a.read i))
    let r := a.write j (g (a.read j))
    l.write j (g (l.read j)) = r.write i (f (r.read i)) := by
  simp only [Array.read_write_of_ne _ _ _ h, Array.read_write_of_ne _ _ _ (Ne.symm h)]
  exact Array.write_comm _ _ _ _ h

private theorem index_comm {i j : Nat} (h : j ≠ i) :
    modify (modify root [.index i] f) [.index j] g =
      modify (modify root [.index j] g) [.index i] f := by
  have eq (k : Nat) (t : Option (Value Number) → Option (Value Number)) :
      modify (some (.array (positions root))) [.index k] t = modify root [.index k] t := rfl
  by_cases hi : i < (positions root).length
  · rw [modify_inside _ _ f _ hi]
    by_cases hj : j < (positions root).length
    · rw [modify_inside root _ g _ hj, modify_inside _ _ g j (by exact hj),
          modify_inside _ _ f i (by exact hi)]
      exact congrArg (fun a => some (Value.array a))
        (update_comm f g (positions root) ⟨i, hi⟩ ⟨j, hj⟩ (fun e => h (congrArg Fin.val e)))
    · rw [modify_outside root _ g _ (Nat.le_of_not_lt hj), eq,
        modify_outside _ _ g j (by exact Nat.le_of_not_lt hj), modify_inside root _ f _ hi]
      rfl
  · rw [modify_outside _ _ f _ (Nat.le_of_not_lt hi), eq,
      modify_outside _ _ f _ (by rw [length_modify_index]; exact Nat.le_of_not_lt hi)]
    simp only [modify, positions_array]

theorem modify_indices_comm {i j : Nat} (h : j ≠ i) :
    modify (modify root (pre ++ .index i :: left) f) (pre ++ .index j :: right) g =
      modify (modify root (pre ++ .index j :: right) g) (pre ++ .index i :: left) f := by
  simp only [modify_append, modify_modify]
  apply congrArg (modify root pre)
  funext v
  exact index_comm v (fun s => modify s left f) (fun s => modify s right g) h

end Wave.Algebra.Value.Path
