import Wave.Schema.Controls.Basic
import Wave.Schema.Lifecycle.Laws
import Wave.Recurrence.Inject.Types
import Wave.Algebra.Object.Laws

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence

-- The target test uses the complete interpreted value even when
-- an expression is restricted to numeric arguments.
structure Channel (N : Type) where
  Input : Type
  take : Option (Value N) → Option Input
  put : Input → Value N

abbrev numeric (N : Type) : Channel N :=
  ⟨N, fun v => match v with | some (.number n) => some n | _ => none, Value.number⟩

abbrev values (N : Type) : Channel N := ⟨Value N, id, id⟩

-- One fixed, ordered family of declared siblings. All independent
-- sources and targets are in keys. X determines the effective structure.
-- The resolver only receives the typed snapshot. I and J identify
-- declaration sites, not expression strings or function values.
structure Plan (N X I J : Type) (C : Channel N) where
  keys : List String
  initialRule : String → Interpretation N
  resolve : (String → Option (Value N)) → X
  rule : X → String → Interpretation N
  -- Project only observations. First-entry checks retain the local reading.
  publish : X → Fields N → String → Option (Value N) → Option (Value N) := fun _ _ _ => id
  live : X → String → Bool
  fallback : X → String → Option (Value N)
  formula : X → String → Option I
  expr : String → I → Formula C.Input
  handler : X → String → Option J
  body : String → J → Option C.Input → Inject.RootValue C.Input → Inject.Entries N

structure Memory (N X I J : Type) (C : Channel N) where
  raw : Fields N
  shape : X
  held : String → Bool
  lastF : String → Option (I × List (Option C.Input))
  lastH : String → Option (J × Option C.Input)

abbrev Spec (N X I J : Type) := Plan N X I J (numeric N)
abbrev State (N X I J : Type) := Memory N X I J (numeric N)

variable {N X I J : Type} {C : Channel N} (g : Plan N X I J C)

-- The candidate order is fixed. Restrict the new bindings to that
-- domain without treating omission as a request to delete a sibling.
def replace (keys : List String) (base : Fields N) (f : String → Option (Value N)) :=
  base.overlay (Object.ofRead (fun k => if k ∈ keys then some (f k) else none)
    ⟨keys, fun k h => by simp [h]⟩)

def active (x : X) (k : String) := decide (k ∈ g.keys) && g.live x k

def read (x : X) (raw : Fields N) (k : String) :=
  Lifecycle.observe (g.rule x k) (active g x k) (raw.read k)

def formula (x : X) (k : String) :=
  if active g x k then g.formula x k else none

def handler (x : X) (k : String) :=
  if active g x k then g.handler x k else none

variable (s : Memory N X I J C)

def observed (k : String) := C.take (g.publish s.shape s.raw k (read g s.shape s.raw k))

def number {N X I J : Type} (f : Spec N X I J) (t : State N X I J) := observed f t

def seenF (k : String) :=
  (formula g s.shape k).map fun i => (i, (g.expr k i).readings (observed g s))

def seenH (k : String) :=
  (handler g s.shape k).map fun j => (j, observed g s k)
theorem replace_at (keys : List String) (base : Fields N) (f : String → Option (Value N))
    (k : String) :
    (replace keys base f).read k = if k ∈ keys then f k else base.read k := by
  rw [replace, Object.read_overlay, Object.read_ofRead]
  split <;> rfl

theorem off (x : X) (raw : Fields N) (k : String) (inactive : active g x k = false) :
    read g x raw k = none := by simp [read, inactive, Lifecycle.frozen_hidden]

theorem member (x : X) (k : String) (on : active g x k = true) : k ∈ g.keys := by
  simp [active] at on
  exact on.1

theorem outside (k : String) (missing : k ∉ g.keys) :
    seenF g s k = none ∧ seenH g s k = none := by
  simp [seenF, seenH, formula, handler, active, missing]

#print axioms replace_at
#print axioms off
#print axioms member
#print axioms outside

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

-- Both controls compare the current declaration and its readings.
-- The callback stays inside the changed branch.
def onChange {A B : Type} [DecidableEq A] (last current : Option A)
    (emit : A → Option B) : Option B :=
  current.bind fun now => if last = some now then none else emit now

theorem onChange_same {A B : Type} [DecidableEq A] (last : Option A) (emit : A → Option B) :
    onChange last last emit = none := by
  cases last <;> simp [onChange]

theorem onChange_some {A B : Type} [DecidableEq A] (last : Option A) (now : A)
    (emit : A → Option B) :
    (onChange last (some now) emit).isSome = true ↔
      last ≠ some now ∧ (emit now).isSome = true := by
  by_cases h : last = some now <;> simp [onChange, h]

#print axioms onChange_same
#print axioms onChange_some

-- The outer option records whether the formula ran. The inner option
-- is its result. Neither a skipped evaluation nor an absent result writes.
def evaluateDerived (k : String) : Option (Option C.Input) :=
  onChange (s.lastF k) (seenF g s k) fun current =>
    if (s.lastF k).isSome || (read g s.shape s.raw k).isNone then
      some ((g.expr k current.1).eval current.2)
    else none

def ask (k : String) : Option C.Input :=
  (evaluateDerived g s k).join

omit [DecidableEq J] in
theorem write_iff (k : String) (v : C.Input) :
    ask g s k = some v ↔ evaluateDerived g s k = some (some v) := by
  unfold ask
  cases evaluateDerived g s k <;> simp

#print axioms write_iff

-- A fired handler can return an empty list or explicitly clear a destination.
def request (k : String) : Option (Inject.Entries N) :=
  onChange (s.lastH k) (seenH g s k) fun current =>
    some (g.body k current.1 current.2 (observed g s))

end Wave.StepWave.Integrated
