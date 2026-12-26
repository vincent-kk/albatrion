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

-- The former field/extra collision law applies while owners keep their
-- representation. A terminal crossing instead transfers an entire payload.
theorem local_result
    (opening : a.opened t.1.1.shape (submit c a t).1.1.shape = [])
    (closing : a.opened (submit c a t).1.1.shape t.1.1.shape = [])
    (live : 0 < depthOf t.1.1.shape) (old : Extras N) (root : t.1.1.root = some (.object old))
    (ks : List String) (o : Extras N)
    (access : NestedPath.objects (a.rule (submit c a t).1.1.shape) [] ks)
    (prior : route (namesAt t.1.1.shape) [] (ks.map Step.key))
    (obj : (read? (Form.apply t.1.1.root [] (ObjectEdit.edit c.1 c.2))
      (ks.map Step.key)).join = some (.object o)) (k : String) :
    let p := ks.map Step.key
    let q := p ++ [.key k]
    let u := submit c a t
    let before := namesAt t.1.1.shape
    let now := namesAt u.1.1.shape
    let cmd := localAt c ks
    let v := Form.apply t.1.1.root [] (ObjectEdit.edit c.1 c.2)
    let base := (NestedEdit.incoming c a t u.1.1.shape v).1
    let original := Wave.Schema.Lifecycle.update (a.rule u.1.1.shape q)
      ((before p).has k) ((now p).has k)
      (Partition.strip (Supply.reserved u.1.1.shape a) q (a.fallback u.1.1.shape q))
      (read? base q).join
      ((ObjectRoute.proposal cmd (Value.fields (read? t.1.1.root p).join)).read k)
    (∀ data, original ≠ some (.object data)) →
    (Wave.Schema.Lifecycle.vacantObject (a.rule u.1.1.shape q) original = true → ∀ j, (now q).has j = false) →
    (∀ rows, original = some (.array rows) → ∀ i : Fin rows.length,
      before.slot q i.val = false ∧ now.slot q i.val = false) →
      (read? u.1.1.root q).join = original ∧
      u.2 p = Ownership.residual (NestedEdit.routes a t u.1.1.shape p) (now p) cmd.1 cmd.2 (t.2 p) := by
  intro p q u before now cmd v base original terminal noKeys opaqueSlots
  let rule := a.rule u.1.1.shape
  let fallback := fun r => Partition.strip (Supply.reserved u.1.1.shape a) r (a.fallback u.1.1.shape r)
  let keys := Supply.keyNames u.1.1.shape
  have small := bounded _ ks live prior
  let n := max (depthOf t.1.1.shape) (depthOf u.1.1.shape) - p.length - 1
  have depth : max (depthOf t.1.1.shape) (depthOf u.1.1.shape) = n+1+p.length := by
    unfold n p; omega
  have keep : ∀ origin input data, a.rehome t.1.1.shape u.1.1.shape origin input data = data :=
    fun _ _ _ => a.unchanged_owners _ _ _ _ _ opening closing
  have raw : u.1.1.root = NestedOriginal.assemble before now rule fallback keys (n+1+p.length)
      [] base v := by
    rw [← depth]
    change (NestedEdit.reassigned c a t u.1.1.shape v).1 = _
    simp only [NestedEdit.reassigned,keep]
    rfl
  have hit := ObjectRoute.applied c old ks
  dsimp only at hit
  rw [← root,obj] at hit
  have input : o = ObjectRoute.proposal cmd (Value.fields (read? t.1.1.root p).join) := hit
  constructor
  · rw [raw,NestedPath.at_key before now rule fallback keys ks _ v n o access prior obj k]
    rw [input]
    split
    · exact NestedPath.terminal before now rule fallback keys q (read? base q).join original n terminal noKeys opaqueSlots
    · rename_i off
      simp only [Bool.or_eq_true,not_or,Bool.not_eq_true] at off
      unfold original p
      rw [Wave.Schema.Lifecycle.update,off.1,off.2]; rfl
  · have h := NestedPath.owner before now rule fallback keys ks [] base v (n+1) o access prior obj
    dsimp only at h
    rw [← raw] at h
    rw [NestedOriginal.assemble] at h
    have livePath : Partition.inside before [] p = true := inside _ _ _ prior
    rw [(NestedEdit.snapshot c a t).2.2]
    change prune now (Partition.owned u.1.1.root (NestedEdit.reassigned c a t u.1.1.shape v).2) p = _
    simp only [NestedEdit.reassigned,keep]
    unfold before p at livePath
    simp only [prune,Partition.owned,NestedEdit.incoming,p,livePath,ite_true]
    simp only [h,NestedEdit.preview,NestedEdit.decode]
    rfl

#print axioms inside
#print axioms bounded
#print axioms stays_absent
#print axioms local_result
end Wave.StepWave.Form.NestedLaw
