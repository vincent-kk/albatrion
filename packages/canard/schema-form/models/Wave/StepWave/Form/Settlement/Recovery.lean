import Wave.StepWave.Form.Settlement.Boundary

namespace Wave.StepWave.Form.Recovery

open Wave.StepWave.Tree (Raw)
open Wave.StepWave.Integrated (Channel)
open Transition (Frame)

abbrev Saved (N D I J : Type) (C : Channel N) :=
  Wave.Schema.Lifecycle.Form N (Frame N D I J C)

variable {N D I J : Type} {C : Channel N}

-- Project only the state available to the next operation. The caller
-- keeps the outcome of the bounded attempt to distinguish both errors.
def retain (old : Option (Saved N D I J C)) (base : Raw N)
    (out : Option (Option (Frame N D I J C))) : Option (Saved N D I J C) :=
  match out with
  | some (some u) => some ⟨base,u⟩
  | _ => old

theorem failure (old : Option (Saved N D I J C)) (base : Raw N)
    (out : Option (Option (Frame N D I J C))) (failed : out.join = none) :
    retain old base out = old := by
  cases out with
  | none => rfl
  | some x => change x = none at failed; subst x; rfl

variable (a : Program N D I J C)
  [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] [DecidableEq D]
  (budget : Nat) (snapshot : Raw N → Raw N)

-- Structure fuel is part of the program. Only the wave budget varies.
-- Reaching either inner result fixes it at every larger wave budget.
theorem outcome (old : Option (Saved N D I J C)) (base : Raw N)
    (input : Option (Frame N D I J C)) (past : List String)
    (ready : Transition.prepared a input past) :
    let run := Transition.attempt a input past
    let next := retain old base (run budget)
    match run budget with
    | none => next = old ∧ ∀ n ≤ budget, run n = none
    | some none => next = old ∧ ∀ n ≥ budget, run n = some none
    | some (some u) =>
      next = some ⟨base,u⟩ ∧ a.checked u = some u ∧ ∀ n ≥ budget, run n = some (some u) := by
  intro run
  dsimp only
  cases hit : run budget with
  | none =>
    refine ⟨rfl,?_⟩
    intro n le
    cases prior : run n with
    | none => rfl
    | some u =>
      have h : run budget = some u := Transition.persistent a input past n u prior budget le
      rw [hit] at h
      contradiction
  | some result =>
    have same := Transition.persistent a input past budget result hit
    cases result with
    | none => exact ⟨rfl,same⟩
    | some u => exact ⟨rfl,Transition.success a input past budget ready u hit,same⟩

def start (old : Option (Saved N D I J C)) (input : Raw N) :=
  retain old input (Transition.boot a budget snapshot input)

def reset (s : Saved N D I J C) := start a budget snapshot (some s) s.initial

def change (s : Saved N D I J C) (c : ObjectRoute.Command N) :=
  retain (some s) s.initial (Transition.edit a budget s.current c)

theorem unavailable (input : Raw N) :
    start a budget snapshot none input = none ↔
      (Transition.boot a budget snapshot input).join = none := by
  unfold start
  cases Transition.boot a budget snapshot input with
  | none => simp [retain]
  | some r => cases r <;> simp [retain]

theorem restart (old : Option (Saved N D I J C)) (input : Raw N) :
    start a budget snapshot old input = old ∧
      (Transition.boot a budget snapshot input).join = none ∨
    ∃ t, start a budget snapshot old input = some ⟨input,t⟩ ∧ a.checked t = some t ∧
      start a budget snapshot none input = some ⟨input,t⟩ := by
  unfold start
  cases hit : Transition.boot a budget snapshot input with
  | none => exact .inl ⟨rfl,rfl⟩
  | some r =>
    cases r with
    | none => exact .inl ⟨rfl,rfl⟩
    | some t => exact .inr ⟨t,rfl,Transition.booted a budget snapshot input t hit,rfl⟩

variable (s : Saved N D I J C) (prior : a.checked s.current = some s.current)

include prior in
theorem ordinary (c : ObjectRoute.Command N) :
    ∃ u, change a budget s c = some u ∧ u.initial = s.initial ∧ a.checked u.current = some u.current := by
  unfold change
  cases hit : Transition.edit a budget s.current c with
  | none => exact ⟨s,rfl,rfl,prior⟩
  | some r =>
    cases r with
    | none => exact ⟨s,rfl,rfl,prior⟩
    | some t => exact ⟨⟨s.initial,t⟩,rfl,rfl,Transition.edited a budget s.current c prior t hit⟩

include prior in
theorem resetState :
    ∃ u, reset a budget snapshot s = some u ∧ u.initial = s.initial ∧ a.checked u.current = some u.current := by
  rcases restart a budget snapshot (some s) s.initial with ⟨eq,_⟩ | ⟨t,eq,ok,_⟩
  · exact ⟨s,eq,rfl,prior⟩
  · exact ⟨⟨s.initial,t⟩,eq,rfl,ok⟩

-- A failed edit can be removed before any continuation on the form.
-- This says nothing about effects in the host language.
theorem retry (c : ObjectRoute.Command N) (failed : (Transition.edit a budget s.current c).join = none)
    {R : Type} (next : Saved N D I J C → Option R) :
    (change a budget s c).bind next = next s := by
  rw [change,failure _ _ _ failed]; rfl

theorem history (cs : List (Nat × ObjectRoute.Command N)) (ok : a.checked s.current = some s.current) :
    let op := fun (prev : Option (Saved N D I J C)) (e : Nat × ObjectRoute.Command N) =>
      prev.bind fun u => change a e.1 u e.2
    ∃ u, cs.foldl op (some s) = some u ∧ u.initial = s.initial ∧ a.checked u.current = some u.current := by
  induction cs generalizing s with
  | nil => exact ⟨s,rfl,rfl,ok⟩
  | cons e cs ih =>
    intro op
    obtain ⟨t,eq,base,fixed⟩ := ordinary a e.1 s ok e.2
    obtain ⟨u,done,orig,stable⟩ := ih t fixed
    refine ⟨u,?_,orig.trans base,stable⟩
    change cs.foldl op (change a e.1 s e.2) = some u
    rw [eq];exact done

#print axioms outcome
#print axioms failure
#print axioms unavailable
#print axioms restart
#print axioms ordinary
#print axioms resetState
#print axioms retry
#print axioms history
end Wave.StepWave.Form.Recovery
