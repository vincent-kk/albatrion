import Wave.Algebra.Object.Laws

open Wave.Algebra

#print axioms Object.write
#print axioms Object.read_empty
#print axioms Object.isSome_read
#print axioms Object.ext
#print axioms Object.read_ofRead
#print axioms Object.read_overlay
#print axioms Object.overlay_empty
#print axioms Object.overlay_comm_iff
#print axioms Object.overlay_single
#print axioms Object.read_write_at
#print axioms Object.read_write
#print axioms Object.read_write_of_ne
#print axioms Object.write_read
#print axioms Object.write_write
#print axioms Object.write_idempotent
#print axioms Object.write_comm

namespace Checks.Algebra.Object

-- Both premises about distinct keys have concrete instances.
example (o : Object Bool Nat) (x : Option Nat) :
    (o.write true x).read false = o.read false :=
  Object.read_write_of_ne o true x (by decide)

example (o : Object Bool Nat) (x : Option Nat) :
    (o.write true x).write false none = (o.write false none).write true x :=
  Object.write_comm o true x none (by decide)

-- Removing a binding leaves no trace in the object, even at a previously used key.
example (k : String) (x : Option Nat) :
    ((Object.empty : Object String Nat).write k x).write k none = Object.empty := by
  rw [Object.write_write]
  exact Object.write_read Object.empty k

-- A stored none is a value when X itself is optional. Clearing is different.
example : ((Object.empty : Object Nat (Option Nat)).write 0 (some none)).read 0 =
    some none := rfl

-- One overlay can omit, delete and supply three distinct keys.
example :
    let base := (Object.empty.write "x" (some 1)).write "y" (some 2)
    let edits := (Object.empty.write "x" (some none)).write "z" (some (some 3))
    let out := base.overlay edits
    out.read "x" = none ∧ out.read "y" = some 2 ∧ out.read "z" = some 3 :=
  ⟨rfl, rfl, rfl⟩

theorem sameKeyOrderMatters :
    let o : Object Nat Nat := Object.empty
    (o.write 0 (some 1)).write 0 none ≠ (o.write 0 none).write 0 (some 1) := by
  intro o eq
  have h := congrArg (fun a : Object Nat Nat => a.read 0) eq
  simp at h

#print axioms sameKeyOrderMatters

-- Overlap can include a shared deletion, even with unrelated edits.
theorem sharedDeletion (o : Object String Nat) :
    let a := Object.empty.write "x" (some (none : Option Nat))
    let b := a.write "y" (some (some 7))
    (o.overlay a).overlay b = (o.overlay b).overlay a := by
  intro a b
  apply (Object.overlay_comm_iff _ _ _).mpr
  intro k x y ha hb
  by_cases h : k = "x"
  · subst k
    have eq : a.read "x" = b.read "x" := by
      exact (Object.read_write_of_ne a "y" _ (by decide)).symm
    exact Option.some.inj (ha.symm.trans (eq.trans hb))
  · simp [a, Object.read_write_at, h] at ha

theorem deleteAgainstValue (o : Object String Nat) :
    let a := Object.empty.write "x" (some (none : Option Nat))
    let b := Object.empty.write "x" (some (some 7))
    (o.overlay a).overlay b ≠ (o.overlay b).overlay a := by
  intro a b eq
  have impossible := (Object.overlay_comm_iff o a b).mp eq "x" none (some 7) rfl rfl
  cases impossible

#print axioms sharedDeletion
#print axioms deleteAgainstValue

end Checks.Algebra.Object
