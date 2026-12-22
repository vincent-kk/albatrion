import Wave.Schema.Branch.Laws

open Wave.Algebra Wave.Schema
open Wave.Algebra.Value.Path

#print axioms Branch.bindings
#print axioms Branch.read
#print axioms Branch.read_bindings
#print axioms Branch.read_eq_none_iff
#print axioms Branch.read_allowed
#print axioms Branch.read_step
#print axioms Branch.read_vacant
#print axioms Branch.length_read
#print axioms Branch.read_identity

namespace Checks.Schema.Branch

private def direct : Interpretation Nat where
  allows _ := true
  fallback _ := none

private def parent := direct.select [.array, .object]
private def items := direct.select [.number, .string]

private def pair (first : Option (Value Nat)) : Option (Value Nat) :=
  some (.array (Array.ofItems [first, some (.number 7)]))

-- The entire reading is [undefined, 7]. Index 2 has no position at all.
theorem vacant :
    let result := Branch.read parent (fun _ => items.apply) (pair none)
    (positions result).items = [none, some (.number 7)] ∧
    read? result [.index 0] = some none ∧
    read? result [.index 1] = some (some (.number 7)) ∧
    read? result [.index 2] = none :=
  ⟨rfl, rfl, rfl, rfl⟩

-- Permitting null cannot turn a vacant position into a present null.
theorem nullAndVacancy :
    let reader := Branch.read parent (fun _ => direct.apply)
    read? (reader (pair none)) [.index 0] = some none ∧
    read? (reader (pair (some .null))) [.index 0] = some (some .null) ∧
    read? (Branch.read parent (fun _ => items.apply) (pair (some .null))) [.index 0] = some none :=
  ⟨rfl, rfl, rfl⟩

-- A failed reading keeps the index and leaves the original available.
theorem failedChild :
    let source := pair (some (.string "abc"))
    let numbers := direct.select [.number]
    let result := Branch.read parent (fun _ => numbers.apply) source
    (positions result).items = [none, some (.number 7)] ∧
    read? (Branch.read parent (fun _ => items.apply) source) [.index 0] =
      some (some (.string "abc")) :=
  ⟨rfl, rfl⟩

-- A readable child is unreachable through an unreadable parent.
theorem blockedParent :
    let source := some (Value.object (Number := Nat) (Object.empty.write "x" (some (.number 123))))
    read? source [.key "x"] = some (some (.number 123)) ∧
    Branch.read items (fun _ => direct.apply) source = none ∧
    read? (Branch.read items (fun _ => direct.apply) source) [.key "x"] = some none :=
  ⟨rfl, rfl, rfl⟩

-- The conversion is an input to the law. No particular number parser is required.
theorem nested (numbers : Interpretation Nat)
    (h : numbers.apply (.string "123") = some (.number 123)) :
    let source := pair (some (.object (Object.empty.write "x" (some (.string "123")))))
    let result := Branch.read parent
      (fun _ v => Branch.read direct (fun _ => numbers.apply) (some v)) source
    read? result [.index 0, .key "x"] = some (some (.number 123)) ∧
    read? source [.index 0, .key "x"] = some (some (.string "123")) := by
  refine ⟨?_, rfl⟩
  change read? (Branch.read direct (fun _ => numbers.apply)
    (some (.object (Object.empty.write "x" (some (.string "123")))))) [.key "x"] = _
  rw [Branch.read_step]
  change some (numbers.apply (.string "123")) = _
  rw [h]

-- Only x has a field rule. Inspect both keys in the parent's value.
theorem extraProperty (numbers : Interpretation Nat)
    (h : numbers.apply (.string "123") = some (.number 123)) (extra : Value Nat) :
    let o := (Object.empty.write "x" (some (.string "123"))).write "y" (some extra)
    let f : Step → Value Nat → Option (Value Nat) :=
      fun | .key "x" => numbers.apply | _ => some
    let result := Branch.read parent f (some (.object o))
    (Value.fields result).read "x" = some (.number 123) ∧
    (Value.fields result).read "y" = some extra := by
  intro o f result
  have fields : Value.fields result = Branch.bindings o (fun k => f (.key k)) := rfl
  rw [fields, Branch.read_bindings, Branch.read_bindings]
  exact ⟨h, rfl⟩

-- A parent can hold extra data apart from its fields. Only the fields
-- supply inputs to the child reader, including when a reading fails.
theorem separateExtras {N : Type} (extras : Object String (Value N))
    (fields : Object String (Option (Value N)))
    (child : String → Value N → Option (Value N)) :
    let readings : Object String (Option (Value N)) :=
      ⟨fields.toDomain, fun k h => (fields.value k h).bind (child k)⟩
    extras.overlay readings =
      Branch.bindings (extras.overlay fields) (fun k => if fields.has k then child k else some) := by
  intro readings
  apply Object.ext
  intro k
  rw [Object.read_overlay, Branch.read_bindings, Object.read_overlay]
  cases h : fields.has k <;> simp [readings, Object.read, h]

-- Only the parent's extra data changes. A field reading of some none
-- still marks a field, even though its value is absent from the result.
theorem extraChange {N : Type} (before after : Object String (Value N))
    (readings : Object String (Option (Value N))) (key : String)
    (extra : readings.read key = none) (changed : before.read key ≠ after.read key) :
    before.overlay readings ≠ after.overlay readings ∧
    ∀ k v, readings.read k = some v →
      (before.overlay readings).read k = v ∧ (after.overlay readings).read k = v := by
  constructor
  · intro same
    apply changed
    simpa [extra] using congrArg (fun o => o.read key) same
  · intro k v h
    simp [h]

example :
    let extras (s : String) := Object.empty.write "y" (some (Value.string (Number := Nat) s))
    let fields := Object.empty.write "x" (some (some (Value.number 123)))
    let before := (extras "007").overlay fields
    let after := (extras "008").overlay fields
    before ≠ after ∧ before.read "x" = some (.number 123) ∧ after.read "x" = some (.number 123) := by
  intro extras fields before after
  have changed : (extras "007").read "y" ≠ (extras "008").read "y" := by
    change some (Value.string (Number := Nat) "007") ≠ some (.string "008")
    simp
  have result := extraChange _ _ fields "y" rfl changed
  exact ⟨result.1, result.2 "x" _ rfl⟩

#print axioms extraChange
#print axioms separateExtras
#print axioms extraProperty
#print axioms vacant
#print axioms nullAndVacancy
#print axioms failedChild
#print axioms blockedParent
#print axioms nested

end Checks.Schema.Branch
