import Wave.StepWave.Form.Program

namespace Wave.StepWave.Form.Overwrite

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (Channel active)
open Wave.Algebra.Value.Protection

variable {N D I J : Type} {C : Channel N}
  (p : Addr) (v : Raw N)

-- An intervening write is either below the last replacement or
-- commutes with it, e.g. a distinct sibling key or index.
def compatible (w : Change N) : Prop :=
  (∃ q, w.1 = p ++ q) ∨
  ∀ r, write (write r w.1 w.2) p v = write (write r p v) w.1 w.2

theorem through (middle : List (Change N)) (ok : ∀ w ∈ middle, compatible p v w)
    (r s : Raw N) (same : write r p v = write s p v) :
    write (applyAll r middle) p v = write (applyAll s middle) p v := by
  induction middle generalizing r s with
  | nil => exact same
  | cons w ws ih =>
    apply ih (fun u h => ok u (List.mem_cons_of_mem _ h)) (write r w.1 w.2) (write s w.1 w.2)
    rcases ok w (by simp) with ⟨q,eq⟩ | comm
    · rw [eq,Wave.Algebra.Value.Path.Ordered.parent_last,
        Wave.Algebra.Value.Path.Ordered.parent_last,same]
    · rw [comm,comm s,same]

theorem shadow (r : Raw N) (q : Addr) (x : Raw N)
    (pre middle post : List (Change N)) (ok : ∀ w ∈ middle, compatible p v w) :
    applyAll r (pre ++ (p ++ q,x) :: (middle ++ (p,v) :: post)) =
      applyAll r (pre ++ (middle ++ (p,v) :: post)) := by
  have eq := through p v middle ok _ _ (Wave.Algebra.Value.Path.Ordered.parent_last
    (applyAll r pre) p q v x)
  unfold applyAll at *
  simp only [List.foldl_append,List.foldl_cons,eq]

open Wave.StepWave.Activity.Extras.Nested (Names Data)
open Partition (inside put)
local instance : DecidableEq Step := Schema.eqStep

theorem lastField (names : Names) (q : Addr) (x : Raw N)
    (parent : inside names [] p = true) (child : inside names [] (p ++ q) = true)
    (s : Raw N × Data N) :
    put names (put names s (p ++ q,x)) (p,v) = put names s (p,v) := by
  obtain ⟨r,xs⟩ := s
  rw [Partition.field _ _ _ _ _ child]
  simp only [Partition.field _ _ _ _ _ parent,Partition.replace,Ordered.parent_last]
  apply Prod.ext
  · rfl
  · apply Data.ext
    · intro u
      by_cases h : Partition.keeps p u true = true
      · simp [h,Partition.shorter _ q _ _ h]
      · simp [h]
    · intro u i
      by_cases h : Partition.keeps p u false = true
      · simp [h,Partition.shorter _ q _ _ h]
      · simp [h]

def compatibleStores (names : Names) (w : Change N) : Prop :=
  (∃ q, w.1 = p ++ q ∧ inside names [] w.1 = true) ∨
  ∀ s, put names (put names s w) (p,v) = put names (put names s (p,v)) w

theorem throughStores (names : Names) (parent : inside names [] p = true)
    (middle : List (Change N)) (ok : ∀ w ∈ middle, compatibleStores p v names w)
    (r s : Raw N × Data N) (same : put names r (p,v) = put names s (p,v)) :
    put names (middle.foldl (put names) r) (p,v) =
      put names (middle.foldl (put names) s) (p,v) := by
  induction middle generalizing r s with
  | nil => exact same
  | cons w ws ih =>
    apply ih (fun u h => ok u (List.mem_cons_of_mem _ h)) (put names r w) (put names s w)
    rcases ok w (by simp) with ⟨q,eq,on⟩ | comm
    · obtain ⟨_,x⟩ := w
      simp only at eq on
      subst_vars
      rw [lastField _ _ _ _ _ parent on,lastField _ _ _ _ _ parent on,same]
    · rw [comm,comm s,same]

variable (a : Program N D I J C) [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (t : Full N (Layout D) I J C)

theorem priority (q : Addr) (x : Raw N) (fs tail head rest : List (Change N))
    (derived : formulas (a.attached t.2) t.1.1 = fs ++ (p ++ q,x) :: tail)
    (sent : injections (a.attached t.2) t.1.1 = head ++ (p,v) :: rest)
    (parent : inside (Supply.reserved t.1.1.shape a) [] p = true)
    (child : inside (Supply.reserved t.1.1.shape a) [] (p ++ q) = true)
    (ok : ∀ w ∈ tail ++ head, compatibleStores p v (Supply.reserved t.1.1.shape a) w) :
    (a.stage t (a.requests t)).1 = (a.stage t (fs ++ tail ++ head ++ (p,v) :: rest)).1 := by
  let names := Supply.reserved t.1.1.shape a
  have h := throughStores p v names parent (tail ++ head) ok _ _
    (lastField p v names q x parent child (a.distribute t fs))
  have parts : a.distribute t (a.requests t) =
      a.distribute t (fs ++ tail ++ head ++ (p,v) :: rest) := by
    simp only [Program.requests,derived,sent]
    simp only [List.append_assoc,List.cons_append,Program.distribute,List.foldl_append,
      List.foldl_cons,names] at h ⊢
    rw [h]
  have nonempty : (a.requests t).isEmpty = false := by simp [Program.requests,derived]
  simp only [Program.stage,Program.components,Program.proposal,nonempty,parts]
  simp

-- A later covering write shadows the proposal. Equal surviving origins
-- suffice to extend proposal equality to the entire transition.
omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem sameOrigin (u v : List (Change N))
    (same : (a.stage t u).1 = (a.stage t v).1)
    (origin : (a.stage t u).2 = (a.stage t v).2) :
    a.commit t u = a.commit t v := by
  unfold Program.commit
  rw [Prod.ext same origin]

theorem protectedStructure (k : String) (mem : k ∈ (a.frame t.1.1.shape).keys)
    (on : active (a.frame t.1.1.shape) t.1.1.shape (a.key []) = true)
    (root : a.addr (a.key []) = []) :
    let m := a.attached t.2
    let q := a.addr k
    let combined := Combined.combine m t.1 (m.frame t.1.1.shape).keys (a.distribute t (a.requests t)).1
    Keeps (read? (Joint.claim m t.1 k) q).join (read? combined q).join ∧
      (a.wave t).1.1.shape = a.layout t.1.1.shape ((a.preview t).view t.1.1.shape (a.proposed t)) := by
  intro m q combined
  exact ⟨Combined.owner m t.1 _ (a.distribute t (a.requests t)).1 k mem,(a.structure_step t on root).1⟩

#print axioms through
#print axioms shadow
#print axioms lastField
#print axioms throughStores
#print axioms sameOrigin
#print axioms priority
#print axioms protectedStructure
end Wave.StepWave.Form.Overwrite
