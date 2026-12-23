import Wave.StepWave.Form.Input.NestedEdit

namespace Wave.StepWave.Form.NestedLaw

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Activity.Extras (Extras)
open Wave.StepWave.Activity.Extras.Nested (Names route prune)
open Wave.StepWave.Integrated (Channel)
open Wave.StepWave.Form.Schema (namesAt depthOf)
open NestedEdit (submit)
open ObjectRoute (Command localAt)

variable {N D I J : Type} {C : Channel N}
    (c : Command N) (a : Program N D I J C) (t : Full N (Layout D) I J C)

theorem inside (names : Names) (p q : Addr) (live : route names p q) :
    Partition.inside names p q = true := by
  induction q generalizing p with
  | nil => rfl
  | cons k q ih =>
    obtain ⟨h,rest⟩ := live
    rw [Partition.inside,h,ih _ rest];rfl

theorem bounded (x : Layout D) (ks : List String)
    (root : 0 < depthOf x) (prior : route (namesAt x) [] (ks.map Step.key)) :
    (ks.map Step.key).length < depthOf x := by
  have aux (base : Addr) (js : List String) (low : base.length < depthOf x)
      (on : route (namesAt x) base (js.map Step.key)) :
      (base ++ js.map Step.key).length < depthOf x := by
    induction js generalizing base with
    | nil => simpa using low
    | cons j js ih =>
      obtain ⟨here,rest⟩ := on
      change (namesAt x base).has j = true at here
      have more : base.length+1 < depthOf x := by
        apply Nat.lt_of_not_ge
        intro high
        rw [NestedOriginal.depth x base high j] at here
        contradiction
      have done := ih (base ++ [.key j]) (by simpa using more) rest
      simpa using done
  exact aux [] ks root prior

-- Clearing a whole subtree stays effective at every depth if no object
-- key enters there. Other parts of the layout may change freely.
theorem stays_absent (before : Names) (x : Layout D)
    (rule : Addr → Wave.Schema.Interpretation N) (fallback : Addr → Raw N)
    (p : Addr) (old : Raw N) (n : Nat)
    (continuing : ∀ q : Addr, ∀ k, (namesAt x (p ++ q)).has k = true →
      (before (p ++ q)).has k = true) :
    NestedOriginal.assemble before (namesAt x) rule fallback (Supply.keyNames x)
      n p old none = none := by
  induction n generalizing p old with
  | zero => rfl
  | succ n ih =>
    cases obj : (rule p).allows .object with
    | false => simp [NestedOriginal.assemble,obj]
    | true =>
      apply Option.isNone_iff_eq_none.mp
      apply Option.isSome_eq_false_iff.mp
      apply Bool.eq_false_iff.mpr
      intro present
      obtain ⟨k,on,hit⟩ :=
        (NestedOriginal.missing before rule fallback p old n x obj).mp present
      have was : (before p).has k = true := by
        simpa using continuing [] k (by simpa using on)
      have sub := ih (p ++ [.key k]) none (by
        intro q j
        simpa using continuing (.key k :: q) j)
      simp [Wave.Schema.Lifecycle.update,was,sub] at hit

theorem local_result (live : 0 < depthOf t.1.1.shape) (old : Extras N) (root : t.1.1.root = some (.object old))
    (ks : List String) (o : Extras N)
    (prior : route (namesAt t.1.1.shape) [] (ks.map Step.key))
    (obj : (read? (Form.apply t.1.1.root [] (ObjectEdit.edit c.1 c.2))
      (ks.map Step.key)).join = some (.object o)) (k : String) :
    let p := ks.map Step.key
    let q := p ++ [.key k]
    let u := submit c a t
    let before := namesAt t.1.1.shape
    let now := namesAt u.1.1.shape
    let cmd := localAt c ks
    let original := Ownership.originalAt (before p) (now p) cmd.1 cmd.2
      (Value.fields (read? t.1.1.root p).join) k (a.rule u.1.1.shape q) (a.fallback u.1.1.shape q)
    (∀ data, original ≠ some (.object data)) →
    (original = none → ∀ j, (now q).has j = false) →
    (∀ rows, original = some (.array rows) → ∀ i : Fin rows.length,
      before.slot q i.val = false ∧ now.slot q i.val = false) →
      (read? u.1.1.root q).join = original ∧
      u.2 p = Ownership.residual (before p) (now p) cmd.1 cmd.2 (t.2 p) := by
  intro p q u before now cmd original terminal noKeys opaqueSlots
  let v := Form.apply t.1.1.root [] (ObjectEdit.edit c.1 c.2)
  let rule := a.rule u.1.1.shape
  let fallback := a.fallback u.1.1.shape
  let keys := Supply.keyNames u.1.1.shape
  have small := bounded _ ks live prior
  let n := max (depthOf t.1.1.shape) (depthOf u.1.1.shape) - p.length - 1
  have depth : max (depthOf t.1.1.shape) (depthOf u.1.1.shape) = n+1+p.length := by
    unfold n p; omega
  have raw : u.1.1.root = NestedOriginal.assemble before now rule fallback keys (n+1+p.length)
      [] t.1.1.root v := by
    rw [← depth]; rfl
  have hit := ObjectRoute.applied c old ks
  dsimp only at hit
  rw [← root,obj] at hit
  have input : o = ObjectRoute.proposal cmd (Value.fields (read? t.1.1.root p).join) := hit
  constructor
  · rw [raw,NestedPath.at_key before now rule fallback keys ks _ v n o prior obj k]
    rw [input,read_join_append t.1.1.root]
    split
    · exact NestedPath.terminal before now rule fallback keys q ((Value.fields (read? t.1.1.root p).join).read k) original n terminal noKeys opaqueSlots
    · rename_i off
      simp only [Bool.or_eq_true,not_or,Bool.not_eq_true] at off
      unfold original Ownership.originalAt p
      rw [Wave.Schema.Lifecycle.update,off.1,off.2]; rfl
  · have h := NestedPath.owner before now rule fallback keys ks [] t.1.1.root v (n+1) o prior obj
    dsimp only at h
    rw [← raw] at h
    rw [NestedOriginal.assemble] at h
    exact NestedEdit.separate c before now t.2 u.1.1.root ks _ h
      (by rw [inside _ _ _ prior]; rfl)

#print axioms inside
#print axioms bounded
#print axioms stays_absent
#print axioms local_result
end Wave.StepWave.Form.NestedLaw
