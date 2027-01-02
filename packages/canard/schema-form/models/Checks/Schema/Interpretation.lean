import Wave.Schema.Interpretation.Laws

open Wave.Algebra
open Wave.Schema

#print axioms Value.kind
#print axioms Interpretation.select
#print axioms Interpretation.select_perm
#print axioms Interpretation.infer
#print axioms Interpretation.apply
#print axioms Interpretation.apply_allowed
#print axioms Interpretation.apply_inferred_iff
#print axioms Interpretation.apply_string_first
#print axioms Interpretation.apply_fallback
#print axioms Interpretation.allowed_of_apply
#print axioms Interpretation.apply_self_iff
#print axioms Interpretation.apply_again

namespace Checks.Schema.Interpretation

-- An arbitrary candidate cannot displace a directly allowed original.
example {Number : Type} (v : Value Number) (candidate : Option (Value Number)) :
    let rule : Interpretation Number :=
      { allows := fun k => decide (k = v.kind), fallback := fun _ => candidate }
    rule.apply v = some v := by
  intro rule
  exact rule.apply_allowed _ (by simp [rule])

-- The candidate must also belong to an allowed kind.
example :
    let rule : Interpretation Nat :=
      { allows := fun k => decide (k = .number), fallback := fun _ => some .null }
    rule.apply (.boolean true) = none := rfl

-- When the selection is empty, even an identity conversion fails.
example (v : Value Nat) :
    let rule : Interpretation Nat := { allows := fun _ => false, fallback := some }
    rule.apply v = none := rfl

end Checks.Schema.Interpretation
