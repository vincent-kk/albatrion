import Wave.Algebra.Input.ObjectPath.Laws

open Wave.Algebra
open Wave.Algebra.Input
open Wave.Algebra.Value.ObjectPath

#print axioms nest
#print axioms merge_nest
#print axioms overwrite_nest
#print axioms merge_nest_eq_write_iff
#print axioms merge_nest_undefined
#print axioms merge_nest_comm

namespace Checks.Algebra.Input.ObjectPath

example (base : Option (Value Nat)) :
    (nest ["p", "x"] .undefined).merge base = write base ["p", "x"] none :=
  merge_nest_undefined base _

example (p q : Input Nat) :
    (nest ["p", "y"] q).merge ((nest ["p", "x"] p).merge none) =
      (nest ["p", "x"] p).merge ((nest ["p", "y"] q).merge none) :=
  merge_nest_comm none p ["p"] [] [] q (i := "x") (j := "y") (by decide)

-- Merging {p: {}} preserves x. Replacing p with {} removes x.
theorem emptyObjectAtTarget :
    let root := (nest ["p", "x"] (.number 1)).overwrite
    let blank : Input Nat := .object Object.empty
    (nest ["p"] blank).merge root ≠ write root ["p"] blank.overwrite := by
  intro root blank
  rw [Ne, merge_nest_eq_write_iff]
  intro eq
  have h := congrArg (fun s => (Value.fields s).read "x") eq
  change some (Value.number 1) = (none : Option (Value Nat)) at h
  cases h

#print axioms emptyObjectAtTarget

end Checks.Algebra.Input.ObjectPath
