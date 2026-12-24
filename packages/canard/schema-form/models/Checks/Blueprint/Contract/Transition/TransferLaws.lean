import Wave.StepWave.Engine
import Checks.Blueprint.Contract.Transition.RouteLaws

namespace Checks.Blueprint.Contract.Transition

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw Change)
open Wave.StepWave.Form.Origin
open Wave.StepWave.Activity.Extras.Nested (Names Data)

variable {N : Type}
open Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (Channel Plan active seenF seenH)
open Wave.StepWave.Activity.Extras.Nested (allowed)
open Wave.StepWave.Form.Schema (atSite namesAt depthOf pathsOf)
open Wave.Algebra.Value.Protection

variable {D I J : Type} {C : Channel N} (a : Program N D I J C)
local instance : DecidableEq Step := Schema.eqStep

open Wave.StepWave.Form.Program

variable (t : Full N (Layout D) I J C)

theorem fromLeaf (p q : Addr) (present : (atSite t.1.1.shape (p ++ q)).isSome = true)
    (held : t.1.1.held (a.key (p ++ q)) = true) : claimAt a t p q = true := by
  induction q generalizing p with
  | nil => simp [claimAt] at *; exact ⟨held,present⟩
  | cons j q ih =>
    rw [claimAt,Bool.or_eq_true]
    exact Or.inr (ih (p ++ [j]) (by simpa using present) (by simpa using held))

theorem moved (closing : List Addr) (d : Interior) (k : String) (j : Step) (q : Addr)
    (closed : a.addr k ∈ closing)
    (live : (atSite t.1.1.shape (a.addr k ++ j :: q)).isSome = true)
    (held : t.1.1.held (a.key (a.addr k ++ j :: q)) = true) :
    moveMarks a t closing d k j q = true := by
  have h := fromLeaf a t [] (a.addr k ++ j :: q) live held
  simp [moveMarks,closed,h]

-- The private subtree and its nested extra owners have one source.
-- Writing below the first inactive edge cannot split their provenance.
open Frozen (inherits continuing restore owners)

theorem hiddenKey (before after : Names) (choose : Addr → Raw N) (old : Raw N)
    (p tail : Addr) (o : Object String (Value N)) (k : String) (n : Nat)
    (off : (before p).has k = false) (still : (after p).has k = false) :
    let prior := (read? old p).join
    let container := restore before after choose (n+1) p prior (some (.object o))
    (Value.fields container).read k =
      (if inherits before after choose old p (.key k :: tail)
        then Value.fields prior else o).read k := by
  simp only [Frozen.object _ _ _ _ _ _ _ _ off still, inherits,allowed,off,still]
  rfl

theorem hiddenSlot (before after : Names) (choose : Addr → Raw N) (old : Raw N)
    (p tail : Addr) (a : Rows N) (i : Fin a.length) (n : Nat)
    (off : before.slot p i.val = false) (still : after.slot p i.val = false)
    (retained : a.length = (positions (choose p)).length)
    (same : continuing choose p (read? old p).join = true)
    (prev : i.val < (positions (read? old p).join).length) :
    let prior := (read? old p).join
    let result := restore before after choose (n+1) p prior (some (.array a))
    inherits before after choose old p (.index i.val :: tail) = true ∧
      (read? result [.index i.val]).join = (read? prior [.index i.val]).join := by
  refine ⟨?_,Frozen.slot _ _ _ _ _ _ _ _ same prev off still⟩
  simp [inherits,allowed,off,still,same,prev,← retained]

theorem inheritedOwner (x y : Layout D) (keep : Addr → Bool) (old fresh : Data N) (q : Addr)
    (off : atSite x q = none) (still : atSite y q = none) :
    let data := owners x y keep old fresh
    (data q,data.slot q) = if keep q then (old q,old.slot q) else (fresh q,fresh.slot q) := by
  cases h : keep q <;> simp [owners,off,still,h]

-- While a terminal opens, its current shape limits inheritance.
-- A blocked step at any live prefix can only read the new supply.
theorem openingCut (live : Names) (p q : Addr) (j : Step)
    (origin prior stored : Raw N) (route : Partition.inside live p q = true)
    (cut : admits (read? origin q).join j = false) :
    (read? (Value.Protection.fill stored (mix (Partition.inside live p) origin prior))
      (q ++ [j])).join = (read? stored (q ++ [j])).join := by
  induction q generalizing p origin prior stored with
  | nil =>
    change admits origin j = false at cut
    change child (Value.Protection.fill stored _) j = child stored j
    rw [Value.Protection.fill,down _ _ _ _ rfl,down _ _ _ _ rfl]
    cases h : admits stored j with
    | true =>
      simp only [cut,Bool.false_eq_true,ite_false,ite_true]
      exact none_right _
    | false => simp [blocked _ _ h]
  | cons k q ih =>
    obtain ⟨on,rest⟩ := Bool.and_eq_true_iff.mp route
    rw [show k :: q = [k] ++ q from rfl,read_join_append] at cut
    have ok : admits origin k = true := by
      cases h : admits origin k with
      | true => rfl
      | false =>
        change admits (read? (child origin k) q).join j = false at cut
        rw [blocked _ _ h,Value.Observation.empty] at cut
        contradiction
    rw [show (k :: q) ++ [j] = [k] ++ (q ++ [j]) from rfl,read_join_append,read_join_append stored]
    change (read? (child (Value.Protection.fill stored _) k) _).join =
      (read? (child stored k) _).join
    rw [Value.Protection.fill,down _ _ _ _ rfl,down _ _ _ _ rfl,ite_eq_left ok]
    cases h : admits stored k with
    | false => simp [blocked _ _ h]
    | true =>
      simp only [ite_true]
      have step : (fun s => Partition.inside live p (k :: s)) = Partition.inside live (p ++ [k]) := by
        funext s; simp [Partition.inside,on]
      rw [step]
      exact ih _ _ _ _ rest cut

#print axioms openingCut

#print axioms hiddenKey
#print axioms hiddenSlot
#print axioms inheritedOwner

#print axioms fromLeaf
#print axioms moved

end Checks.Blueprint.Contract.Transition
