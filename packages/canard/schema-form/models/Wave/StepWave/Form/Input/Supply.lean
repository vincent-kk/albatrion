import Wave.StepWave.Form.Program

namespace Wave.StepWave.Form.Supply

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Form.Schema (atSite namesAt pathsOf depthOf)
open Wave.StepWave.Integrated (Channel)

variable {N D : Type} (x : Layout D)
  (rule : Addr → Interpretation N) (own : Addr → Raw N)

variable {I J : Type} {C : Channel N} (a : Program N D I J C)

theorem no_overlap (r : Raw N) :
    Activity.Extras.Nested.prune (namesAt x) (Partition.extra (reserved x a) r) =
      Partition.extra (reserved x a) r := by
  apply Activity.Extras.Nested.Data.ext
  · intro p
    apply Object.ext
    intro k
    cases h : (namesAt x p).has k <;>
      simp [Activity.Extras.Nested.prune,Partition.extra,Activity.Extras.read_clean,reserved,
        Object.ofRead,h]
  · intro p i
    cases h : (namesAt x).slot p i <;>
      simp [Activity.Extras.Nested.prune,Partition.extra,reserved,h]

#print axioms no_overlap

-- For fresh entry only. 'snapshot' is the already interpreted input
-- used for the single initial structural evaluation.
def prepare (input : Raw N) :=
  let raw := assemble x (a.rule x) own (depthOf x) [] none input
  (Partition.strip (reserved x a) [] raw, Partition.extra (reserved x a) raw)

def beginWith (snapshot input : Raw N) : Option (Full N (Layout D) I J C) :=
  let y := a.layout none snapshot
  if y.isSome then some (enterFrom a.model namesAt depthOf y input (prepare y own a input)) else none

theorem exhaustion (snapshot input : Raw N) :
    beginWith own a snapshot input = none ↔ (a.sampled none snapshot).visit snapshot a.fuel [[]] = none := by
  unfold beginWith
  rw [Program.layout_eq]
  unfold Schema.table
  cases (a.sampled none snapshot).visit snapshot a.fuel [[]] <;> simp

theorem prepared (snapshot input : Raw N) (t : Full N (Layout D) I J C)
    (result : beginWith own a snapshot input = some t) :
    let y := a.layout none snapshot
    t.1.1.shape = y ∧ y.isSome = true ∧
      (∀ k, t.1.1.lastF k = none ∧ t.1.1.lastH k = none) ∧
      ∃ depth, ∀ n, depth ≤ n → Activity.Extras.Nested.view (reserved y a) t.2 [] t.1.1.root n =
        assemble y (a.rule y) own (depthOf y) [] none input := by
  intro y
  change (if y.isSome then some (enterFrom a.model namesAt depthOf y input (prepare y own a input))
    else none) = some t at result
  split at result
  · rename_i live
    obtain rfl := Option.some.inj result
    refine ⟨rfl,live,fun _ => ⟨rfl,rfl⟩,?_⟩
    let v := assemble y (a.rule y) own (depthOf y) [] none input
    change ∃ depth, ∀ n, depth ≤ n → Activity.Extras.Nested.view (reserved y a)
      (Activity.Extras.Nested.prune (namesAt y) (Partition.extra (reserved y a) v))
      [] (Partition.strip (reserved y a) [] v) n = v
    rw [no_overlap]
    exact Partition.roundtrip _ _
  · contradiction

#print axioms from_child
#print axioms source
#print axioms materialized
#print axioms object_key
#print axioms array_or_object
#print axioms array_extent
#print axioms item
#print axioms absent
#print axioms exhaustion
#print axioms prepared
end Wave.StepWave.Form.Supply
