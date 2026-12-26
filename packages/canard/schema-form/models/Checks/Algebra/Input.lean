import Wave.Algebra.Input.Laws
import Wave.Algebra.Array.Methods.Basic

open Wave.Algebra
open Wave.Algebra.Input

#print axioms merge
#print axioms overwrite
#print axioms ofValue
#print axioms merge_object
#print axioms read_merge_object
#print axioms read_merge_omitted
#print axioms read_merge_named
#print axioms read_merge_deleted
#print axioms read_overwrite_object
#print axioms merge_empty
#print axioms merge_single
#print axioms merge_idempotent
#print axioms overwrite_ofValue
#print axioms merge_ofValue_self

namespace Checks.Algebra.Input

private def yOnly : Object String (Value Nat) := Object.empty.write "y" (some (.number 2))
private def xy := yOnly.write "x" (some (.number 1))
private def base : Option (Value Nat) := some (.object xy)
private def blank : Input Nat := .object Object.empty
private def clearX : Input Nat := .object (Object.empty.write "x" (some .undefined))

-- Compare all four complete results, including the unrelated key y.
theorem fourResults :
    blank.overwrite = some (.object Object.empty) ∧
    clearX.overwrite = some (.object Object.empty) ∧
    blank.merge base = base ∧
    clearX.merge base = some (.object yOnly) := by
  refine ⟨?_, ?_, ?_, ?_⟩
  · exact merge_empty none
  · rw [overwrite, clearX, merge_single]
    exact congrArg (fun o => some (Value.object o)) (Object.write_read Object.empty "x")
  · exact merge_empty base
  · rw [clearX, merge_single]
    change some (Value.object (xy.write "x" none)) = _
    rw [xy, Object.write_write]
    exact congrArg (fun o => some (Value.object o)) (Object.write_read yOnly "x")

-- Even for this fixed base no function of the overwritten value recovers merge.
theorem overwriteLosesInformation :
    ¬ ∃ f : Option (Value Nat) → Option (Value Nat), ∀ p : Input Nat,
      f p.overwrite = p.merge base := by
  rintro ⟨f, hf⟩
  obtain ⟨a, b, c, d⟩ := fourResults
  have same := congrArg f (a.trans b.symm)
  rw [hf, hf, c, d] at same
  have h := congrArg (fun s => (Value.fields s).read "x") same
  change some (Value.number 1) = (none : Option (Value Nat)) at h
  cases h

private def underP (p : Input Nat) : Input Nat :=
  .object (Object.empty.write "p" (some p))

private def wrap (x : Option (Value Nat)) : Option (Value Nat) :=
  some (.object (Object.empty.write "p" x))

-- A one-level merge that replaced p would lose y.
theorem nestedResults :
    (underP clearX).merge (wrap base) = wrap (some (.object yOnly)) ∧
    (underP clearX).overwrite = wrap (some (.object Object.empty)) := by
  obtain ⟨_, over, _, merged⟩ := fourResults
  constructor
  · simp only [underP, wrap, merge_single, Value.fields, Object.read_write,
      Object.write_write, merged]
  · rw [overwrite, underP, merge_single]
    change wrap clearX.overwrite = _
    rw [over]

-- Null is stored, undefined clears, and arrays replace the whole previous value.
example : (Input.null.merge base, Input.undefined.merge base) = (some .null, none) := rfl
example (old : Wave.Algebra.Array (Value Nat)) :
    let a := Wave.Algebra.Array.ofItems [none]
    (Input.array a).merge (some (.array old)) = some (.array a) := rfl

#print axioms fourResults
#print axioms overwriteLosesInformation
#print axioms nestedResults

end Checks.Algebra.Input
