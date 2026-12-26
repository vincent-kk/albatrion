import Wave.Schema.Lifecycle.Reset.Laws
import Wave.Schema.Lifecycle.Laws
import Checks.Schema.Field

open Wave.Algebra Wave.Schema.Lifecycle

#print axioms Form.beginWith
#print axioms Form.change
#print axioms Form.reset
#print axioms Form.reset_change
#print axioms Form.reset_idempotent
#print axioms Form.reset_after_changes
#print axioms Form.current_insufficient

namespace Checks.Schema.Lifecycle.Reset

private def num (n : Nat) := some (Value.number n)
private def numeric := Checks.Schema.Field.numeric

private def x (n : Nat) := some (Value.object (Object.empty.write "x" (num n)))
private def buildX (raw : Option (Value Nat)) := (Value.fields raw).read "x"

theorem newBaseline :
    let s := Form.beginWith buildX (x 1)
    let t := Form.beginWith buildX (x 2)
    let u := t.change (fun _ => num 3)
    s.current = num 1 ∧ t.current = num 2 ∧ u.current = num 3 ∧
    u.initial = x 2 ∧ Form.reset buildX u = t :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

-- The controlling key is read from the same original at each initialization.
private def build (raw : Option (Value Nat)) :=
  let o := Value.fields raw
  let active := match o.read "on" with
    | some (.boolean b) => b
    | _ => false
  (active, start numeric active (num 5) (o.read "p"))

private def toggle (b : Bool) (s : Bool × Option (Value Nat)) :=
  (b, update numeric s.1 b (num 5) s.2 s.2)

private def write (n : Nat) (s : Bool × Option (Value Nat)) :=
  (s.1, update numeric s.1 s.1 (num 5) s.2 (num n))

theorem frozenReset :
    let raw := some (Value.object
      ((Object.empty.write "on" (some (.boolean false))).write "p" (num 7)))
    let first := Form.beginWith build raw
    let on := first.change (toggle true)
    let changed := (on.change (write 9)).change (toggle false)
    let restored := Form.reset build changed
    first.current = (false, num 7) ∧
    observe numeric first.current.1 first.current.2 = none ∧
    on.current = (true, num 7) ∧ changed.current = (false, num 9) ∧
    restored.current = (false, num 7) ∧
    (restored.change (toggle true)).current = (true, num 7) :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

-- A field can reappear without a form reset.
theorem reentryVsReset :
    let raw := some (Value.object
      ((Object.empty.write "on" (some (.boolean true))).write "p" (num 7)))
    let first := Form.beginWith build raw
    let cleared := first.change fun s => (s.1, update numeric s.1 s.1 (num 5) s.2 none)
    let back := (cleared.change (toggle false)).change (toggle true)
    cleared.current = (true, none) ∧ back.current = (true, num 5) ∧
    (Form.reset build back).current = (true, num 7) :=
  ⟨rfl, rfl, rfl⟩

#print axioms newBaseline
#print axioms frozenReset
#print axioms reentryVsReset

end Checks.Schema.Lifecycle.Reset
