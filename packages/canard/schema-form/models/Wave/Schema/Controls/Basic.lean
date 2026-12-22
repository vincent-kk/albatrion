import Wave.Schema.Lifecycle.Basic
import Wave.Algebra.Input.Basic

namespace Wave.Schema.Controls

open Wave.Algebra

/-- One relative reference to a numeric sibling. Only that reading reaches
    the expression. The gate and the formula may name different siblings. -/
structure Unary (N R : Type) where
  source : String
  eval : Option N → R

/-- The positions in the argument list follow the references in the formula.
    A missing reading occupies its own position. -/
structure Formula (N : Type) where
  sources : List String
  eval : List (Option N) → Option N

def Unary.asFormula {N : Type} (expr : Unary N (Option N)) : Formula N :=
  ⟨[expr.source], fun args => expr.eval args.head?.join⟩

/-- A flat numeric object with one controlled target and no defaults.
    Its source fields are always active. -/
structure Binding (N : Type) where
  rule : Interpretation N
  target : String
  active : Unary N Bool
  derived : Unary N (Option N)

abbrev Fields (N : Type) := Object String (Value N)

variable {N : Type}

/-- Numeric controls project the same observation as the field itself. -/
def observedNumber (rule : Interpretation N) (active : Bool)
    (raw : Option (Value N)) : Option N :=
  match Lifecycle.observe rule active raw with
  | some (.number n) => some n
  | _ => none

/-- The source of a gate in this fragment is always active. -/
abbrev numericReading (rule : Interpretation N) := observedNumber rule true

def Formula.readings (expr : Formula N) (read : String → Option N) :=
  expr.sources.map read

variable (b : Binding N)

def number (fields : Fields N) (key : String) : Option N :=
  numericReading b.rule (fields.read key)

def enabled (fields : Fields N) : Bool :=
  b.active.eval (number b fields b.active.source)

/-- No subscription while inactive. An active subscription can itself
    have a missing reading, represented by some none. -/
def watch (fields : Fields N) : Option (Option N) :=
  if enabled b fields then some (number b fields b.derived.source) else none

def visible (fields : Fields N) : Option (Value N) :=
  Lifecycle.observe b.rule (enabled b fields) (fields.read b.target)

/-- Apply the lifecycle to one surviving field after all proposed writes
    are known. Its activity must be determined by other fields. -/
def reconcile (rule : Interpretation N) (key : String) (active : Fields N → Bool)
    (fallback : Option (Value N)) (fields proposed : Fields N) : Fields N :=
  let stored := Lifecycle.update rule (active fields) (active proposed) fallback
    (fields.read key) (proposed.read key)
  proposed.write key stored

/-- A parent merge in the fragment without defaults. -/
def mergeControlled (rule : Interpretation N) (key : String) (active : Fields N → Bool)
    (fields : Fields N) (patch : Object String (Input N)) : Fields N :=
  let proposed := Value.fields ((Input.object patch).merge (some (.object fields)))
  reconcile rule key active none fields proposed

def merge (fields : Fields N) (patch : Object String (Input N)) : Fields N :=
  mergeControlled b.rule b.target (enabled b) fields patch

end Wave.Schema.Controls
