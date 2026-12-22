import Wave.Algebra.Value.Path.Basic
import Wave.Algebra.Value.ObjectPath.Laws
import Wave.Algebra.Array.Methods.Laws

namespace Wave.Algebra.Value.Path

variable {Number : Type} (root : Option (Value Number)) (path rest : List Step)
  (f g : Option (Value Number) → Option (Value Number))
  (x y : Option (Value Number)) (a : Array (Value Number)) (i : Nat)

@[simp] theorem positions_array : positions (some (.array a)) = a := rfl

theorem read?_outside (h : (positions root).length ≤ i) :
    read? root (.index i :: rest) = none := by
  simp [read?, Nat.not_lt.mpr h]

theorem modify_outside (h : (positions root).length ≤ i) :
    modify root (.index i :: rest) f = some (.array (positions root)) := by
  simp [modify, Nat.not_lt.mpr h]

@[simp] theorem modify_absent_index :
    modify (none : Option (Value Number)) (.index i :: rest) f =
      some (.array (Array.ofObject 0 Object.empty)) :=
  modify_outside none rest f i (Nat.zero_le i)

theorem modify_inside (h : i < (positions root).length) :
    modify root (.index i :: rest) f =
      some (.array ((positions root).write ⟨i, h⟩
        (modify ((positions root).read ⟨i, h⟩) rest f))) := by
  simp [modify, h]

theorem length_modify_index :
    (positions (modify root (.index i :: rest) f)).length = (positions root).length := by
  simp only [modify, positions_array]
  split <;> rfl

/-- After a push, the old length now selects the newly appended child. -/
theorem modify_pushed :
    modify (some (.array (a.push x))) (.index a.length :: path) f =
      some (.array (a.push (modify x path f))) := by
  have h : a.length < (a.push x).length := by simp
  rw [modify_inside _ _ _ _ h]
  simp only [positions_array, Array.read_push_last, Array.write_push_last]

theorem modify_append :
    modify root (path ++ rest) f = modify root path (fun v => modify v rest f) := by
  induction path generalizing root with
  | nil => rfl
  | cons step tail ih =>
    cases step <;> simp only [List.cons_append, modify, ih]

theorem read?_modify :
    read? (modify root path f) path = (read? root path).map f := by
  induction path generalizing root with
  | nil => rfl
  | cons step tail ih =>
    cases step with
    | key k => simp only [modify, read?, fields, Object.read_write, ih]
    | index j =>
      by_cases h : j < (positions root).length
      · rw [modify_inside root tail f j h]
        simp only [read?, positions_array, Array.length_write, h, dite_true, Array.read_write, ih]
      · have outside := Nat.le_of_not_lt h
        rw [modify_outside root tail f j outside, read?_outside root tail j outside]
        exact read?_outside _ tail j outside

theorem read?_modify_prefix :
    read? (modify root (path ++ rest) f) path =
      (read? root path).map (fun v => modify v rest f) := by
  rw [modify_append, read?_modify]

theorem read?_write (h : read? root path = some y) :
    read? (write root path x) path = some x := by
  rw [write, read?_modify, h]
  rfl

theorem modify_modify :
    modify (modify root path f) path g = modify root path (g ∘ f) := by
  induction path generalizing root with
  | nil => rfl
  | cons step tail ih =>
    cases step with
    | key k => simp only [modify, fields, Object.read_write, ih, Object.write_write]
    | index j =>
      by_cases h : j < (positions root).length
      · rw [modify_inside root tail f j h]
        simp only [modify, positions_array, h, dite_true, Array.length_write, Array.read_write, ih,
          Array.write_write]
      · simp only [modify, positions_array, h, dite_false]

theorem modify_of_no_position (h : read? root path = none) :
    modify root path f = modify root path g := by
  induction path generalizing root with
  | nil => cases h
  | cons step tail ih =>
    cases step with
    | key k =>
      rw [read?] at h
      simp only [modify, ih _ h]
    | index j =>
      by_cases valid : j < (positions root).length
      · simp only [read?, valid, dite_true] at h
        simp only [modify, valid, dite_true, ih _ h]
      · simp only [modify, valid, dite_false]

/-- A missing position is exactly the case where the choice of payload is irrelevant. -/
theorem no_position_iff :
    read? root path = none ↔ ∀ x y, write root path x = write root path y := by
  constructor
  · intro h x y
    exact modify_of_no_position root path _ _ h
  · intro same
    cases h : read? root path with
    | none => rfl
    | some v =>
      have eq := congrArg (fun s => read? s path) (same none (some .null))
      rw [read?_write _ _ _ _ h, read?_write _ _ _ _ h] at eq
      cases eq

theorem read?_absent {v : Value Number} :
    read? (none : Option (Value Number)) path ≠ some (some v) := by
  induction path with
  | nil => simp [read?]
  | cons step tail ih =>
    cases step with
    | key k => exact ih
    | index j => rw [read?_outside none tail j (Nat.zero_le j)]; simp

/-- Splitting a path preserves even the distinction between a missing
    array position and an existing position without a value. -/
theorem read?_append :
    read? root (path ++ rest) = (read? root path).bind (fun v => read? v rest) := by
  induction path generalizing root with
  | nil => rfl
  | cons step tail ih =>
    cases step with
    | key k => exact ih ((fields root).read k)
    | index i =>
      by_cases h : i < (positions root).length <;> simp [read?, h, ih]

/-- Follow a path in two parts when only the value is observed.
    A vacant position and a missing position both have no value. -/
theorem read_join_append :
    (read? root (path ++ rest)).join = (read? (read? root path).join rest).join := by
  rw [read?_append]
  cases read? root path with
  | some v => rfl
  | none =>
    symm
    apply Option.eq_none_iff_forall_ne_some.mpr
    exact fun _ eq => read?_absent rest (Option.join_eq_some_iff.mp eq)

/-- A difference at a fixed path witnesses a difference at every prefix. -/
theorem changed_at_prefix (other : Option (Value Number))
    (changed : (read? root (path ++ rest)).join ≠ (read? other (path ++ rest)).join) :
    (read? root path).join ≠ (read? other path).join := by
  intro same
  apply changed
  rw [read_join_append, read_join_append, same]

theorem modify_present {v : Value Number}
    (h : read? root path = some (some v)) (fixed : f (some v) = some v) :
    modify root path f = root := by
  induction path generalizing root with
  | nil =>
    have hroot : root = some v := Option.some.inj h
    rw [hroot]
    exact fixed
  | cons step tail ih =>
    cases step with
    | key k =>
      rw [read?] at h
      simp only [modify, ih _ h, Object.write_read]
      unfold fields at h ⊢
      split at h
      · rfl
      · exact (read?_absent tail h).elim
    | index j =>
      by_cases valid : j < (positions root).length
      · rw [modify_inside _ _ _ _ valid]
        rw [read?, dite_eq_left valid] at h
        rw [ih _ h, Array.write_read]
        unfold positions at valid ⊢
        split at valid
        · rfl
        · exact (Nat.not_lt_zero _ valid).elim
      · rw [read?_outside _ _ _ (Nat.le_of_not_lt valid)] at h
        contradiction

theorem modify_outside_prefix
    (h : read? root path = some (some (.array a))) (out : a.length ≤ i) :
    modify root (path ++ .index i :: rest) f = root := by
  rw [modify_append]
  exact modify_present _ _ _ h (modify_outside _ _ _ _ out)

theorem write_write :
    write (write root path x) path y = write root path y :=
  modify_modify root path (fun _ => x) (fun _ => y)

theorem read?_keys (keys : List String) :
    read? root (keys.map Step.key) = some (ObjectPath.read root keys) := by
  induction keys generalizing root with
  | nil => rfl
  | cons k ks ih => exact ih ((fields root).read k)

theorem modify_keys (keys : List String) :
    modify root (keys.map Step.key) f =
      ObjectPath.write root keys (f (ObjectPath.read root keys)) := by
  induction keys generalizing root with
  | nil => rfl
  | cons k ks ih => simp only [List.map_cons, modify, ih, ObjectPath.write, ObjectPath.read]

end Wave.Algebra.Value.Path
