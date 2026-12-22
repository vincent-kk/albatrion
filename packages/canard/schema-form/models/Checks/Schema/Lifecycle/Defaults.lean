import Wave.Schema.Lifecycle.Defaults.Laws
import Wave.Schema.Branch.Laws
import Checks.Schema.Field

open Wave.Algebra Wave.Schema Wave.Schema.Lifecycle

#print axioms terminal
#print axioms startObject
#print axioms atIndex
#print axioms startArray
#print axioms terminal_readable
#print axioms terminal_own
#print axioms terminal_inherited
#print axioms read_startObject
#print axioms drop_extra_on_entry
#print axioms length_startArray
#print axioms read_startArray
#print axioms startArray_no_inherited

namespace Checks.Schema.Lifecycle.Defaults

private def num (n : Nat) := some (Value.number n)
private def numbers := Checks.Schema.Field.numeric

private def children :=
  (Object.empty.write "k" (some (terminal numbers (num 2)))).write "h"
    (some (terminal numbers none))

private def parent := (Object.empty.write "k" (num 1)).write "h" (num 9)

theorem objectPriority :
    let a := startObject children parent Object.empty
    let b := startObject children parent (Object.empty.write "k" (num 8))
    (a.read "k", a.read "h") = (num 2, num 9) ∧
    (b.read "k", b.read "h") = (num 8, num 9) := ⟨rfl, rfl⟩

theorem independentKeys (extra : Value Nat) :
    let raw := (Object.empty.write "k" (some (.string "abc"))).write "other" (some extra)
    let result := startObject children parent raw
    result.read "k" = num 2 ∧ result.read "h" = num 9 ∧ result.read "other" = some extra :=
  ⟨rfl, rfl, rfl⟩

-- The old 7 would be readable as a number. Only the selector changes:
-- a appears, freezes, then returns. No write supplies a new value for a.
theorem extraCollision (other : Option (Value Nat)) :
    let extras := (Object.empty.write "y" other).write "a" (num 7)
    let remaining := extras.write "a" none
    let enter := fun own =>
      let children := Object.empty.write "a" (some (terminal numbers own))
      startObject children Object.empty remaining
    let a := (enter (num 5)).read "a"
    let frozen := update numbers true false none a a
    let returned := update numbers false true (num 5) frozen frozen
    Field.read numbers (extras.read "a") = num 7 ∧
    remaining = Object.empty.write "y" other ∧
    a = num 5 ∧ (enter none).read "a" = none ∧
    frozen = num 5 ∧ observe numbers false frozen = none ∧ returned = num 5 := by
  intro extras remaining enter a frozen returned
  refine ⟨rfl, ?_, rfl, rfl, rfl, rfl, rfl⟩
  unfold remaining extras
  rw [Object.write_write]
  exact Object.write_read _ "a"

-- These selected object branches have a single numeric child. Resolve its
-- own default before the contribution from the parent. No value means no
-- path write, so an absent parent stays absent and a supplied {} survives.
private def withNumberChild (rule : Interpretation Nat) (key : String)
    (own : Option (Value Nat)) : Entry Nat := fun inherited raw =>
  let parent := start rule true inherited raw
  match terminal numbers own ((Value.fields inherited).read key) ((Value.fields raw).read key) with
  | none => parent
  | some v => Value.Path.write parent [.key key] (some v)

def blank := some (Value.object (Number := Nat) Object.empty)

theorem absentVsEmpty :
    let objects := numbers.select [.object]
    let arrays := numbers.select [.array]
    let empty := some (Value.array (Number := Nat) (Array.ofItems []))
    let objectView := fun raw => Branch.read objects (fun _ => some)
      (withNumberChild objects "x" none none raw)
    let arrayView := fun raw => Branch.read arrays (fun _ => some) (start arrays true none raw)
    objectView none = none ∧ objectView blank = blank ∧
    arrayView none = none ∧ arrayView empty = empty := by
  simp only [Branch.read_identity]
  exact ⟨rfl, rfl, rfl, rfl⟩

theorem childEntryAndDeletion :
    let rule := numbers.select [.number, .object]
    let enter := fun own => withNumberChild rule "x" own none none
    let expected := some (Value.object (Object.empty.write "x" (num 5)))
    enter none = none ∧ enter (num 5) = expected ∧
    Value.Path.write (enter (num 5)) [.key "x"] none = blank ∧
    Value.Path.write (enter none) [.key "x"] none = blank := by
  have h : (Object.empty : Object String (Value Nat)).write "x" none = Object.empty :=
    Object.write_read Object.empty "x"
  refine ⟨rfl, rfl, ?_, ?_⟩
  · change some (Value.object ((Object.empty.write "x" (num 5)).write "x" none)) = blank
    rw [Object.write_write, h]
    rfl
  · exact congrArg (fun o => some (Value.object o)) h

-- At entry, the number-or-object field has no local default. Once the
-- object branch is selected, writing x's default replaces the original.
theorem unreadableParentOnEntry :
    let rule := numbers.select [.number, .object]
    let wider := numbers.select [.number, .object, .string]
    let raw := some (Value.string (Number := Nat) "abc")
    let parent := start rule true none raw
    let written := withNumberChild rule "x" (num 5) none raw
    let expected := some (Value.object (Object.empty.write "x" (num 5)))
    Field.read rule parent = none ∧ Field.read wider parent = raw ∧
    written = expected ∧ Field.read rule written = expected ∧
    Field.read wider written = expected :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

-- Selecting the same branch without a default for x preserves the original.
theorem unreadableParentWithoutDefault :
    let rule := numbers.select [.number, .object]
    let wider := numbers.select [.number, .object, .string]
    let raw := some (Value.string (Number := Nat) "abc")
    let parent := withNumberChild rule "x" none none raw
    parent = raw ∧ Branch.read rule (fun _ => some) parent = none ∧
    Branch.read wider (fun _ => some) parent = raw :=
  ⟨rfl, rfl, rfl⟩

-- In this number-or-object schema, only a numeric reading hides x.
-- Overwrite the whole parent each time. The same declared x remains
-- active across two consecutive selections of the object branch.
theorem repeatedUnionClear :
    let rule := numbers.select [.number, .object]
    let hasX := fun raw => match Field.read rule raw with
      | some (.number _) => false
      | _ => true
    let clear := fun raw =>
      let proposed := update rule true true none raw Input.undefined.overwrite
      let x := update numbers (hasX raw) (hasX proposed) (num 5)
        ((Value.fields raw).read "x") ((Value.fields proposed).read "x")
      match x with
      | none => proposed
      | some v => Value.Path.write proposed [.key "x"] (some v)
    let first := clear (num 7)
    let second := clear first
    let obj := fun n => some (Value.object (Object.empty.write "x" (num n)))
    hasX (num 7) = false ∧ hasX first = true ∧ hasX second = true ∧
    Field.read rule first = obj 5 ∧ second = none ∧ clear second = none ∧
    clear (obj 7) = none :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

-- Each item in this schema is an object with one numeric child.
def row (own : Option (Value Nat)) (_ : Nat) : Entry Nat :=
  withNumberChild (numbers.select [.object]) "qty" own

def item (n : Nat) := some (Value.object (Object.empty.write "qty" (num n)))
def defaults := Array.ofItems [item 1, item 2]

-- Preserve the difference between a vacant position and an object with no qty.
def quantities (a : Wave.Algebra.Array (Value Nat)) :=
  a.items.map fun x => x.map fun v => (Value.fields (some v)).read "qty"

theorem arrayShapes :
    let enter := fun raw => quantities (startArray (row none) defaults raw)
    enter none = [some (num 1), some (num 2)] ∧
    enter (some (Array.ofItems [])) = [] ∧
    enter (some (Array.ofItems [blank])) = [some (num 1)] ∧
    enter (some (Array.ofItems [item 7])) = [some (num 7)] ∧
    enter (some (Array.ofItems [blank, blank, blank])) =
      [some (num 1), some (num 2), some none] :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

theorem nestedPriority :
    quantities (startArray (row (num 5)) defaults none) = [some (num 5), some (num 5)] ∧
    quantities (startArray (row (num 5)) defaults (some (Array.ofItems [item 7, blank]))) =
      [some (num 7), some (num 5)] :=
  ⟨rfl, rfl⟩

#print axioms objectPriority
#print axioms independentKeys
#print axioms extraCollision
#print axioms absentVsEmpty
#print axioms childEntryAndDeletion
#print axioms unreadableParentOnEntry
#print axioms unreadableParentWithoutDefault
#print axioms repeatedUnionClear
#print axioms arrayShapes
#print axioms nestedPriority

end Checks.Schema.Lifecycle.Defaults
