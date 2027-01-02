import Wave.StepWave.Form.Settlement.Checked
import Wave.StepWave.Integrated.Observation

namespace Wave.StepWave.Form.Compact

open Wave.StepWave.Tree (context evaluator)
open Wave.StepWave.Integrated (Channel seenF seenH)
open Checked (State Cursor)

variable {N D I J : Type} {C : Channel N} (a : Program N D I J C)

def clean (t : State N D I J C) (past : List String) : Bool :=
  past.all fun k => decide (k ∈ (a.frame t.1.1.shape).keys) ||
    (t.1.1.lastF k).isNone && (t.1.1.lastH k).isNone

abbrev Small (N D I J : Type) (C : Channel N) := Option (State N D I J C × Bool)

def pack : Cursor N D I J C → Small N D I J C
  | none => none
  | some (t,past) => some (t,clean a t past)

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] [DecidableEq D]

theorem split_test (t : State N D I J C) (past : List String) :
    a.stable t past = (a.stable t [] && clean a t past) := by
  let f := evaluator (a.attached t.2) t.1.1.shape
  let c := context (a.attached t.2) t.1.1
  let same := fun k => seenF f c k = t.1.1.lastF k ∧ seenH f c k = t.1.1.lastH k
  have eq : (∀ k ∈ f.keys, same k) →
      ((∀ k ∈ past, same k) ↔ clean a t past = true) := by
    intro curr
    simp only [clean,List.all_eq_true,Bool.or_eq_true,decide_eq_true_eq,
      Bool.and_eq_true,Option.isNone_iff_eq_none]
    apply forall_congr'
    intro k
    apply forall_congr'
    intro _
    change same k ↔ k ∈ f.keys ∨ _
    by_cases mem : k ∈ f.keys
    · simp [mem,curr k mem]
    · obtain ⟨hf,hh⟩ := Integrated.outside f c k mem
      simp only [same,hf,hh,mem,false_or]
      exact and_congr eq_comm eq_comm
  apply Bool.eq_iff_iff.mpr
  unfold Program.stable
  simp only [List.all_append,List.append_nil,Bool.and_eq_true,List.all_eq_true,
    decide_eq_true_eq,and_assoc]
  refine and_congr_right fun curr => ?_
  exact (and_congr_left fun _ => eq curr).trans and_comm

def stop : Small N D I J C → Bool
  | none => true
  | some (t,bit) => bit && a.stable t []

def step : Small N D I J C → Small N D I J C
  | none => none
  | some (t,_) => (a.checked t).map fun u => (u,clean a u (a.frame t.1.1.shape).keys)

variable (c : Cursor N D I J C)

theorem test : stop a (pack a c) = Checked.stop a c := by
  match c with
  | none => rfl
  | some (t,past) => rw [pack,stop,Bool.and_comm,← split_test]; rfl

-- Search only advances a cursor for which the stopping test failed.
theorem advance (go : Checked.stop a c ≠ true) :
    step a (pack a c) = pack a (Checked.step a c) := by
  match c with
  | none => rfl
  | some (t,past) =>
    change a.stable t past ≠ true at go
    rw [Checked.step,pack,step,ite_eq_right go]
    cases a.checked t <;> rfl

theorem verified (ok : Checked.valid a c) :
    stop a (pack a c) = true ↔ step a (pack a c) = pack a c := by
  rw [test]
  match c with
  | none => exact iff_of_true rfl rfl
  | some (t,past) =>
    rw [Checked.stop,pack,step]
    constructor
    · intro yes
      have cleanPast := (Bool.and_eq_true_iff.mp ((split_test a t past).symm.trans yes)).2
      have cleanNow : clean a t (a.frame t.1.1.shape).keys = true := by
        simp [clean,List.all_eq_true]
        exact fun _ h => Or.inl h
      rw [(Checked.fixed a t past ok).mp yes,Option.map_some,cleanNow,cleanPast]
    · cases h : a.checked t with
      | none => intro; contradiction
      | some u =>
        intro eq
        have same : u = t := congrArg Prod.fst (Option.some.inj eq)
        exact (Checked.fixed a t past ok).mpr (by rw [h,same])

theorem advance_valid (ok : Checked.valid a c) :
    step a (pack a c) = pack a (Checked.step a c) := by
  by_cases done : Checked.stop a c = true
  · rw [(Checked.verified a c ok).2.mp done]
    exact (verified a c ok).mp ((test a c).trans done)
  · exact advance a c done

theorem search (budget : Nat) :
    Bounded.search (step a) (stop a) (pack a c) budget =
      (Bounded.search (Checked.step a) (Checked.stop a) c budget).map (pack a) := by
  induction budget generalizing c with
  | zero => rw [Bounded.search,Bounded.search,test]; split <;> rfl
  | succ n ih =>
    rw [Bounded.search,Bounded.search,test]
    split
    · rfl
    · rename_i go; rw [advance a c go]; exact ih _

-- The bit is consumed by the test. A successful result needs only
-- the form state, and the two kinds of failure remain distinct.
def run (t : State N D I J C) (past : List String) (budget : Nat) :=
  (Bounded.search (step a) (stop a) (some (t,clean a t past)) budget).map (Option.map Prod.fst)

theorem outcome (t : State N D I J C) (past : List String) (budget : Nat) :
    run a t past budget = (Checked.search a t past budget).map (Option.map Prod.fst) := by
  have h := search a (some (t,past)) budget
  change (Bounded.search (step a) (stop a) (pack a (some (t,past))) budget).map _ = _
  rw [h,← Checked.search]
  cases Checked.search a t past budget with
  | none => rfl
  | some v => cases v <;> rfl

#print axioms split_test
#print axioms test
#print axioms advance
#print axioms verified
#print axioms advance_valid
#print axioms search
#print axioms outcome
end Wave.StepWave.Form.Compact
