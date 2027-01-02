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

-- Path lookup does not require an active field at the target.
theorem reading (p : Addr) (back : a.addr (a.key p) = p) :
    let m := a.attached xs
    observed (evaluator m s.shape) (context m s) (a.key p) =
      C.take (a.published s.shape (context m s).raw p) := by
  intro m
  change C.take (a.published s.shape (context m s).raw (a.addr (a.key p))) = _
  rw [back]

theorem root_reading (p : Addr) (back : a.addr (a.key p) = p)
    (top : a.addr (a.key []) = []) (mem : a.key [] ∈ (a.frame s.shape).keys) :
    let m := a.attached xs
    observed (evaluator m s.shape) (context m s) (a.key p) =
      C.take (read? (a.publicRoot s.shape (m.view s.shape s.root)) p).join := by
  intro m
  have whole : (context m s).raw.read (a.key []) = m.view s.shape s.root := by
    change (snapshot m s.shape s.root).read _ = _
    change a.key [] ∈ (m.frame s.shape).keys at mem
    rw [snapshot,Integrated.replace_at,ite_eq_left mem]
    change (read? (m.view s.shape s.root) (a.addr (a.key []))).join = _
    rw [top]; rfl
  rw [reading a xs s p back,Program.published,whole]

theorem graph_read (p : Addr) (back : a.addr (a.key p) = p) (top : a.addr (a.key []) = [])
    (r : Raw N) (ps : List Addr) (done : a.graph.visit r a.fuel [[]] = some ps)
    (current : s.shape = a.graph.table r a.fuel) :
    let m := a.attached xs
    observed (evaluator m s.shape) (context m s) (a.key p) =
      C.take (read? (a.publicRoot s.shape (m.view s.shape s.root)) p).join := by
  apply root_reading a xs s p back top
  change a.key [] ∈ (Schema.pathsOf s.shape).map a.key
  rw [current,a.graph.listed _ _ _ done]
  exact List.mem_map_of_mem ((a.graph.exact_paths r a.fuel ps done []).mpr rfl)

-- References are resolved in declaration order, including repetitions.
theorem arguments (p : Addr) (id : I) (targets : List Addr)
    (compiled : (a.expr (a.key p) id).sources = targets.map a.key)
    (back : ∀ q ∈ targets, a.addr (a.key q) = q) :
    let m := a.attached xs
    (a.expr (a.key p) id).readings (observed (evaluator m s.shape) (context m s)) =
      targets.map fun q => C.take (a.published s.shape (context m s).raw q) := by
  intro m
  rw [Formula.readings,compiled,List.map_map]
  exact List.map_congr_left fun q mem => reading a xs s q (back q mem)

#print axioms rebase
#print axioms sibling
#print axioms reading
#print axioms root_reading
#print axioms graph_read
#print axioms arguments
end Wave.StepWave.Form.Reference
