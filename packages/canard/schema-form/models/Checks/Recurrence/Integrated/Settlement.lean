import Checks.Recurrence.Integrated.Laws
import Wave.StepWave.Bounded

namespace Wave.StepWave.Integrated

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.AfterWrite

variable {N X I J : Type} {C : Channel N} (g : Plan N X I J C) (s : Memory N X I J C)

-- Conditions needed to compute a full comparison by scanning keys.
-- They are derived below for initialization, edits and every wave.
def valid : Prop :=
  (∀ k, active g s.shape k = false → s.held k = false) ∧
  (∀ k, k ∉ g.keys → s.lastF k = none ∧ s.lastH k = none)

theorem initial_valid (input : Fields N) : valid g (initial g input) := by
  refine ⟨?_, fun _ _ => ⟨rfl, rfl⟩⟩
  intro k h
  change (!false && (read g (initial g input).shape (initial g input).raw k).isSome) = false
  rw [off g _ _ _ h]
  rfl

theorem edit_valid (input : Fields N) (prior : valid g s) : valid g (edit g s input) := by
  refine ⟨?_, prior.2⟩
  intro k h
  change (!active g s.shape k && (read g (edit g s input).shape (edit g s input).raw k).isSome) = false
  rw [off g _ _ _ h]
  simp

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

theorem next_valid : valid g (wave g s) :=
  ⟨support g s _, outside g s⟩

theorem valid_run (prior : valid g s) (n : Nat) : valid g (run g s n) := by
  cases n with
  | zero => exact prior
  | succ n => exact next_valid g _

theorem silent (f : seenF g s = s.lastF) (h : seenH g s = s.lastH) : proposal g s = s.raw := by
  have a (k : String) : ask g s k = none := by
    rw [ask, evaluateDerived, ← f, onChange_same]; rfl
  have b (k : String) : request g s k = none := by
    rw [request, ← h, onChange_same]
  have skip (ks : List String) : ks.foldl (fun acc _ => acc) s.raw = s.raw := by
    induction ks <;> simp_all
  simp [proposal, base, a, b, skip]

-- No equality on raw trees, callback bodies, or a second copy of
-- protected values is required for the fixed-point test.
theorem fixed_iff (aligned : ∀ k, active g s.shape k = false → s.held k = false) :
    wave g s = s ↔
      g.resolve (read g s.shape s.raw) = s.shape ∧
      seenF g s = s.lastF ∧ seenH g s = s.lastH := by
  constructor
  · intro eq
    have result := evaluated g s (proposal g s)
    rw [← wave, eq] at result
    exact ⟨result, congrArg Memory.lastF eq, congrArg Memory.lastH eq⟩
  · rintro ⟨stable, f, h⟩
    have shape : (wave g s).shape = s.shape := by
      change g.resolve (read g s.shape (restore s.raw s.held (proposal g s))) = _
      rw [silent g s f h, Mask.self, stable]
    have original : (wave g s).raw = s.raw := by
      apply Object.ext
      intro k
      cases a : active g s.shape k with
      | false =>
        apply frozen g s _ k a
        rw [← wave, shape, a]
      | true => rw [wave, continuing g s _ k a, silent g s f h, Mask.self]
    have held : (wave g s).held = s.held := by
      funext k
      change (active g (wave g s).shape k &&
        (if active g s.shape k then s.held k else (grant g s (wave g s).shape k).isSome)) = _
      rw [shape]
      cases a : active g s.shape k <;> simp [a, aligned]
    change Memory.mk (wave g s).raw (wave g s).shape (wave g s).held (seenF g s) (seenH g s) = s
    rw [original, shape, held, f, h]

-- Clearing protection after settlement cannot cause a delayed write.
theorem release (fixed : wave g s = s) :
    wave g {s with held := fun _ => false} = {s with held := fun _ => false} := by
  have ok := next_valid g s
  rw [fixed] at ok
  exact (fixed_iff g _ (fun _ _ => rfl)).mpr ((fixed_iff g s ok.1).mp fixed)

-- Only the actual structure comparison needs to be decidable.
theorem fixed_on (ks : List String) (all : ∀ k ∈ g.keys, k ∈ ks)
    (aligned : ∀ k, active g s.shape k = false → s.held k = false)
    (covered : ∀ k, k ∉ ks → s.lastF k = none ∧ s.lastH k = none) (same : Bool)
    (exactTest : same = true ↔ g.resolve (read g s.shape s.raw) = s.shape) :
    (same && ks.all fun k => decide (seenF g s k = s.lastF k ∧ seenH g s k = s.lastH k))
      = true ↔ wave g s = s := by
  rw [fixed_iff g s aligned]
  simp only [Bool.and_eq_true, exactTest, decide_eq_true_eq, List.all_eq_true]
  refine and_congr_right fun _ => ?_
  constructor
  · intro same
    have each (k : String) : seenF g s k = s.lastF k ∧ seenH g s k = s.lastH k := by
      by_cases hit : k ∈ ks
      · exact same k hit
      · obtain ⟨a,b⟩ := outside g s k (fun h => hit (all k h))
        obtain ⟨c,d⟩ := covered k hit
        exact ⟨a.trans c.symm, b.trans d.symm⟩
    exact ⟨funext fun k => (each k).1, funext fun k => (each k).2⟩
  · rintro ⟨f,h⟩ k _
    exact ⟨congrFun f k, congrFun h k⟩

variable [DecidableEq X]

def stable : Bool :=
  decide (g.resolve (read g s.shape s.raw) = s.shape) &&
    g.keys.all fun k => decide (seenF g s k = s.lastF k ∧ seenH g s k = s.lastH k)

theorem test (ok : valid g s) : stable g s = true ↔ wave g s = s :=
  fixed_on g s g.keys (fun _ h => h) ok.1 ok.2 _ decide_eq_true_iff

theorem limit (ok : valid g s) (budget : Nat) :
    Wave.StepWave.Bounded.search (fun x => wave g x) (fun x => stable g x) s budget = none ↔
      ∀ n ≤ budget, run g s (n+1) ≠ run g s n := by
  simpa only [Nat.zero_add, run] using Wave.StepWave.Bounded.exhausted_iff
    (fun x => wave g x) (fun x => stable g x) (fun i => run g s i) (fun _ => rfl)
    (fun n => test g _ (valid_run g s ok n)) 0 budget

#print axioms initial_valid
#print axioms edit_valid
#print axioms next_valid
#print axioms valid_run
#print axioms silent
#print axioms fixed_iff
#print axioms release
#print axioms fixed_on
#print axioms test
#print axioms limit

end Wave.StepWave.Integrated
