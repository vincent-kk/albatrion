import Wave.Algebra.Value.ObjectPath.Laws

open Wave.Algebra
open Wave.Algebra.Value (fields)
open Wave.Algebra.Value.ObjectPath

#print axioms fields
#print axioms Wave.Algebra.Value.ObjectPath.read
#print axioms write
#print axioms read_none
#print axioms read_append
#print axioms write_append
#print axioms read_write_prefix
#print axioms read_write
#print axioms parent_after_write
#print axioms write_write
#print axioms write_read_some
#print axioms write_eq_self_iff
#print axioms read_write_of_ne
#print axioms write_comm

namespace Checks.Algebra.Value.ObjectPath

private def empty : Option (Value Nat) := some (.object Object.empty)
private def single (k : String) (x : Option (Value Nat)) : Option (Value Nat) :=
  some (.object (Object.empty.write k x))

-- Both statements compare the entire result, including the parent binding.
theorem createParent :
    write empty ["p", "x"] none = single "p" empty := by
  have clear : (Object.empty : Object String (Value Nat)).write "x" none = Object.empty :=
    Object.write_read Object.empty "x"
  simp only [empty, single, write, fields, Object.read_empty, clear]

theorem keepParent (v : Value Nat) :
    write (single "p" (single "x" (some v))) ["p", "x"] none = single "p" empty := by
  have initial : write empty ["p", "x"] (some v) = single "p" (single "x" (some v)) := rfl
  rw [← initial, write_write, createParent]

-- The target already reads none. Skipping the write would lose its parent.
theorem equalTargetCanChangeRoot :
    read empty ["p", "x"] = none ∧ write empty ["p", "x"] none ≠ empty := by
  refine ⟨rfl, ?_⟩
  rw [createParent]
  intro eq
  have h := congrArg (fun root => read root ["p"]) eq
  simp [Value.ObjectPath.read, empty, single, fields] at h

-- Repeating that write once the parent exists leaves the entire value unchanged.
example : write (single "p" empty) ["p", "x"] none = single "p" empty := by
  apply (write_eq_self_iff _ ["p"] none "x").mpr
  exact ⟨Object.empty, rfl, rfl⟩

-- Null is present, so reading it back suffices even at a deeper path.
example :
    let root := single "p" (single "q" (single "x" (some .null)))
    write root ["p", "q", "x"] (some .null) = root := by
  intro root
  exact write_read_some root _ rfl

example (x : Option (Value Nat)) :
    write (single "p" (some (.number 7))) ["p", "x"] x = single "p" (single "x" x) := by
  simp only [write, single, fields, Object.read_write, Object.write_write]

example (x : Option (Value Nat)) :
    write empty ["p", "q", "x"] x = single "p" (single "q" (single "x" x)) := rfl

-- Siblings commute even when they must create their shared parent.
example (x y : Option (Value Nat)) :
    write (write empty ["p", "x"] x) ["p", "y"] y =
      write (write empty ["p", "y"] y) ["p", "x"] x :=
  write_comm empty ["p"] x y [] [] (i := "x") (j := "y") (by decide)

example (v : Value Nat) :
    let root := single "p" (single "y" (some v))
    read (write root ["p", "x"] none) ["p", "y"] = some v := by
  intro root
  apply (read_write_of_ne root ["p"] none [] [] (i := "x") (j := "y") (by decide)).trans
  simp [root, single, Value.ObjectPath.read, fields]

-- Distinct paths can overlap. Clearing the parent last removes it.
theorem ancestorOrderMatters :
    let childFirst := write (write empty ["p", "x"] none) ["p"] none
    let parentFirst := write (write empty ["p"] none) ["p", "x"] none
    childFirst = empty ∧ parentFirst = single "p" empty ∧ childFirst ≠ parentFirst := by
  intro childFirst parentFirst
  have clear : write empty ["p"] none = empty :=
    (write_eq_self_iff empty [] none "p").mpr ⟨Object.empty, rfl, rfl⟩
  have result : childFirst = empty := by
    unfold childFirst
    rw [createParent]
    change write (write empty ["p"] empty) ["p"] none = empty
    rw [write_write, clear]
  unfold parentFirst
  rw [clear, result]
  exact ⟨rfl, createParent, Ne.symm equalTargetCanChangeRoot.2⟩

#print axioms createParent
#print axioms keepParent
#print axioms equalTargetCanChangeRoot
#print axioms ancestorOrderMatters

end Checks.Algebra.Value.ObjectPath
