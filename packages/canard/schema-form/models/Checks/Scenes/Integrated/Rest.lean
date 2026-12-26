import Checks.Scenes.Integrated.TagWave
import Checks.Scenes.Integrated.TypeFeedback
import Checks.Recurrence.Integrated.Rest

open Wave.StepWave

namespace Checks.Scenes.TagWave.Unified

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Settlement Checks.Recurrence

theorem raw_suffices (flip : Bool) (raw : Fields Nat) (a b : Full)
    (ha : Integrated.wave (spec flip) a = a) (hb : Integrated.wave (spec flip) b = b)
    (ea : a.raw = raw) (eb : b.raw = raw) : a.shape = b.shape := by
  apply (Integrated.raw_iff (spec flip) raw).mpr _ a b ha hb ea eb
  intro x y hx hy
  exact hx.symm.trans hy

-- With an edited price the previous price is still decisive. Erasing
-- history now silently turns the proven oscillation into a fixed point.
theorem premature :
    let a := edit true
    let b := Integrated.resume (spec true) a.raw a.shape
    Diverges (fun n => Integrated.run (spec true) a n) ∧
      b.raw = a.raw ∧ b.shape = a.shape ∧
      a.lastH "price" = some (0, some 7) ∧ b.lastH "price" = some (0, some 8) ∧
      Integrated.wave (spec true) b = b := by
  exact ⟨oscillates.1, rfl, rfl, rfl, rfl, (Integrated.resumable (spec true) (edit true).raw (edit true).shape).mpr rfl⟩

#print axioms raw_suffices
#print axioms premature

end Checks.Scenes.TagWave.Unified

namespace Checks.Scenes.TypeFeedback.Unified

open Wave.Algebra Wave.Schema.Controls Checks.Recurrence

-- C and D from the original table. Prove equality for the whole
-- stored object, not only for the declared key.
theorem raw_insufficient :
    let input : Fields Nat := Object.empty.write "x" (some (.string "1"))
    let old : Fields Nat := Object.empty.write "x" (some (.number 1))
    let g := spec false
    let c := Integrated.initial g input
    let prior := Integrated.initial g old
    let d := Integrated.edit g prior input
    Integrated.wave g prior = prior ∧ Integrated.wave g c = c ∧ Integrated.wave g d = d ∧
      c.raw = d.raw ∧ c.shape ≠ d.shape ∧
      Integrated.read g c.shape c.raw "x" = some (.string "1") ∧
      Integrated.read g d.shape d.raw "x" = some (.number 1) := by
  intro input old g c prior d
  refine ⟨(Integrated.test _ _ (Integrated.initial_valid g old)).mp rfl,
    (Integrated.test _ _ (Integrated.initial_valid g input)).mp rfl,
    (Integrated.test _ _ (Integrated.edit_valid g prior input (Integrated.initial_valid g old))).mp rfl,
    ?_, by decide, rfl, rfl⟩
  apply Object.ext
  intro k
  by_cases h : k = "x"
  · subst k
    rfl
  · simp [c, d, g, Integrated.initial, Integrated.edit, Integrated.external,
      Integrated.replace_at, spec, h]

#print axioms raw_insufficient

end Checks.Scenes.TypeFeedback.Unified
