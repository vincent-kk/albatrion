import Checks.Recurrence.Integrated.Protection
import Checks.Recurrence.Integrated.Reset

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence

variable {N X I J : Type} {C : Channel N} (g : Plan N X I J C) (s : Memory N X I J C)

-- An encoding between settled edits only. Keep the original fields
-- (including frozen ones) and the effective structure. Reset retains
-- its baseline independently. Recompute observations without running
-- a formula or calling an injection.
def resume (raw : Fields N) (x : X) : Memory N X I J C :=
  let base : Memory N X I J C := ⟨raw, x, fun _ => false, fun _ => none, fun _ => none⟩
  {base with lastF := seenF g base, lastH := seenH g base}

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

theorem recover (fixed : wave g s = s) :
    resume g s.raw s.shape = {s with held := fun _ => false} := by
  have f : seenF g s = s.lastF := congrArg Memory.lastF fixed
  have h : seenH g s = s.lastH := congrArg Memory.lastH fixed
  change Memory.mk s.raw s.shape (fun _ => false) (seenF g s) (seenH g s) = _
  rw [f, h]

theorem resumable (raw : Fields N) (x : X) :
    wave g (resume g raw x) = resume g raw x ↔ g.resolve (read g x raw) = x := by
  rw [fixed_iff _ _ (fun _ _ => rfl)]
  exact ⟨And.left, fun eq => ⟨eq, rfl, rfl⟩⟩

theorem edit_after_fixed (fixed : wave g s = s) (input : Fields N) :
    edit g (resume g s.raw s.shape) input = edit g s input := by
  rw [recover g s fixed, edit_mask]

theorem erase_iff (t : Memory N X I J C) (a : wave g s = s) (b : wave g t = t) :
    (s.raw, s.shape) = (t.raw, t.shape) ↔
      {s with held := fun _ => false} = {t with held := fun _ => false} := by
  rw [← recover g s a, ← recover g t b]
  constructor
  · exact congrArg (fun p : Fields N × X => resume g p.1 p.2)
  · exact fun eq => congrArg (fun v => (v.raw, v.shape)) eq

-- Success at any budget suffices for the next input, including one
-- that changes the selected declarations. No proof of a uniform
-- finite budget or a unique fixed point is required.
theorem restart [DecidableEq X] (ok : valid g s) (budget : Nat) (result : Memory N X I J C)
    (found : Bounded.search (fun t => wave g t) (fun t => stable g t) s budget = some result)
    (input : Fields N) (n : Nat) :
    run g (edit g (resume g result.raw result.shape) input) n =
      run g (edit g result input) n := by
  rw [edit_after_fixed _ _ (success _ _ ok _ _ found).2]

-- A schema can discard even the structural choice at rest precisely
-- when each stored object admits at most one self-consistent choice.
theorem raw_iff (raw : Fields N) :
    (∀ a b : Memory N X I J C, wave g a = a → wave g b = b →
      a.raw = raw → b.raw = raw → a.shape = b.shape) ↔
    ∀ x y, g.resolve (read g x raw) = x → g.resolve (read g y raw) = y → x = y := by
  constructor
  · intro all x y a b
    exact all (resume g raw x) (resume g raw y) ((resumable _ _ _).mpr a)
      ((resumable _ _ _).mpr b) rfl rfl
  · intro unique a b ha hb ra rb
    have original (t : Memory N X I J C) (fixed : wave g t = t) (eq : t.raw = raw) :
        g.resolve (read g t.shape raw) = t.shape := by
      rw [← eq]
      have h := evaluated g t (proposal g t)
      rw [← wave, fixed] at h
      exact h
    exact unique _ _ (original a ha ra) (original b hb rb)

#print axioms raw_iff
#print axioms recover
#print axioms resumable
#print axioms edit_after_fixed
#print axioms erase_iff
#print axioms restart

end Wave.StepWave.Integrated
