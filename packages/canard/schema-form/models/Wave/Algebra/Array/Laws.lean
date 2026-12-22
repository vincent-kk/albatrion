import Wave.Algebra.Array.Basic
import Wave.Algebra.Object.Laws

namespace Wave.Algebra.Array

variable {X : Type v} (a : Array X)

-- At a fixed length the array and the object carry exactly the same data.
@[simp] theorem fields_ofObject (n : Nat) (o : Object (Fin n) X) :
    (ofObject n o).fields = o := rfl

@[simp] theorem ofObject_fields : ofObject a.length a.fields = a := rfl

/-- Equal lengths let us compare the same key on both sides. -/
theorem ext {a b : Array X} (len : a.length = b.length)
    (h : ∀ k, a.read k = b.read (k.cast len)) : a = b := by
  obtain ⟨n, domain, values⟩ := a
  obtain ⟨m, domain', values'⟩ := b
  change n = m at len
  subst m
  exact congrArg (ofObject n) (Object.ext h)

variable (k : Fin a.length) (x : Option X)

@[simp] theorem length_write : (a.write k x).length = a.length := rfl

@[simp] theorem read_write : (a.write k x).read k = x :=
  Object.read_write a.fields k x

theorem read_write_of_ne {j : Fin a.length} (h : j ≠ k) :
    (a.write k x).read j = a.read j :=
  Object.read_write_of_ne a.fields k x h

@[simp] theorem write_read : a.write k (a.read k) = a :=
  congrArg (ofObject a.length) (Object.write_read a.fields k)

@[simp] theorem write_write (y : Option X) : (a.write k x).write k y = a.write k y :=
  congrArg (ofObject a.length) (Object.write_write a.fields k x y)

theorem write_idempotent : (a.write k x).write k x = a.write k x :=
  write_write a k x x

theorem write_comm {j : Fin a.length} (y : Option X) (h : j ≠ k) :
    (a.write k x).write j y = (a.write j y).write k x :=
  congrArg (ofObject a.length) (Object.write_comm a.fields k x y h)

end Wave.Algebra.Array
