import Checks.Schema.Graph.ParentOnly
import Checks.Recurrence.Integrated.Changing.Settlement

namespace Wave.StepWave.Integrated.Effects

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.Schema.Graph

variable {N S A K X I J : Type} {C : Channel N}

-- A comparison of two public snapshots. There is no order or
-- multiplicity of dispatch in this predicate.
def delta (view : S → K → A) (s t : S) (k : K) := view s k ≠ view t k

theorem witness (view : S → K → A) (run : Nat → S) (k : K) (n : Nat)
    (changed : delta view (run 0) (run n) k) :
    ∃ i < n, delta view (run i) (run (i+1)) k := by
  induction n with
  | zero => exact False.elim (changed rfl)
  | succ n ih =>
    by_cases h : view (run n) k = view (run (n+1)) k
    · obtain ⟨i, lt, hit⟩ := ih (fun e => changed (e.trans h))
      exact ⟨i, by omega, hit⟩
    · exact ⟨n, by omega, h⟩

theorem cancel_iff (view : S → K → A) (run : Nat → S) (k : K) (n : Nat) :
    ((∃ i < n, delta view (run i) (run (i+1)) k) ∧ ¬delta view (run 0) (run n) k) ↔
      (∃ i < n, delta view (run 0) (run i) k) ∧ view (run 0) k = view (run n) k := by
  simp only [delta, ne_eq, Classical.not_not]
  constructor
  · rintro ⟨⟨i, lt, diff⟩, same⟩
    refine ⟨?_, same⟩
    by_cases h : view (run 0) k = view (run i) k
    · have later : view (run 0) k ≠ view (run (i+1)) k := fun e => diff (h.symm.trans e)
      have bound : i+1 ≠ n := fun e => later (by rw [e, same])
      exact ⟨i+1, by omega, later⟩
    · exact ⟨i, lt, h⟩
  · rintro ⟨⟨i, lt, diff⟩, same⟩
    obtain ⟨j, before, hit⟩ := witness view run k i diff
    exact ⟨⟨j, by omega, hit⟩, same⟩

variable (children : X → Object Step X) (root : X)

theorem ancestors (u v : Option (Value N)) (p q : List Step)
    (hit : delta (ParentOnly.source children root) u v (p ++ q)) :
    delta (ParentOnly.source children root) u v p := by
  unfold delta ParentOnly.source at *
  rw [follow_append] at hit
  cases h : follow children root p with
  | none => simp [h] at hit
  | some x =>
    simp only [h, Option.bind_some] at hit
    cases hq : follow children x q with
    | none => simp [hq] at hit
    | some y =>
      simp [hq] at hit
      exact changed_at_prefix u p q v hit

theorem extras (before after : Object String (Value N))
    (fields : Object String (Option (Value N)))
    (domain : ∀ k, (children root).has (.key k) = fields.has k)
    (diff : before.overlay fields ≠ after.overlay fields) (p : List Step) :
    delta (ParentOnly.source children root) (some (.object (before.overlay fields)))
      (some (.object (after.overlay fields))) p ↔ p = [] := by
  constructor
  · exact fun hit => Classical.byContradiction fun ne =>
      hit (ParentOnly.below_parent children root before after fields domain p ne)
  · rintro rfl
    simpa [delta, ParentOnly.source, follow, read?] using diff

variable (g : X → Plan N X I J C)

def publicRead (s : Memory N X I J C) := read (g s.shape) s.shape s.raw

-- A validator may depend on the effective rule and the public
-- values at its own sources. Errors are outputs only.
def validate (rule : X → A) (keys : List String) {E : Type}
    (check : A → List (Option (Value N)) → E) (s : Memory N X I J C) :=
  check (rule s.shape) (keys.map (publicRead g s))

theorem cause (rule : X → A) (keys : List String) {E : Type}
    (check : A → List (Option (Value N)) → E) (s t : Memory N X I J C)
    (diff : validate g rule keys check s ≠ validate g rule keys check t) :
    rule s.shape ≠ rule t.shape ∨ ∃ k ∈ keys, delta (publicRead g) s t k := by
  apply Classical.byContradiction
  intro no
  simp [delta] at no
  apply diff
  unfold validate
  rw [no.1, List.map_congr_left no.2]

theorem missing (s : Memory N X I J C) (k : String) (hidden :
    active (g s.shape) s.shape k = false ∨
      Field.read ((g s.shape).rule s.shape k) (s.raw.read k) = none) :
    publicRead g s k = none := by
  rcases hidden with h | h
  · exact off _ _ _ _ h
  · simp [publicRead, read, Lifecycle.observe, h]

theorem output_fixed [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (s : Memory N X I J C) {E : Type} (report : Memory N X I J C → E) :
    (Changing.step g s, report (Changing.step g s)) = (s, report s) ↔ Changing.step g s = s := by
  exact ⟨fun e => congrArg Prod.fst e, fun e => by rw [e]⟩

#print axioms witness
#print axioms cancel_iff
#print axioms ancestors
#print axioms extras
#print axioms cause
#print axioms missing
#print axioms output_fixed

end Wave.StepWave.Integrated.Effects
