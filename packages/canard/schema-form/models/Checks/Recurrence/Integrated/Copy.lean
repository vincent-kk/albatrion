import Wave.Schema.Interpretation.Identity
import Checks.Recurrence.Integrated.Values
import Wave.Algebra.Value.Observation

open Checks.Recurrence

namespace Wave.StepWave.Integrated.Copy

open Wave.Schema.Interpretation (accept)
open Wave.Algebra Wave.Schema Wave.Schema.Controls

variable {N : Type}

-- Both writers copy the same observed value to different targets.
def plan (N : Type) : Plan N Unit Unit Unit (values N) where
  keys := ["src", "copy", "save"]
  initialRule _ := accept N
  resolve _ := ()
  rule _ _ := accept N
  live _ _ := true
  fallback _ _ := none
  formula _ k := if k == "copy" then some () else none
  expr _ _ := ⟨["src"], fun xs => xs.head?.join⟩
  handler _ k := if k == "src" then some () else none
  body _ _ v _ := [("save",v)]

def start (v : Option (Value N)) := initial (plan N) (Object.empty.write "src" v)

theorem source (v : Option (Value N)) : observed (plan N) (start v) "src" = v := by
  cases v <;> rfl

variable [DecidableEq (Value N)]

theorem writes (v : Option (Value N)) :
    let s := start v
    ask (plan N) s "copy" = v ∧
    request (plan N) s "src" = some [("save",v)] := by
  intro s
  have val : observed (plan N) s "src" = v := source v
  constructor
  · have eq : seenF (plan N) s "copy" = some ((), [v]) := by rw [← val]; rfl
    rw [ask, evaluateDerived, onChange, eq, Option.bind_some, ite_eq_right (by simp [s, start, initial, external])]
    rfl
  · have eq : seenH (plan N) s "src" = some ((), v) := by rw [← val]; rfl
    rw [request, onChange, eq, Option.bind_some, ite_eq_right (by simp [s, start, initial, external])]
    rfl

theorem roundtrip (v : Option (Value N)) :
    let s := wave (plan N) (start v)
    s.raw.read "copy" = v ∧ s.raw.read "save" = v := by
  let s := start v
  let b := Object.empty.write "save" (some v)
  have prop : proposal (plan N) s = (match v with
      | none => s.raw
      | some value => s.raw.write "copy" (some value)).overlay b := by
    cases v <;> rfl
  intro next
  change (finish (plan N) s (proposal (plan N) s)).raw.read "copy" = v ∧
    (finish (plan N) s (proposal (plan N) s)).raw.read "save" = v
  rw [continuing _ _ _ _ rfl, continuing _ _ _ _ rfl, AfterWrite.Mask.read,
      AfterWrite.Mask.read, prop]
  cases v <;> constructor <;> rfl

#print axioms source
#print axioms writes
#print axioms roundtrip

end Wave.StepWave.Integrated.Copy
