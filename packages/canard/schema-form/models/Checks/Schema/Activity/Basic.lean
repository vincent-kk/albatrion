import Wave.Schema.Controls.Basic

namespace Checks.Schema.Activity

open Wave.Schema Wave.Schema.Controls Wave.Algebra

-- Experiment: a fixed finite family of numeric siblings, at most one
-- condition per target. Only guarded fields need an input flag.
abbrev Gates (N : Type) := Object String (Unary N Bool)
abbrev Flags {N : Type} (g : Gates N) := (key : String) → g.has key = true → Bool

variable {N : Type} (rule : Interpretation N) (g : Gates N)

def active (x : Flags g) (key : String) : Bool :=
  if h : g.has key then x key h else true

def read (f : Fields N) (x : Flags g) (key : String) : Option N :=
  observedNumber rule (active g x key) (f.read key)

/-- Every condition reads the incoming configuration. No condition
    receives another condition's output during this evaluation. -/
def evaluate (f : Fields N) (x : Flags g) : Flags g :=
  fun key h =>
    let gate := g.value key h
    gate.eval (read rule g f x gate.source)

end Checks.Schema.Activity
