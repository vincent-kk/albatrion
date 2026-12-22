import Wave.StepWave.Form.Settlement.Compact
import Wave.StepWave.Form.Input.NestedEdit
import Wave.StepWave.Form.Input.Supply

namespace Wave.StepWave.Form.Transition

open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Integrated (Channel)
open Wave.StepWave.Form.Schema (namesAt depthOf)

abbrev Frame := Checked.State

variable {N D I J : Type} {C : Channel N} (a : Program N D I J C)
  [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] [DecidableEq D]

-- Outer none is a wave limit. Inner none includes failure to build
-- the very first layout. Only a pair of successes contains a state.
def attempt (start : Option (Frame N D I J C)) (past : List String) (budget : Nat) :=
  match start with
  | none => some none
  | some t =>
    if t.1.1.shape.isSome then Compact.run a t past budget else some none

variable (start : Option (Frame N D I J C)) (past : List String) (budget : Nat)

def prepared : Prop :=
  ∀ t, start = some t → t.1.1.shape.isSome = true → Checked.ready a t past

theorem success (ok : prepared a start past) (u : Frame N D I J C)
    (hit : attempt a start past budget = some (some u)) :
    a.checked u = some u := by
  cases start with
  | none => simp [attempt] at hit
  | some t =>
    simp only [attempt] at hit
    split at hit
    · rename_i valid
      rw [Compact.outcome] at hit
      obtain ⟨result,found,eq⟩ := Option.map_eq_some_iff.mp hit
      obtain ⟨⟨v,prev⟩,rfl,rfl⟩ := Option.map_eq_some_iff.mp eq
      exact Checked.settled a t past (ok t rfl valid) budget v prev found
    · simp at hit

theorem more {S : Type} (f : S → S) (test : S → Bool) (s out : S) (n m : Nat)
    (done : Bounded.search f test s n = some out) (le : n ≤ m) :
    Bounded.search f test s m = some out := by
  induction n generalizing s m with
  | zero =>
    rw [Bounded.search] at done
    rw [Bounded.search.eq_def]
    split at done
    · rename_i yes; rw [ite_eq_left yes]; exact done
    · contradiction
  | succ n ih =>
    cases m with
    | zero => omega
    | succ m =>
      rw [Bounded.search] at done ⊢
      split at done
      · rename_i h; rw [ite_eq_left h]; exact done
      · rename_i h; rw [ite_eq_right h]; exact ih _ _ done (by omega)

theorem persistent (result : Option (Frame N D I J C))
    (done : attempt a start past budget = some result) (m : Nat) (le : budget ≤ m) :
    attempt a start past m = some result := by
  cases start with
  | none => exact done
  | some t =>
    simp only [attempt] at done ⊢
    split
    · rename_i valid
      rw [ite_eq_left valid] at done
      unfold Compact.run at *
      obtain ⟨out,hit,rfl⟩ := Option.map_eq_some_iff.mp done
      rw [more _ _ _ _ _ m hit le]; rfl
    · rename_i invalid
      rw [ite_eq_right invalid] at done
      exact done

variable (snapshot : Raw N → Raw N) (input : Raw N)

def initial :=
  let x := a.graph.table (snapshot input) a.fuel
  Supply.beginWith (a.fallback x) a (snapshot input) input

def boot := attempt a (initial a snapshot input) [] budget

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] [DecidableEq D] in
theorem fresh : prepared a (initial a snapshot input) [] := by
  intro t started valid
  unfold initial Supply.beginWith at started
  dsimp only at started
  split at started
  · obtain rfl := Option.some.inj started
    refine ⟨fun _ _ => ⟨rfl,rfl⟩,Tree.initial (a.attached _) _ _,?_,valid⟩
    exact Activity.Extras.Nested.prune_twice _ _
  · contradiction

theorem booted (u : Frame N D I J C)
    (hit : boot a budget snapshot input = some (some u)) :
    a.checked u = some u :=
  success a _ _ budget (fresh a snapshot input) u hit

variable (t : Frame N D I J C) (c : ObjectRoute.Command N)

def edit := attempt a (some (NestedEdit.submit c a t)) (a.frame t.1.1.shape).keys budget

theorem edited (prior : a.checked t = some t) (u : Frame N D I J C)
    (hit : edit a budget t c = some (some u)) :
    a.checked u = some u := by
  apply success a _ _ budget _ u hit
  intro r h live
  obtain rfl := Option.some.inj h
  exact NestedEdit.ready c a t _ (Checked.next a t t prior).2.1 live

-- A moved field may inherit a previous observation at another name.
-- Only the finite coverage of these observations matters to the test.
theorem atomic (prior : a.checked t = some t) (p : Addr) (e : Edit N)
    (supply : Layout D → Raw N → Raw N × Activity.Extras.Nested.Data N)
    (origin : String → Option String)
    (cover : ∀ k l, origin k = some l → l ∈ (a.frame t.1.1.shape).keys → k ∈ past)
    (u : Frame N D I J C)
    (hit : attempt a (some (change a.model namesAt depthOf t p e supply origin)) past budget =
      some (some u)) : a.checked u = some u := by
  apply success a _ _ budget _ u hit
  intro r h live
  obtain rfl := Option.some.inj h
  have ok := (Form.atomic a.model namesAt depthOf t p e supply origin).2.2
  refine ⟨?_,ok.1,ok.2,live⟩
  intro k out
  change (origin k).bind t.1.1.lastF = none ∧ (origin k).bind t.1.1.lastH = none
  cases eq : origin k with
  | none => exact ⟨rfl,rfl⟩
  | some l => exact (Checked.next a t t prior).2.1 l (fun h => out (cover k l eq h))

#print axioms success
#print axioms more
#print axioms persistent
#print axioms fresh
#print axioms booted
#print axioms edited
#print axioms atomic
end Wave.StepWave.Form.Transition
