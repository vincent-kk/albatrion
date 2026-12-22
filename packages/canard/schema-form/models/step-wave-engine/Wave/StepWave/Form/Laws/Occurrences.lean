import Wave.StepWave.Form.Structure.Recursive
import Wave.StepWave.Form.Binding.Address
import Wave.StepWave.Form.Laws.AfterMove

namespace Wave.StepWave.Form.Occurrences

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave.Tree
open Wave.StepWave.Integrated (Channel active observed)
open Wave.StepWave.Activity.Extras.Nested (Data)

variable {N D I J : Type} {C : Channel N} (a : Program N D I J C)

-- No bound on the depth of the input is built into the program keys.
def indexed (n : Nat) := {a with fuel := n, key := Address.key, addr := Address.addr}

theorem finite (root : Raw N) (rank : Addr → Nat)
    (smaller : ∀ p k, (read? root p).join = none →
      a.graph.sites root (p ++ [.key k]) ≠ [] → rank (p ++ [.key k]) < rank p)
    (order : ∀ ps, (a.order ps).Perm ps) :
    ∃ n ps, a.graph.visit root n [[]] = some ps ∧
      ∀ (xs : Data N) (s : State N (Layout D) I J C), s.shape = a.graph.table root n →
      ∀ p, let b := indexed a n
           let m := b.attached xs
           (active (b.frame s.shape) s.shape (b.key p) = true ↔ p ∈ ps) ∧
           observed (evaluator m s.shape) (context m s) (b.key p) =
             C.take (if (a.graph.shape root p).isSome then
               (read? (m.view s.shape s.root) p).join else none) := by
  obtain ⟨n,ps,ok⟩ := a.graph.finite_by_rank root rank smaller
  refine ⟨n,ps,ok,?_⟩
  intro xs s eq p b m
  refine ⟨?_,Reference.graph_read b xs s p (Address.roundtrip p) root ps ok (order ps) eq⟩
  rw [eq]
  exact (b.field root ps ok Address.roundtrip (order ps) p).1

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

theorem forgotten (t : Full N (Layout D) I J C) (snapshot : Raw N) (ps : List Addr)
    (done : a.graph.visit snapshot a.fuel [[]] = some ps)
    (here : t.1.1.shape = a.graph.table snapshot a.fuel)
    (codec : ∀ p, a.addr (a.key p) = p) (perm : (a.order ps).Perm ps)
    (p : Addr) (gone : p ∉ ps) :
    (a.wave t).1.1.lastF (a.key p) = none ∧ (a.wave t).1.1.lastH (a.key p) = none := by
  apply a.previous
  rw [here]
  change a.key p ∉ (a.order (Schema.pathsOf _)).map a.key
  rw [a.graph.listed snapshot ps a.fuel done]
  intro mem
  obtain ⟨q,hq,h⟩ := List.mem_map.mp mem
  have eq := congrArg a.addr h
  rw [codec,codec] at eq
  exact gone (eq ▸ perm.mem_iff.mp hq)

#print axioms finite
#print axioms forgotten
end Wave.StepWave.Form.Occurrences
