import Wave.Algebra.Value.ObjectPath.Basic
import Wave.Algebra.Object.Laws

namespace Wave.Algebra.Value.ObjectPath

variable {Number : Type} (root : Option (Value Number))
  (path pre rest : List String) (x y : Option (Value Number))

@[simp] theorem read_none : read (none : Option (Value Number)) path = none := by
  induction path with
  | nil => rfl
  | cons k ks ih => exact ih

theorem read_append : read root (pre ++ rest) = read (read root pre) rest := by
  induction pre generalizing root with
  | nil => rfl
  | cons k ks ih => exact ih ((fields root).read k)

/-- A write can be split at any intermediate field. -/
theorem write_append :
    write root (pre ++ rest) x = write root pre (write (read root pre) rest x) := by
  induction pre generalizing root with
  | nil => rfl
  | cons k ks ih => simp only [List.cons_append, write, read, ih]

/-- At any prefix, the result is the remaining write applied to the old reading. -/
theorem read_write_prefix :
    read (write root (pre ++ rest) x) pre = write (read root pre) rest x := by
  induction pre generalizing root with
  | nil => rfl
  | cons k ks ih =>
    simp only [List.cons_append, write, read, fields, Object.read_write, ih]

@[simp] theorem read_write : read (write root path x) path = x := by
  simpa only [List.append_nil, write] using read_write_prefix root path [] x

/-- Every strict prefix holds an object, even when the target was cleared. -/
theorem parent_after_write (k : String) :
    ∃ o, read (write root (pre ++ k :: rest) x) pre = some (.object o) := by
  rw [read_write_prefix]
  exact ⟨_, rfl⟩

@[simp] theorem write_write : write (write root path x) path y = write root path y := by
  induction path generalizing root with
  | nil => rfl
  | cons k ks ih =>
    simp only [write, fields, Object.read_write, ih, Object.write_write]

/-- Reading a present value already witnesses the enclosing objects. -/
theorem write_read_some {v : Value Number} (h : read root path = some v) :
    write root path (some v) = root := by
  induction path generalizing root with
  | nil => exact h.symm
  | cons k ks ih =>
    have child := ih ((fields root).read k) h
    simp only [write, child, Object.write_read]
    rw [read] at h
    unfold fields at h ⊢
    split at h
    · rfl
    · simp at h

/-- For a nonempty path it suffices to inspect the immediate parent and final key. -/
theorem write_eq_self_iff (k : String) :
    write root (pre ++ [k]) x = root ↔
      ∃ o, read root pre = some (.object o) ∧ o.read k = x := by
  constructor
  · intro eq
    obtain ⟨o, hp⟩ := parent_after_write root pre [] x k
    rw [eq] at hp
    have hk := read_write root (pre ++ [k]) x
    rw [eq, read_append, hp] at hk
    exact ⟨o, hp, hk⟩
  · rintro ⟨o, hp, rfl⟩
    rw [write_append, hp]
    simp only [write, fields, Object.write_read]
    exact write_read_some root pre hp

variable (left right : List String) {i j : String}

/-- Paths that take different keys after a common prefix have independent readings. -/
theorem read_write_of_ne (h : j ≠ i) :
    read (write root (pre ++ i :: left) x) (pre ++ j :: right) =
      read root (pre ++ j :: right) := by
  rw [read_append, read_write_prefix, read_append root]
  simp only [write, read, fields, Object.read_write_of_ne _ _ _ h]

theorem write_comm (h : j ≠ i) :
    write (write root (pre ++ i :: left) x) (pre ++ j :: right) y =
      write (write root (pre ++ j :: right) y) (pre ++ i :: left) x := by
  induction pre generalizing root with
  | nil =>
    simp only [List.nil_append, write, fields, Object.read_write_of_ne _ _ _ h,
      Object.read_write_of_ne _ _ _ (Ne.symm h)]
    rw [Object.write_comm _ _ _ _ h]
  | cons k ks ih =>
    simp only [List.cons_append, write, fields, Object.read_write, Object.write_write, ih]

end Wave.Algebra.Value.ObjectPath
