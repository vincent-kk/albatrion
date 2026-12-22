import Checks.Recurrence.Integrated.Interleaving

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.AfterWrite

variable {N X I J R : Type} {C : Channel N} [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (g : Plan N X I J C) (s : Memory N X I J C)

theorem split_proposal :
    proposal g s = (g.keys.filterMap (fun k => (request g s k).map flat)).foldl Object.overlay (base g s) := by
  unfold proposal
  generalize base g s = f
  generalize g.keys = ks
  induction ks generalizing f with
  | nil => rfl
  | cons k ks ih =>
    rw [List.foldl_cons, ih, List.filterMap_cons]
    cases request g s k <;> simp

variable (rows : List R) (sources : R → List String)

def issued (r : R) := (sources r).filterMap (fun k => (request g s k).map flat)

def ordered (order : List R) :=
  finish g s ((order.flatMap (issued g s sources)).foldl Object.overlay (base g s))

theorem reference (layout : rows.flatMap sources = g.keys) :
    ordered g s sources rows = wave g s := by
  have batches (xs : List R) : xs.flatMap (issued g s sources) =
      (xs.flatMap sources).filterMap (fun k => (request g s k).map flat) := by
    induction xs with
    | nil => rfl
    | cons x xs ih =>
      rw [List.flatMap_cons, List.flatMap_cons, List.filterMap_append, ih]
      rfl
  rw [ordered, batches, layout, wave, split_proposal]

theorem dynamic_iff (layout : rows.flatMap sources = g.keys) :
    let last := fun k r => ((issued g s sources r).filterMap (fun p => p.read k)).getLast?
    (∀ order, rows.Perm order → ordered g s sources order = wave g s) ↔
      ∀ k, receives g s (wave g s).shape k →
        ∀ r ∈ rows, ∀ t ∈ rows, ∀ x y, last k r = some x → last k t = some y → x = y := by
  rw [← reference g s rows sources layout]
  exact row_orders g s (issued g s sources) (base g s) rows

#print axioms split_proposal
#print axioms reference
#print axioms dynamic_iff

end Wave.StepWave.Integrated
