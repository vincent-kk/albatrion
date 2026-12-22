import Checks.Recurrence.Integrated.Protection
import Checks.Recurrence.Inject.RowOrder

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.Inject.RowOrder

variable {N X I J R : Type} {C : Channel N} (g : Plan N X I J C) (s : Memory N X I J C)
  (issued : R → List (Wave.Recurrence.Inject.Ordered.Batch N)) (base : Fields N) (rows : List R)

-- Already issued requests, same destination keys and same base.
-- All writes of one row stay together. Compare full successor states.
theorem row_orders :
    let result := fun order : List R => (order.flatMap issued).foldl Object.overlay base
    let next := fun order => finish g s (result order)
    let last := fun k r => ((issued r).filterMap (fun p => p.read k)).getLast?
    (∀ order, rows.Perm order → next order = next rows) ↔
      ∀ k, receives g s (next rows).shape k →
        ∀ r ∈ rows, ∀ t ∈ rows, ∀ x y, last k r = some x → last k t = some y → x = y := by
  intro result next last
  constructor
  · intro same k hit
    apply (all_orders (last k) rows (base.read k)).mp
    intro order perm
    have h := (finish_iff g s (result rows) (result order)).mp (same order perm).symm k hit
    unfold result at h
    rw [at_key, at_key] at h
    exact h.symm
  · intro agree order perm
    symm
    apply (finish_iff _ _ _ _).mpr
    intro k hit
    unfold result
    rw [at_key, at_key]
    exact ((all_orders (last k) rows (base.read k)).mpr (agree k hit) order perm).symm

#print axioms row_orders

end Wave.StepWave.Integrated
