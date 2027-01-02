import Wave.StepWave.Form.Input.Basic
import Wave.Algebra.Value.Path.Commutation

namespace Wave.StepWave.Form.Schedule

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (Channel)

-- Each element is an already computed row batch. An observer may
-- include protection, new grants and even the full next state.
theorem adjacent {R T : Type} (run : List R → T) (base : List R) :
    (∀ xs, base.Perm xs → run xs = run base) ↔
    ∀ pre a b post, base.Perm (pre ++ a :: b :: post) →
      run (pre ++ a :: b :: post) = run (pre ++ b :: a :: post) := by
  constructor
  · intro h pre a b post perm
    exact (h _ perm).trans (h _ (perm.trans ((List.Perm.swap _ _ _).append_left pre))).symm
  · intro localEq xs perm
    suffices move : ∀ ys zs : List R, ys.Perm zs → ∀ pre, base.Perm (pre ++ ys) →
        run (pre ++ ys) = run (pre ++ zs) by
      exact (move base xs perm [] (List.Perm.refl _)).symm
    intro ys zs eq
    induction eq with
    | nil => intros; rfl
    | cons x _ ih =>
      intro pre p
      simpa using ih (pre ++ [x]) (by simpa using p)
    | swap a b rest => exact fun pre => localEq pre _ _ _
    | trans e _ ih jh => exact fun pre p => (ih pre p).trans (jh pre (p.trans (e.append_left pre)))

variable {N X I J : Type} {C : Channel N}

variable (root : Raw N) (pre post : List (Change N)) (p q r : Addr) (x y : Raw N)

theorem swap (a b : Change N)
    (eq : ∀ w, write (write w a.1 a.2) b.1 b.2 = write (write w b.1 b.2) a.1 a.2) :
    applyAll root (pre ++ a :: b :: post) = applyAll root (pre ++ b :: a :: post) := by
  simp only [applyAll,List.foldl_append,List.foldl_cons,eq]

theorem rows_commute {i j : Nat} (different : j ≠ i) :
    let a := (p ++ .index i :: q,x)
    let b := (p ++ .index j :: r,y)
    applyAll root (pre ++ a :: b :: post) = applyAll root (pre ++ b :: a :: post) :=
  swap root pre post _ _ (fun w => modify_indices_comm w p q r _ _ different)

theorem parent_child (v : Raw N) (existsAt : read? root p = some v) :
    applyAll root [(p,x),(p ++ q,y)] = applyAll root [(p ++ q,y),(p,x)] ↔
      write x q y = x := by
  have cmp := Wave.Algebra.Value.Path.Ordered.commute_iff root p q x y
  rw [existsAt,or_iff_right (by simp)] at cmp
  exact eq_comm.trans cmp

theorem conflict (v : Raw N) (existsAt : read? root p = some v) :
    applyAll root [(p,x),(p,y)] = applyAll root [(p,y),(p,x)] ↔ x = y := by
  simpa [write,Value.Path.modify,eq_comm] using parent_child root p [] x y v existsAt

#print axioms adjacent
#print axioms swap
#print axioms rows_commute
#print axioms parent_child
#print axioms conflict

end Wave.StepWave.Form.Schedule
