import Wave.Schema.Field.Laws

open Wave.Algebra
open Wave.Schema

#print axioms Field.read
#print axioms Field.read_idempotent
#print axioms Field.read_allowed
#print axioms Field.read_after_write
#print axioms Field.read_original_after_write
#print axioms Field.unreadable_after_write

namespace Checks.Schema.Field

-- Test the numeric alternative for booleans and nonempty decimal digit strings.
private def inferNumber : Value Nat → Option (Value Nat)
  | .boolean b => some (.number (if b then 1 else 0))
  | .string s =>
    let cs := s.toList
    if !cs.isEmpty && cs.all Char.isDigit then
      some (.number (cs.foldl (fun n c => n * 10 + (c.toNat - '0'.toNat)) 0))
    else none
  | _ => none

-- Shared with the array insertion checks to use the same field rule.
def numeric : Interpretation Nat where
  allows k := decide (k = .number)
  fallback := inferNumber

private def textOrNumber := numeric.select [.string, .number]

-- The same boolean is stored under either order and can be read three ways.
theorem booleanPriority (b : Bool) (before : Option (Value Nat)) :
    let raw := Value.boolean (Number := Nat) b
    let reversed := numeric.select [.number, .string]
    let after := Value.Path.write before [] (some raw)
    after = some raw ∧
    Field.read reversed after = some (.string (toString b)) ∧
    Field.read textOrNumber after = some (.string (toString b)) ∧
    Field.read numeric after = some (.number (if b then 1 else 0)) ∧
    Field.read (numeric.select [.number, .string, .boolean]) after = some raw :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

-- Both conversions succeed, so reversing their priority would change the result.
example :
    textOrNumber.fallback (.boolean true) = some (.number 1) ∧
    textOrNumber.apply (.boolean true) = some (.string "true") ∧
    textOrNumber.apply (.boolean false) = some (.string "false") :=
  ⟨rfl, rfl, rfl⟩

-- The candidate exists and is also allowed. The original string still wins.
theorem originalBeforeInference :
    let s : Value Nat := .string "123"
    textOrNumber.infer s = some (.number 123) ∧
    Field.read textOrNumber (some s) = some s ∧
    Value.Path.write none [] (some s) = some s :=
  ⟨rfl, rfl, rfl⟩

theorem inferredWrite (before : Option (Value Nat)) :
    let after := Value.Path.write before [] (some (.string "123"))
    after = some (.string "123") ∧
    Field.read numeric after = some (.number 123) ∧
    Field.read textOrNumber after = some (.string "123") :=
  ⟨rfl, rfl, rfl⟩

theorem narrowingAndReplacement :
    let original := Value.Path.write none [] (some (.string "abc"))
    let replaced := Value.Path.write original [] (some (.number 7))
    Field.read numeric original = none ∧
    Field.read textOrNumber original = some (.string "abc") ∧
    Field.read textOrNumber replaced = some (.number 7) :=
  ⟨rfl, rfl, rfl⟩

-- Even two consecutive missing readings can hide a change in storage.
theorem hiddenReplacement :
    let first := Value.Path.write (some (.number 7)) [] (some (.string "abc"))
    let second := Value.Path.write first [] (some (.string "def"))
    first = some (.string "abc") ∧ Field.read numeric first = none ∧
    second = some (.string "def") ∧ Field.read numeric second = none ∧
    Field.read textOrNumber first = some (.string "abc") ∧
    Field.read textOrNumber second = some (.string "def") :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

-- Equal readings under one selection can become distinct when types widen.
theorem sameReadingDifferentStorage :
    let s := some (Value.string "123")
    let n := some (Value.number 123)
    Field.read numeric s = Field.read numeric n ∧
    Field.read textOrNumber s ≠ Field.read textOrNumber n := by
  refine ⟨rfl, ?_⟩
  intro eq
  change some (Value.string "123") = some (Value.number 123) at eq
  cases eq

-- Reading failure and explicit deletion produce different stored trees.
theorem unreadableChild :
    let root := some (Value.object (Number := Nat) Object.empty)
    let path := [Value.Path.Step.key "p", .key "x"]
    let raw := some (Value.string (Number := Nat) "abc")
    let after := Value.Path.write root path raw
    Value.Path.read? after path = some raw ∧
    (Value.Path.read? after path).map (Field.read numeric) = some none ∧
    Value.Path.write after path none = some (.object (Object.empty.write "p" root)) := by
  refine ⟨rfl, rfl, ?_⟩
  have clear : (Object.empty : Object String (Value Nat)).write "x" none = Object.empty :=
    Object.write_read Object.empty "x"
  rw [Value.Path.write_write]
  exact congrArg (fun o => some (Value.object (Object.empty.write "p" (some (.object o))))) clear

-- Neither successful nor failed inference allocates an array position.
example (s : String) :
    Value.Path.write none [.index 0] (some (Value.string (Number := Nat) s)) =
      some (.array (Wave.Algebra.Array.ofObject 0 Object.empty)) := rfl

#print axioms booleanPriority
#print axioms originalBeforeInference
#print axioms inferredWrite
#print axioms narrowingAndReplacement
#print axioms sameReadingDifferentStorage
#print axioms hiddenReplacement
#print axioms unreadableChild

end Checks.Schema.Field
