import Wave.StepWave.Form.Program
import Wave.StepWave.Bounded

namespace Wave.StepWave.Form.Checked

open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Activity.Extras.Nested (prune)
open Wave.StepWave.Integrated (Channel)

variable {N D I J : Type} {C : Channel N}
    [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] [DecidableEq D]
    (a : Program N D I J C)

abbrev State (N D I J : Type) (C : Channel N) := Full N (Layout D) I J C

-- The auxiliary list only bounds the previous observations to inspect.
-- An inner none stops the search with a structural failure.
abbrev Cursor (N D I J : Type) (C : Channel N) := Option (State N D I J C × List String)

def ready (t : State N D I J C) (prior : List String) : Prop :=
  (∀ k, k ∉ prior → t.1.1.lastF k = none ∧ t.1.1.lastH k = none) ∧
  aligned a.model t.1.1 ∧ prune (namesAt t.1.1.shape) t.2 = t.2 ∧
  t.1.1.shape.isSome = true

def valid : Cursor N D I J C → Prop
  | none => True
  | some (t,ks) => ready a t ks

def stop : Cursor N D I J C → Bool
  | none => true
  | some (t,ks) => a.stable t ks

def step : Cursor N D I J C → Cursor N D I J C
  | none => none
  | some (t,ks) =>
    if a.stable t ks then some (t,ks)
    else (a.checked t).map fun u => (u,(a.frame t.1.1.shape).keys)

def search (t : State N D I J C) (prior : List String) (budget : Nat) :=
  Bounded.search (step a) (stop a) (some (t,prior)) budget

variable (t : State N D I J C) (ks : List String)

theorem fixed (ok : ready a t ks) :
    a.stable t ks = true ↔ a.checked t = some t :=
  a.verified t ks ok.1 ok.2.1 ok.2.2.1 ok.2.2.2

omit [DecidableEq D] in
theorem next (u : State N D I J C) (h : a.checked t = some u) :
    u = a.wave t ∧ ready a u (a.frame t.1.1.shape).keys := by
  change (if (a.wave t).1.1.shape.isSome then some (a.wave t) else none) = some u at h
  split at h
  · rename_i hit
    obtain rfl := Option.some.inj h
    exact ⟨rfl,a.previous t,a.aligned_after t,a.apart t,hit⟩
  · contradiction

theorem verified (c : Cursor N D I J C) (ok : valid a c) :
    valid a (step a c) ∧ (stop a c = true ↔ step a c = c) := by
  match c with
  | none => exact ⟨trivial,⟨fun _ => rfl,fun _ => rfl⟩⟩
  | some (s,p) =>
    have test := fixed a s p ok
    simp only [step,stop]
    cases h : a.stable s p with
    | true => simpa using ok
    | false =>
      have ne := mt test.mpr (by simp [h])
      cases v : a.checked s with
      | none => simp [valid]
      | some u =>
        have diff : u ≠ s := fun eq => ne (by rw [v,eq])
        simp [valid,(next a s u v).2,diff]

-- A mathematical prefix. No second search or second stopping rule.
def trace (c : Cursor N D I J C) : Nat → Cursor N D I J C
  | 0 => c
  | n+1 => step a (trace c n)

theorem invariant (c : Cursor N D I J C) (ok : valid a c) (i : Nat) :
    valid a (trace a c i) := by
  induction i with
  | zero => exact ok
  | succ i ih => exact (verified a _ ih).1

theorem first (c : Cursor N D I J C) (ok : valid a c)
    (budget : Nat) (out : Cursor N D I J C) :
    Bounded.search (step a) (stop a) c budget = some out ↔
      ∃ i ≤ budget, trace a c i = out ∧ step a out = out ∧
        ∀ j < i, trace a c (j+1) ≠ trace a c j := by
  have shift (c : Cursor N D I J C) (j : Nat) : trace a c (j+1) = trace a (step a c) j := by
    induction j with
    | zero => rfl
    | succ j ih => exact congrArg (step a) ih
  induction budget generalizing c with
  | zero =>
    rw [Bounded.search]
    simp only [Nat.le_zero,trace,Option.ite_none_right_eq_some]
    simp [(verified a c ok).2]
    constructor
    · rintro ⟨h,rfl⟩; exact ⟨rfl,h⟩
    · rintro ⟨rfl,h⟩; exact ⟨h,rfl⟩
  | succ n ih =>
    rw [Bounded.search]
    by_cases same : step a c = c
    · rw [ite_eq_left ((verified a c ok).2.mpr same)]
      constructor
      · intro h
        exact ⟨0,Nat.zero_le _,Option.some.inj h,by rw [← Option.some.inj h,same],by simp⟩
      · rintro ⟨i,_,eq,_,earlier⟩
        cases i with
        | zero => exact congrArg some eq
        | succ i => exact False.elim (earlier 0 (Nat.zero_lt_succ _) same)
    · rw [ite_eq_right (mt (verified a c ok).2.mp same)]
      refine Iff.trans (ih (step a c) (verified a c ok).1) ?_
      constructor
      · rintro ⟨i,le,eq,stable,early⟩
        refine ⟨i+1,Nat.succ_le_succ le,(shift c i).trans eq,stable,?_⟩
        intro j lt
        cases j with
        | zero => exact same
        | succ j => rw [shift c (j+1),shift c j]; exact early j (Nat.lt_of_succ_lt_succ lt)
      · rintro ⟨i,le,eq,stable,early⟩
        cases i with
        | zero => exact False.elim (same (by change c = out at eq; rw [eq,stable]))
        | succ i =>
          refine ⟨i,Nat.le_of_succ_le_succ le,(shift c i).symm.trans eq,stable,?_⟩
          intro j lt
          rw [← shift c (j+1),← shift c j]
          exact early _ (Nat.succ_lt_succ lt)

variable (ok : ready a t ks) (budget : Nat)
include ok

theorem exhausted :
    search a t ks budget = none ↔
      ∀ i ≤ budget, trace a (some (t,ks)) (i+1) ≠ trace a (some (t,ks)) i := by
  let c := some (t,ks)
  have h := Bounded.exhausted_iff (step a) (stop a) (trace a c)
    (fun _ => rfl) (fun i => (verified a _ (invariant a c ok i)).2) 0 budget
  simp only [Nat.zero_add] at h
  exact h

theorem settled (u : State N D I J C) (prev : List String)
    (hit : search a t ks budget = some (some (u,prev))) :
    a.checked u = some u := by
  obtain ⟨i,_,eq,same,_⟩ := (first a (some (t,ks)) ok budget _).mp hit
  have h := invariant a (some (t,ks)) ok i
  rw [eq] at h
  exact (fixed a u prev h).mp ((verified a _ h).2.mpr same)

theorem failed (hit : search a t ks budget = some none) :
    ∃ i < budget, ∃ u prev, trace a (some (t,ks)) i = some (u,prev) ∧
      a.checked u = none := by
  obtain ⟨i,le,eq,_,earlier⟩ := (first a (some (t,ks)) ok budget _).mp hit
  cases i with
  | zero => contradiction
  | succ j =>
    have diff := earlier j (Nat.lt_succ_self _)
    rw [trace] at eq diff
    cases h : trace a (some (t,ks)) j with
    | none => rw [h] at diff; exact False.elim (diff rfl)
    | some p =>
      obtain ⟨u,prev⟩ := p
      refine ⟨j,le,u,prev,h,?_⟩
      rw [h,step] at eq
      split at eq
      · contradiction
      · simpa using eq

#print axioms fixed
#print axioms next
#print axioms verified
#print axioms invariant
#print axioms first
#print axioms exhausted
#print axioms settled
#print axioms failed
end Wave.StepWave.Form.Checked
