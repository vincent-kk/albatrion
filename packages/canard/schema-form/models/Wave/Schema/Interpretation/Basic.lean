import Wave.Algebra.Value.Basic

namespace Wave.Schema

open Wave.Algebra

/-- The selection is a membership test. Conversion candidates are independent
    of the order in which the schema lists its kinds. -/
structure Interpretation (Number : Type) where
  allows : Value.Kind → Bool
  fallback : Value Number → Option (Value Number)
  asString : Value Number → Option String := fun
    | .boolean b => some (toString b)
    | _ => none

namespace Interpretation

variable {Number : Type} (rule : Interpretation Number) (v : Value Number)

/-- Change the allowed kinds while keeping both conversions fixed. -/
def select (kinds : List Value.Kind) : Interpretation Number :=
  { rule with allows := fun k => decide (k ∈ kinds) }

/-- Prefer a permitted string conversion when one exists. -/
def infer : Option (Value Number) :=
  if rule.allows .string then
    match rule.asString v with
    | some s => some (.string s)
    | none => rule.fallback v
  else rule.fallback v

/-- Keep a directly allowed value. Otherwise check the proposed conversion once. -/
def apply : Option (Value Number) :=
  if rule.allows v.kind then some v
  else (rule.infer v).filter (fun w => rule.allows w.kind)

end Interpretation
end Wave.Schema
