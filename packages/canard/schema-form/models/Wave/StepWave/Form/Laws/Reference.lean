import Wave.StepWave.Form.Program

namespace Wave.StepWave.Form.Reference

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema.Controls
open Wave.StepWave.Tree
open Wave.StepWave.Integrated (Channel active observed)
open Wave.StepWave.Activity.Extras.Nested (Data)
open Wave.StepWave.Form.Schema (atSite)

-- Parsed paths only. Failure to find an ancestor is distinct from
-- finding an address whose field has no reading.
def relative (up : Nat) (tail source : Addr) : Option Addr :=
  if up ≤ source.length then some (source.take (source.length - up) ++ tail) else none

theorem rebase (up : Nat) (tail source target : Addr) :
    relative up tail source = some target ↔
      ∃ base suffix : Addr, source = base ++ suffix ∧ suffix.length = up ∧ target = base ++ tail := by
  constructor
  · unfold relative
    split
    · rename_i h
      intro eq
      refine ⟨source.take (source.length - up),source.drop (source.length - up),
        (List.take_append_drop _ _).symm,?_,(Option.some.inj eq).symm⟩
      rw [List.length_drop]; omega
    · intro h; contradiction
  · rintro ⟨base,suffix,rfl,rfl,rfl⟩
    simp [relative]

theorem sibling (base : Addr) (i : Nat) (field : Step) (tail : Addr) :
    relative 1 tail (base ++ [.index i, field]) = some (base ++ .index i :: tail) :=
  (rebase ..).mpr ⟨base ++ [.index i],[field],by simp,rfl,by simp⟩

variable {N D I J : Type} {C : Channel N} (a : Program N D I J C)
    (xs : Data N) (s : State N (Layout D) I J C)

-- This rule needs a round trip only at the queried address.
theorem reading (p : Addr) (back : a.addr (a.key p) = p) :
    let m := a.attached xs
    observed (evaluator m s.shape) (context m s) (a.key p) =
      C.take (if active (a.frame s.shape) s.shape (a.key p) then
        a.published s.shape (context m s).raw p (read? (m.view s.shape s.root) p).join else none) := by
  intro m
  unfold observed
  cases h : active (a.frame s.shape) s.shape (a.key p) with
  | true =>
    rw [ite_eq_left rfl]
    have eq := at_field m s.shape s.root _ h
    change _ = (read? (m.view s.shape s.root) (a.addr (a.key p))).join at eq
    rw [back] at eq
    change C.take (a.published s.shape (context m s).raw (a.addr (a.key p))
      (Integrated.read (evaluator m s.shape) s.shape (snapshot m s.shape s.root) (a.key p))) = _
    rw [back,eq]
  | false =>
    have off : active (evaluator m s.shape) (context m s).shape (a.key p) = false := h
    rw [Integrated.read,off]
    rfl

theorem graph_read (p : Addr) (back : a.addr (a.key p) = p) (r : Raw N) (ps : List Addr)
    (done : a.graph.visit r a.fuel [[]] = some ps)
    (current : s.shape = a.graph.table r a.fuel) :
    let m := a.attached xs
    observed (evaluator m s.shape) (context m s) (a.key p) =
      C.take (if (a.graph.shape r p).isSome then a.published s.shape (context m s).raw p (read? (m.view s.shape s.root) p).join else none) := by
  intro m
  have present : active (a.frame s.shape) s.shape (a.key p) = (a.graph.shape r p).isSome := by
    rw [current]
    apply Bool.eq_iff_iff.mpr
    simp only [active,Program.frame,back,a.graph.listed _ _ _ done,
      a.graph.exact_table r a.fuel (by simp [Schema.table,done]),Bool.and_eq_true,decide_eq_true_eq]
    exact and_iff_right_of_imp fun h => List.mem_map_of_mem
      ((a.graph.exact_paths _ _ _ done p).mpr h)
  exact (reading a xs s p back).trans (by rw [present])

-- References are resolved in declaration order, including repetitions.
theorem arguments (p : Addr) (id : I) (targets : List Addr)
    (compiled : (a.expr (a.key p) id).sources = targets.map a.key)
    (back : ∀ q ∈ targets, a.addr (a.key q) = q) :
    let m := a.attached xs
    (a.expr (a.key p) id).readings (observed (evaluator m s.shape) (context m s)) =
      targets.map fun q => C.take (if active (a.frame s.shape) s.shape (a.key q) then
        a.published s.shape (context m s).raw q (read? (m.view s.shape s.root) q).join else none) := by
  intro m
  rw [Formula.readings,compiled,List.map_map]
  exact List.map_congr_left fun q mem => reading a xs s q (back q mem)

#print axioms rebase
#print axioms sibling
#print axioms reading
#print axioms graph_read
#print axioms arguments
end Wave.StepWave.Form.Reference
