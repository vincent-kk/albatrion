import Wave.StepWave.Tree.Protection.Combined
import Checks.Recurrence.Fragments.Inject.Basic

-- Legacy comparison only. The current model does not build this index.

namespace Checks.Blueprint.InjectTargets

open Wave.StepWave Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.Recurrence.Inject.Ordered

-- A positive rank indexes an authorized destination. Zero means absent.
-- The execution path receives only keys emitted by this invocation.
def ranked (rank : String → Nat) (keys : List String) :=
  (keys.filter (fun k => rank k != 0)).mergeSort (fun a b => decide (rank a ≤ rank b))

-- Every duplicate-free target list admits such an index.
theorem indexExists (targets : List String) (unique : targets.Nodup) :
    ∃ rank : String → Nat, (∀ k, rank k ≠ 0 ↔ k ∈ targets) ∧
      targets.Pairwise (fun a b => rank a < rank b) := by
  induction targets with
  | nil => exact ⟨fun _ => 0, by simp, by simp⟩
  | cons a rest ih =>
    obtain ⟨fresh,tail⟩ := List.nodup_cons.mp unique
    obtain ⟨r,has,lt⟩ := ih tail
    let rank := fun k => if k = a then 1 else if r k = 0 then 0 else r k + 1
    have later (k) (mem : k ∈ rest) : rank k = r k + 1 := by
      have ne : k ≠ a := fun h => fresh (h ▸ mem)
      simp [rank,ne,(has k).mpr mem]
    refine ⟨rank, ?_, List.pairwise_cons.mpr ⟨?_,?_⟩⟩
    · intro k
      by_cases h : k = a
      · simp [rank,h]
      · by_cases z : r k = 0 <;> simp [rank,h,← has,z]
    · intro k mem
      rw [later k mem]
      have pos := (has k).mpr mem
      simp [rank]
      omega
    · apply lt.imp_of_mem
      intro x y hx hy h
      rw [later x hx,later y hy]
      exact Nat.succ_lt_succ h

theorem sameOrder (rank : String → Nat) (targets keys : List String)
    (contains : ∀ k, rank k ≠ 0 ↔ k ∈ targets)
    (ordered : targets.Pairwise (fun a b => rank a < rank b))
    (unique : keys.Nodup) (sent : String → Bool)
    (exactly : ∀ k, k ∈ keys ↔ sent k = true) :
    ranked rank keys = targets.filter sent := by
  have distinct : targets.Nodup := ordered.imp fun h eq => (Nat.ne_of_lt h) (congrArg rank eq)
  have inj : ∀ ⦃a⦄, a ∈ targets → ∀ ⦃b⦄, b ∈ targets → rank a = rank b → a = b :=
    List.Pairwise.forall_of_forall_of_flip (R := fun a b => rank a = rank b → a = b)
      (fun _ _ _ => rfl) (ordered.imp fun h eq => (Nat.ne_of_lt h eq).elim)
      (ordered.imp fun h eq => (Nat.ne_of_lt h eq.symm).elim)
  have perm : (ranked rank keys).Perm (targets.filter sent) := by
    refine (List.mergeSort_perm _ _).trans ?_
    apply (List.perm_ext_iff_of_nodup (unique.filter _) (distinct.filter _)).mpr
    intro k
    simp [exactly, contains, and_comm]
  refine perm.eq_of_pairwise (le := fun a b => rank a ≤ rank b) ?_ ?_
    ((ordered.filter sent).imp fun h => Nat.le_of_lt h)
  · intro a b ha hb ab ba
    exact inj (List.mem_filter.mp (perm.subset ha)).1 (List.mem_filter.mp hb).1
      (Nat.le_antisymm ab ba)
  · have sorted := List.pairwise_mergeSort (le := fun a b => decide (rank a ≤ rank b))
      (by simp; intro a b c; exact Nat.le_trans)
      (by simp; intro a b; exact Nat.le_total _ _) (keys.filter (fun k => rank k != 0))
    exact sorted.imp fun h => of_decide_eq_true h

variable {N X I J : Type} {C : Integrated.Channel N}

-- The outer Option controls membership. An explicit deletion is present.
theorem sameWrites (rank : String → Nat) (targets keys : List String)
    (contains : ∀ k, rank k ≠ 0 ↔ k ∈ targets)
    (ordered : targets.Pairwise (fun a b => rank a < rank b))
    (unique : keys.Nodup) (batch : Batch N)
    (exactly : ∀ k, k ∈ keys ↔ (batch.read k).isSome = true)
    (addr : String → Addr) :
    (ranked rank keys).filterMap (fun k => (batch.read k).map fun v => (addr k, v)) =
      targets.filterMap (fun k => (batch.read k).map fun v => (addr k, v)) := by
  rw [sameOrder rank targets keys contains ordered unique _ exactly,List.filterMap_filter]
  congr 1
  funext k
  cases batch.read k <;> rfl

variable [DecidableEq C.Input] [DecidableEq I]

-- Compare the two legacy projections with the same source order and snapshot.
theorem sameStep (m : Model N X I J C) (t : Frame N X I J C)
    (targets : String → List String) (returned : String → Option (Batch N))
    (index : String → String → Nat) (keys : String → Batch N → List String)
    (contains : ∀ k j, index k j ≠ 0 ↔ j ∈ targets k)
    (ordered : ∀ k, (targets k).Pairwise (fun a b => index k a < index k b))
    (exactly : ∀ k b, returned k = some b →
      (keys k b).Nodup ∧ ∀ j, j ∈ keys k b ↔ (b.read j).isSome = true) :
    let emit := fun (order : String → Batch N → List String) (k : String) =>
      match returned k with
      | none => []
      | some b => (order k b).filterMap fun j =>
          (b.read j).map fun v => (m.addr t.1.shape j, v)
    let run := fun (send : String → List (Change N)) =>
      let writes := (m.frame t.1.shape).keys.flatMap send
      finish m t.1 t.2 (Combined.combine m t (m.frame t.1.shape).keys
        (applyAll t.1.root (formulas m t.1 ++ writes)))
    run (emit fun k b => ranked (index k) (keys k b)) = run (emit fun k _ => targets k) := by
  intro emit run
  apply congrArg run
  funext k
  unfold emit
  cases h : returned k with
  | none => rfl
  | some b =>
    obtain ⟨unique,all⟩ := exactly k b h
    exact sameWrites _ _ _ (contains k) (ordered k) unique b all _

#print axioms indexExists
#print axioms sameOrder
#print axioms sameWrites
#print axioms sameStep

end Checks.Blueprint.InjectTargets
