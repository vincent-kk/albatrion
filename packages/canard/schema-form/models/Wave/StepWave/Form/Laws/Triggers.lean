import Wave.StepWave.Form.Laws.AfterMove

namespace Wave.StepWave.Form.Triggers

open Wave.StepWave.Tree
open Wave.StepWave.Integrated
open Wave.StepWave.Activity.Extras.Nested (Data)

variable {N D I J : Type} {C : Channel N} (a : Program N D I J C)
  [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
  (t : Full N (Layout D) I J C) (fixed : a.checked t = some t)
  (xs : Data N) (x : Layout D) (raw : Raw N)
  (fromKey : String → Option String) (k : String)

-- The old observation belongs to the origin, even if a different
-- declaration now owns the destination. Absence has no observation.
include fixed in
theorem derived :
    let b := a.attached t.2
    let s := t.1.1
    let old := fromKey k >>= seenF (evaluator b s.shape) (context b s)
    let m := a.attached xs
    let g := evaluator m x
    let u := context m (transfer m x raw b s fromKey)
    (evaluateDerived g u k).isSome = true ↔
      (seenF g u k).isSome = true ∧ old ≠ seenF g u k ∧
        (old.isSome = true ∨ read g x u.raw k = none) := by
  intro b s old m g u
  have prior : u.lastF k = old := by
    change (fromKey k).bind t.1.1.lastF = _
    rw [(AfterMove.previous a t fixed).1]; rfl
  have shape : u.shape = x := rfl
  rw [evaluateDerived,prior,shape]
  cases seenF g u k with
  | none => simp [onChange]
  | some pair => rw [onChange_some]; simp

include fixed in
theorem injected :
    let b := a.attached t.2
    let s := t.1.1
    let old := fromKey k >>= seenH (evaluator b s.shape) (context b s)
    let m := a.attached xs
    let g := evaluator m x
    let u := context m (transfer m x raw b s fromKey)
    (request g u k).isSome = true ↔
      (seenH g u k).isSome = true ∧ old ≠ seenH g u k := by
  intro b s old m g u
  have prior : u.lastH k = old := by
    change (fromKey k).bind t.1.1.lastH = _
    rw [(AfterMove.previous a t fixed).2]; rfl
  rw [request,prior]
  cases seenH g u k with
  | none => simp [onChange]
  | some pair => rw [onChange_some]; simp

#print axioms derived
#print axioms injected
end Wave.StepWave.Form.Triggers
