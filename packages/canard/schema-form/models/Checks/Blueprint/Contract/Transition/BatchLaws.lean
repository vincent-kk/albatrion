import Wave.StepWave.Engine
import Checks.Blueprint.Contract.Transition.RouteLaws

namespace Checks.Blueprint.Contract.Transition.Batch
open Wave.StepWave.Form.Origin (preserve)
open Wave.StepWave.Form.Origin.Batch
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Activity.Extras (parent_read read_clean)
open Wave.StepWave.Activity.Extras.Nested (Names Data attach allowed)
open Wave.Algebra.Value.Protection (Mask support)
open Wave.Algebra.Value.Observation (probe)

local instance : DecidableEq Step := Schema.eqStep
variable {N : Type} (names : Names) (ps : List Addr) (p : Addr)

-- Distinct owners diverge at sibling keys or sibling positions.
def apart (q : Addr) : Prop := ∃ pre l r : Addr,
  (∃ i j, i ≠ j ∧ p = pre ++ .key i :: l ∧ q = pre ++ .key j :: r) ∨
  (∃ i j, i ≠ j ∧ p = pre ++ .index i :: l ∧ q = pre ++ .index j :: r)

theorem other (q : Addr) (h : apart p q) (v r : Raw N) :
    read? (write r q v) p = read? r p ∧ ∀ b, Partition.keeps q p b = true := by
  obtain ⟨pre,l,s,(⟨i,j,h,rfl,rfl⟩|⟨i,j,h,rfl,rfl⟩)⟩ := h
  · refine ⟨read?_modify_other_key _ _ _ _ _ h,?_⟩
    induction pre with
    | nil => simp [Partition.keeps,Ne.symm h]
    | cons k pre ih => cases k <;> simp [Partition.keeps,ih]
  · refine ⟨read?_modify_other_index _ _ _ _ _ h,?_⟩
    induction pre with
    | nil => simp [Partition.keeps,Ne.symm h]
    | cons k pre ih => cases k <;> simp [Partition.keeps,ih]

variable (mem : p ∈ ps) (sep : ∀ q ∈ ps, p ≠ q → apart p q)
    (r : Raw N) (xs : Data N)

include mem sep in
theorem visit {S : Type} (step : S → Addr → S) (s : S) (pos done : S → Prop)
    (first : pos s) (atP : ∀ z, pos z → pos (step z p) ∧ done (step z p))
    (elsewhere : ∀ z q, apart p q → pos z → pos (step z q) ∧ (done z → done (step z q))) :
    done (ps.foldl step s) := by
  suffices ∀ us : List Addr, ∀ z, (∀ q ∈ us, p ≠ q → apart p q) →
      pos z → (p ∈ us ∨ done z) → done (us.foldl step z) from this ps s sep first (.inl mem)
  intro us
  induction us with
  | nil => simp
  | cons q us ih =>
    intro z ok ready h
    refine ih _ (fun j hj => ok j (by simp [hj])) ?_ ?_
    all_goals
      by_cases eq : p = q
      · subst q; first | exact (atP z ready).1 | exact Or.inr (atP z ready).2
      · obtain ⟨a,b⟩ := elsewhere z q (ok q (by simp) eq) ready
        first | exact a | exact Or.imp_right b (by simpa [eq] using h)

include mem sep in
theorem gathered (existsAt : (read? r p).join.isSome = true) :
    (read? (gather names ps r xs) p).join = attach names xs p (read? r p).join := by
  unfold gather
  refine visit ps p mem sep _ _ (fun z => (read? z p).isSome = true)
    (fun z => (read? z p).join = attach names xs p (read? r p).join) ?_ ?_ ?_
  · cases h : read? r p <;> simp_all
  · intro z pos
    obtain ⟨v,h⟩ := Option.isSome_iff_exists.mp pos
    simp [existsAt,write,read?_modify,h]
  · intro z q h pos
    dsimp only
    split <;> simp [pos,(other _ _ h _ _).1]

theorem self (b : Bool) : Partition.keeps p p b = false := by
  induction p with
  | nil => rfl
  | cons k p ih => cases k <;> simp [Partition.keeps,ih]

theorem localRead (ys : Data N) (keys : xs p = ys p) (slots : ∀ i, xs.slot p i = ys.slot p i) :
    attach names xs p r = attach names ys p r := by
  cases r with
  | none => rfl
  | some v => cases v <;> simp [attach,keys,funext slots]

include mem sep in
theorem scattered (inside : Partition.inside names [] p = true)
    (terminal : ∀ j, allowed names p j = false)
    (existsAt : (read? r p).join.isSome = true) :
    let d := scatter names ps r xs
    attach names d.2 p (read? d.1 p).join = (read? r p).join := by
  unfold scatter
  refine visit (S := Raw N × Data N) ps p mem sep _ _ (fun z => (read? z.1 p).isSome = true)
    (fun z => attach names z.2 p (read? z.1 p).join = (read? r p).join) ?_ ?_ ?_
  · cases h : read? r p <;> simp_all
  · intro z pos
    obtain ⟨v,h⟩ := Option.isSome_iff_exists.mp pos
    let w := (read? r p).join
    let u := write z.1 p w
    have eq : (read? u p).join = w := by rw [read?_write _ _ _ _ h]; rfl
    simp only [Partition.replace,read?_write _ _ _ _ h,
      Option.isSome_some,Option.join_some,true_and]
    rw [localRead names p _ _ (Partition.extra names u) (by simp [self,u,w]) (by simp [self,u,w])]
    change attach names (Partition.extra names u) p (Partition.strip names p w) = w
    obtain ⟨val,hv⟩ := Option.isSome_iff_exists.mp existsAt
    change w = some val at hv
    rw [hv] at eq ⊢
    cases val <;> try rfl
    case object o =>
      apply congrArg some
      apply congrArg Value.object
      apply Object.ext
      intro k
      have off : (names p).has k = false := terminal (.key k)
      rw [parent_read]
      simp [off,Partition.extra,Activity.Extras.Nested.prune,inside,read_clean,eq,Value.fields]
    case array a =>
      apply congrArg some
      apply congrArg Value.array
      refine Wave.Algebra.Array.ext rfl ?_
      intro i
      change Fin a.length at i
      have off : names.slot p i.val = false := terminal (.index i.val)
      let b := positions (Partition.strip names p (some (.array a)))
      refine (Activity.Extras.Nested.read_indexed b (names.slot p) ((Partition.extra names u).slot p) i).trans ?_
      simp only [off,Partition.extra,Activity.Extras.Nested.prune,inside,read_join_append,eq]
      simp [read?,positions]
      rfl
  · intro z q h pos
    simp only [Partition.replace,(other _ _ h _ _).1,pos,true_and]
    intro h0
    rw [localRead names p _ _ z.2 (by simp [(other _ _ h r r).2]) (by simp [(other _ _ h r r).2])]
    exact h0

include mem sep in
theorem retained (inside : Partition.inside names [] p = true)
    (terminal : ∀ j, allowed names p j = false)
    (existsAt : (read? r p).join.isSome = true)
    (keys : List String) (mark : Mask) (tree : Raw N) (ys : Data N) (q : Addr)
    (known : ∀ k, Step.key k ∈ p ++ q → k ∈ keys)
    (on : mark (p ++ q) = true)
    (hit : support (attach names xs p (read? r p).join) q = true) :
    let d := protect names ps keys mark r xs tree ys
    probe (attach names d.2 p (read? d.1 p).join) q =
      probe (attach names xs p (read? r p).join) q := by
  let lock := fun t => mark t && ps.any (fun j => decide (j <+: t))
  let src := gather names ps r xs
  let raw := gather names ps tree ys
  have yes : lock (p ++ q) = true := by
    exact Bool.and_eq_true_iff.mpr ⟨on,List.any_eq_true.mpr ⟨p,mem,by simp⟩⟩
  have supported : support src (p ++ q) = true := by
    unfold support src
    rw [read_join_append,gathered names ps p mem sep r xs existsAt]
    exact hit
  have eq := protectedLabel keys src lock (p ++ q) known supported yes raw
  unfold probe at eq
  rw [read_join_append,read_join_append src] at eq
  have there : (read? (preserve keys src raw lock) p).join.isSome = true := by
    have h := (Value.Protection.has_label _ _).mp supported
    unfold probe at h
    rw [read_join_append,← eq] at h
    cases e : (read? (preserve keys src raw lock) p).join with
    | none => simp [e,Value.Observation.empty] at h
    | some => rfl
  unfold src at eq
  rw [gathered names ps p mem sep r xs existsAt] at eq
  exact (congrArg (fun v => probe v q) (scattered names ps p mem sep _ ys inside terminal there)).trans eq

#print axioms retained
#print axioms scattered
#print axioms gathered
end Checks.Blueprint.Contract.Transition.Batch
