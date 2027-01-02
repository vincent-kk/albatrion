import Wave.Schema.Declarations
import Checks.Recurrence.Replacement
import Wave.Schema.Lifecycle.Laws

namespace Checks.Recurrence.AfterWrite.Overlap

open Wave.Algebra Wave.Schema Wave.Recurrence

variable {N I A : Type} [DecidableEq I] [DecidableEq A] (rule : Interpretation N)
  (eval : I × A → Option N) (fallback stored proposed : Option (Value N))

-- On entry there is no prior calculation. Only the selected default
-- contributes to the read that may suppress the selected expression.
theorem entry (now : I × A) :
    let target := Field.read rule (Lifecycle.start rule true fallback proposed)
    answer eval none now target ≠ none ↔
      Field.read rule proposed = none ∧ Field.read rule fallback = none := by
  intro target
  rw [← Lifecycle.start_unreadable_iff]
  change answer eval none now target ≠ none ↔ target = none
  cases target <;> simp [answer]

-- Both observations are present. This includes a return from an override
-- to the base. Even an empty target cannot make a new default apply.
theorem continuing (prior now : I × A) :
    let raw := Lifecycle.update rule true true fallback stored proposed
    raw = proposed ∧
    answer eval (some prior) now (Field.read rule raw) =
      if prior = now then none else some (eval now) := by
  simp [Lifecycle.update_active, answer]

-- After one observation of the override, returning to the base compares
-- with that override. A round trip need not restore a manual edit.
theorem return_to_base (base top : I) (distinct : base ≠ top) (a b c : A) :
    let first := answer eval (some (base, a)) (top, b) stored
    let back := answer eval (some (top, b)) (base, c) proposed
    first = some (eval (top, b)) ∧ back = some (eval (base, c)) ∧
      answer eval (some (base, c)) (base, c) fallback = none := by
  simp [answer, distinct, Ne.symm distinct]

-- Resolving a collision of requests instead of declarations lets a
-- shadowed request through precisely when the selected writer is quiet.
-- A deletion is a request and suppresses any earlier request.
theorem late_resolution_iff (low high : Option (Option N)) :
    (high <|> low) ≠ high ↔ high = none ∧ low ≠ none := by
  cases high <;> simp

#print axioms entry
#print axioms continuing
#print axioms return_to_base
#print axioms late_resolution_iff

end Checks.Recurrence.AfterWrite.Overlap
