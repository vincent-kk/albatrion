import Wave.Algebra.Object.Basic

namespace Wave.Algebra.Object

variable {K : Type u} {X : Type v}

@[simp] theorem read_empty (k : K) : (empty : Object K X).read k = none := rfl

@[simp] theorem isSome_read (o : Object K X) (k : K) :
    (o.read k).isSome = o.has k := by
  unfold read
  split <;> simp_all

/-- Objects are equal when every key gives the same reading. -/
@[ext] theorem ext {a b : Object K X} (h : ∀ k, a.read k = b.read k) : a = b := by
  have e : a.has = b.has := by
    funext k
    rw [← isSome_read, ← isSome_read, h]
  obtain ⟨⟨s, _⟩, f⟩ := a
  obtain ⟨⟨t, _⟩, g⟩ := b
  change s = t at e
  subst t
  have eq : f = g := by
    funext k hk
    change s k = true at hk
    simpa [read, hk] using h k
  rw [eq]

@[simp] theorem read_ofRead (f : K → Option X) (finite) (k : K) :
    (ofRead f finite).read k = f k := by
  have unpack (v : Option X) :
      (if h : v.isSome then some (v.get h) else none) = v := by
    cases v <;> rfl
  exact unpack (f k)

@[simp] theorem read_overlay (o : Object K X) (changes : Object K (Option X)) (k : K) :
    (o.overlay changes).read k = (changes.read k).getD (o.read k) := by
  rw [overlay, read_ofRead]

@[simp] theorem overlay_empty (o : Object K X) : o.overlay empty = o := by
  apply ext
  intro k
  simp

/-- Order is immaterial exactly when all jointly specified keys agree.
    Clearing a key counts as a specification. Omitting it does not. -/
theorem overlay_comm_iff (o : Object K X) (a b : Object K (Option X)) :
    (o.overlay a).overlay b = (o.overlay b).overlay a ↔
      ∀ k x y, a.read k = some x → b.read k = some y → x = y := by
  constructor
  · intro eq k x y ha hb
    have atKey := congrArg (fun obj => obj.read k) eq.symm
    simpa only [read_overlay, ha, hb, Option.getD_some] using atKey
  · intro agree
    apply ext
    intro k
    simp only [read_overlay]
    cases ha : a.read k with
    | none => rfl
    | some x =>
      cases hb : b.read k with
      | none => rfl
      | some y => exact (agree k x y ha hb).symm

variable [DecidableEq K] (o : Object K X) (k : K) (x : Option X)

theorem read_write_at (j : K) :
    (o.write k x).read j = if j = k then x else o.read j := by
  rw [write, read_ofRead]

theorem overlay_single : o.overlay (empty.write k (some x)) = o.write k x := by
  apply ext
  intro j
  simp only [read_overlay, read_write_at, read_empty]
  split <;> rfl

@[simp] theorem read_write : (o.write k x).read k = x := by
  rw [read_write_at, ite_eq_left rfl]

theorem read_write_of_ne {j : K} (h : j ≠ k) :
    (o.write k x).read j = o.read j := by
  rw [read_write_at, ite_eq_right h]

@[simp] theorem write_read : o.write k (o.read k) = o := by
  apply ext
  intro j
  rw [read_write_at]
  split
  · subst j
    rfl
  · rfl

@[simp] theorem write_write (y : Option X) : (o.write k x).write k y = o.write k y := by
  apply ext
  intro j
  simp only [read_write_at]
  split <;> rfl

theorem write_idempotent : (o.write k x).write k x = o.write k x :=
  write_write o k x x

theorem write_comm {j : K} (y : Option X) (h : j ≠ k) :
    (o.write k x).write j y = (o.write j y).write k x := by
  apply ext
  intro i
  simp only [read_write_at]
  by_cases hi : i = j
  · subst i
    simp [h]
  · simp [hi]

end Wave.Algebra.Object
