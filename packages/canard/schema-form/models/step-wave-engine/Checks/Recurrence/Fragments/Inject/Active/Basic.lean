import Checks.Recurrence.Fragments.Inject.Basic

namespace Wave.Recurrence.Inject.Active

open Wave.Algebra Wave.Schema Wave.Schema.Controls

/-- One gated injection source and always active siblings, without defaults
    or derived formulas. The gate reads a sibling. -/
structure Binding (N : Type) where
  rule : Interpretation N
  gate : Unary N Bool
  handler : Handler N

variable {N : Type} (b : Binding N) (s : State N)

def enabled (fields : Fields N) : Bool :=
  b.gate.eval (numericReading b.rule (fields.read b.gate.source))

/-- The gate controls the source's visibility to every reader, including
    other formulas and handlers. The gate's own input is always active. -/
def graph (fields : Fields N) : Inject.Schema N where
  derived := {
    rule := b.rule
    formulas := Object.empty
    active := fun key => if key = b.handler.source then enabled b fields else true }
  handler := b.handler

/-- None means inactive. Some none is an active field with no reading. -/
def observation : Option (Option N) :=
  if enabled b s.core.fields then some (reading (graph b s.core.fields) s) else none

def submit (patch : Object String (Input N)) : State N :=
  let fields := mergeControlled b.rule b.handler.source (enabled b) s.core.fields patch
  {s with core := {s.core with fields}}

variable [DecidableEq N]

def fires : Bool := enabled b s.core.fields && Inject.fires (graph b s.core.fields) s

def writes : Object String (Option (Value N)) :=
  if enabled b s.core.fields then Inject.writes (graph b s.core.fields) s else Object.empty

/-- Inactive waves leave the object intact and end the observation period.
    Every active wave uses the ordinary injection rule. -/
def step : State N :=
  if enabled b s.core.fields then Inject.step (graph b s.core.fields) s else {s with previous := none}

end Wave.Recurrence.Inject.Active
