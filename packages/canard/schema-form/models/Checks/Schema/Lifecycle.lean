import Wave.Schema.Lifecycle.Laws
import Wave.Schema.Branch.Laws
import Checks.Schema.Field

open Wave.Algebra Wave.Schema Wave.Schema.Lifecycle

#print axioms observe
#print axioms start
#print axioms update
#print axioms frozen_hidden
#print axioms observed_kind
#print axioms start_frozen
#print axioms start_readable
#print axioms start_missing
#print axioms start_no_default
#print axioms start_unreadable_iff
#print axioms start_idempotent
#print axioms update_active
#print axioms update_frozen
#print axioms update_appearing
#print axioms update_readable
#print axioms freeze_thaw
#print axioms clear_then_return
#print axioms omitted_while_active
#print axioms omitted_on_return
#print axioms deleted_on_return

namespace Checks.Schema.Lifecycle

private def numbers := Checks.Schema.Field.numeric
private def num (n : Nat) := some (Value.number n)

theorem fourTransitions :
    let write := fun before after => update numbers before after (num 5) (num 7) (num 9)
    write true true = num 9 ∧ write true false = num 9 ∧
    write false true = num 9 ∧ write false false = num 7 ∧
    observe numbers false (write true false) = none ∧
    observe numbers true (write false true) = num 9 :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

-- Both cells would look empty before the change. Only one is appearing.
theorem clearingIsNotAppearance :
    update numbers true true (num 5) none none = none ∧
    update numbers false true (num 5) none none = num 5 :=
  ⟨rfl, rfl⟩

-- Both branches declare p.x. Only the branch selector changes after the
-- user clears x. Compare a direct switch with a separate inactive state.
theorem switchAfterClear :
    let initial := start numbers true (num 5) none
    let cleared := update numbers true true (num 5) initial Input.undefined.overwrite
    let direct := update numbers true true (num 10) cleared cleared
    let viaInactive := fun raw =>
      let frozen := update numbers true false none raw raw
      update numbers false true (num 10) frozen frozen
    initial = num 5 ∧ cleared = none ∧
    observe numbers true direct = none ∧
    observe numbers true (viaInactive cleared) = num 10 ∧
    observe numbers true (viaInactive initial) = num 5 :=
  ⟨rfl, rfl, rfl, rfl, rfl⟩

-- Only the selector changes. The field x stays classified as a field
-- while inactive. The optional extra y is always read by the parent.
theorem frozenNotExtra (extra : Option (Value Nat)) :
    let extras := Object.empty.write "y" extra
    let parent := fun active raw => Branch.bindings (extras.write "x" raw)
      (fun k v => if k = "x" then observe numbers active (some v) else some v)
    let frozen := update numbers true false none (num 7) (num 7)
    let returned := update numbers false true (num 5) frozen frozen
    frozen = num 7 ∧ parent false frozen = extras ∧
    parent true returned = extras.write "x" (num 7) := by
  intro extras parent frozen returned
  refine ⟨rfl, ?_, ?_⟩
  all_goals
    apply Object.ext
    intro k
    by_cases h : k = "x"
    · subst k
      rfl
    · simp [parent, Branch.read_bindings, Object.read_write_at, h]

-- The same active numeric field with default 5 is reached by object keys.
-- Its ancestors stay active even when omitted from the replacement.
theorem activeObjectReplacement :
    let input := Input.object (Number := Nat) Object.empty
    let blank := some (Value.object (Number := Nat) Object.empty)
    let path := ["p", "q"]
    let base := Value.ObjectPath.write none path (some (.object (Object.empty.write "x" (num 7))))
    let readX := fun root => Value.ObjectPath.read root ["p", "q", "x"]
    let result := fun root => (root, update numbers true true (num 5) (readX base) (readX root))
    let atQ := fun q => Value.ObjectPath.write base path q
    readX base = num 7 ∧
    result input.overwrite = (blank, none) ∧
    result (input.merge base) = (base, num 7) ∧
    result (atQ input.overwrite) = (Value.ObjectPath.write none path blank, none) ∧
    result (atQ (input.merge (Value.ObjectPath.read base path))) = (base, num 7) := by
  simp only [Input.overwrite, Input.merge_empty, Value.ObjectPath.read_write,
    Value.ObjectPath.write_write]
  exact ⟨rfl, rfl, rfl, rfl, rfl⟩

theorem rawOnEntry :
    let text := some (Value.string (Number := Nat) "123")
    let bad := some (Value.string (Number := Nat) "abc")
    start numbers true (num 5) text = text ∧
    observe numbers true (start numbers true (num 5) text) = num 123 ∧
    start numbers true (num 5) bad = num 5 ∧
    start numbers true none bad = bad ∧
    update numbers true true (num 5) (num 7) bad = bad ∧
    observe numbers true bad = none :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

-- Two different frozen originals have identical observations but different returns.
theorem hiddenHistory :
    observe numbers false (num 7) = observe numbers false (num 9) ∧
    update numbers false true (num 5) (num 7) (num 7) ≠
      update numbers false true (num 5) (num 9) (num 9) := by
  refine ⟨rfl, ?_⟩
  intro eq
  change some (Value.number 7) = some (Value.number 9) at eq
  cases eq

-- Reactivation by a parent write with an omitted, deleted, or supplied key.
theorem parentWrite :
    let base := some (Value.object ((Object.empty.write "p" (num 7)).write "on" (some (.boolean false))))
    let on := Object.empty.write "on" (some (Input.boolean (Number := Nat) true))
    let result := fun (input : Input Nat) prior =>
      let candidate := Value.fields (input.merge prior)
      let active := match candidate.read "on" with
        | some (.boolean b) => b
        | _ => false
      update numbers false active (num 5) ((Value.fields base).read "p") (candidate.read "p")
    let both := fun x => (result x none, result x base)
    both (.object on) = (num 5, num 7) ∧
    both (.object (on.write "p" (some .undefined))) = (num 5, num 5) ∧
    both (.object (on.write "p" (some (.number 9)))) = (num 9, num 9) :=
  ⟨rfl, rfl, rfl⟩

#print axioms fourTransitions
#print axioms clearingIsNotAppearance
#print axioms switchAfterClear
#print axioms frozenNotExtra
#print axioms activeObjectReplacement
#print axioms rawOnEntry
#print axioms hiddenHistory
#print axioms parentWrite

end Checks.Schema.Lifecycle
