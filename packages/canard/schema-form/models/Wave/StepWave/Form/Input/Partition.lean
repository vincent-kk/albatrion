import Wave.StepWave.Form.Input.Basic
import Wave.StepWave.Form.Structure.Layout

namespace Wave.StepWave.Form.Partition

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Activity.Extras
open Wave.StepWave.Activity.Extras.Nested (Names Data view allowed)

variable {N : Type} (names : Names)

-- Check ownership against the completed original, including changes
-- outside the command path. A hidden container still has a raw value.
def owned (root : Raw N) (xs : Data N) : Data N where
  keys p := match (read? root p).join with
    | some (.object _) => xs p
    | _ => Object.empty
  slot p i := if i < (positions (read? root p).join).length then xs.slot p i else none

theorem noKeys (root : Raw N) (xs : Data N) (p : Addr)
    (other : ∀ o, (read? root p).join ≠ some (.object o)) :
    owned root xs p = Object.empty := by
  simp only [owned]

theorem noSlot (root : Raw N) (xs : Data N) (p : Addr) (i : Nat)
    (outside : (positions (read? root p).join).length ≤ i) :
    (owned root xs).slot p i = none := by
  simp [owned,Nat.not_lt.mpr outside]

theorem owned_twice (root : Raw N) (xs : Data N) :
    owned root (owned root xs) = owned root xs := by
  apply Nested.Data.ext
  · intro p
    simp only [owned]
    split <;> rfl
  · intro p i
    simp only [owned]
    split <;> simp_all

#print axioms noKeys
#print axioms noSlot
#print axioms owned_twice

-- Only paths through field names can themselves own extra data.
def inside (p : Addr) : Addr → Bool
  | [] => true
  | k :: q => allowed names p k && inside (p ++ [k]) q

-- Project the supplied value, including dormant paths beyond the current
-- layout. The mask keeps array lengths and removes non-field children.
def strip (p : Addr) (r : Raw N) := Value.Protection.mix (inside names p) r none

theorem descend (p q : Addr) (k : Step) :
    inside names p (q ++ [k]) = (inside names p q && allowed names (p ++ q) k) := by
  induction q generalizing p with
  | nil => simp [inside]
  | cons x q ih => simp [inside,ih,Bool.and_assoc]

def extra (root : Raw N) : Data N :=
  Nested.prune names {
    keys := fun p => if inside names [] p then Value.fields (read? root p).join else Object.empty
    slot := fun p i => if inside names [] p then (read? root (p ++ [.index i])).join else none }

theorem disjoint (root : Raw N) :
    Nested.prune names (extra names root) = extra names root :=
  Nested.prune_twice _ _

theorem child (p : Addr) (r : Raw N) (k : Step) :
    (read? (strip names p r) [k]).join =
      if allowed names p k then strip names (p ++ [k]) (read? r [k]).join else none := by
  change Value.Protection.child (Value.Protection.mix _ r none) k = _
  rw [Value.Protection.down _ _ _ _ rfl]
  cases h : Value.Protection.admits r k with
  | false =>
    have off : (read? r [k]).join = none := Value.Protection.blocked r k h
    simp [off,strip]
  | true =>
    cases live : allowed names p k with
    | false =>
      rw [Value.Protection.unmarked (fun q => inside names p (k :: q)) _ _ (by simp [inside,live])]
      cases k <;> rfl
    | true =>
      have same : (fun q => inside names p (k :: q)) = inside names (p ++ [k]) := by
        funext q; simp [inside,live]
      rw [same]
      cases k <;> rfl

-- The label includes the complete scalar or the container kind and
-- array length. Extras below a container are not part of its label.
theorem retained (p q : Addr) (r : Raw N) (on : inside names p q = true) :
    Value.Observation.probe (strip names p r) q = Value.Observation.probe r q := by
  induction q generalizing p r with
  | nil =>
    rw [strip,Value.Protection.top _ _ _ rfl]
    cases r <;> rfl
  | cons k q ih =>
    obtain ⟨here,below⟩ := Bool.and_eq_true_iff.mp on
    rw [Value.Protection.tail,Value.Protection.tail r,Value.Protection.child,child,ite_eq_left here]
    exact ih _ _ below

theorem exclusive (p q : Addr) (r : Raw N) (off : inside names p q = false) :
    (read? (strip names p r) q).join = none := by
  induction q generalizing p r with
  | nil => contradiction
  | cons k q ih =>
    rw [show k :: q = [k] ++ q from rfl,read_join_append,child]
    cases h : allowed names p k with
    | false => simp [Value.Observation.empty]
    | true =>
      simp [inside,h] at off
      exact ih _ _ off

theorem slots (a : Rows N) (o : Object (Fin a.length) (Value N))
    (eq : ∀ i : Fin a.length,
      (read? (some (.array (Wave.Algebra.Array.ofObject a.length o))) [.index i.val]).join =
      (read? (some (.array a)) [.index i.val]).join) :
    Wave.Algebra.Array.ofObject a.length o = a := by
  have same : o = a.fields := by
    apply Object.ext
    intro i
    have h := eq i
    simp only [read?,positions,Wave.Algebra.Array.ofObject,i.isLt, ↓reduceDIte,Option.join_some] at h
    exact h
  rw [same]
  rfl

theorem restore (root : Raw N) (n : Nat) (p : Addr) (live : inside names [] p = true)
    (bound : ∀ q : Addr, q.length = n → (read? root (p ++ q)).join = none) :
    let r := (read? root p).join
    view names (extra names root) p (strip names p r) n = r := by
  induction n generalizing p with
  | zero =>
    have h := bound [] rfl
    rw [List.append_nil] at h
    simp only [h]; rfl
  | succ n ih =>
    intro r
    have atChild (k : Step) (ok : allowed names p k = true) :
        (read? (view names (extra names root) p (strip names p r) (n+1)) [k]).join =
          (read? r [k]).join := by
      rw [Nested.one _ _ _ _ _ _ ok,child,ite_eq_left ok]
      have down : inside names [] (p ++ [k]) = true := by simp [descend,live,ok]
      have h := ih (p ++ [k]) down (fun q len => by simpa using bound (k :: q) (by simp [len]))
      simp only [read_join_append] at h
      exact h
    have here : extra names root p = clean (Value.fields r) (names p) := by
      simp [extra,Nested.prune,live,r]
    have fromParent (i : Nat) (off : names.slot p i = false) :
        (extra names root).slot p i = (read? r [.index i]).join := by
      simp [extra,Nested.prune,off,live,r,read_join_append]
    generalize r = v at *
    cases v with
    | none => rfl
    | some v =>
      cases v <;> try rfl
      case object o =>
        apply congrArg some
        apply congrArg Value.object
        apply Object.ext
        intro k
        by_cases on : (names p).has k = true
        · exact atChild (.key k) on
        · change ((extra names root p).overlay (bindings (names p) _)).read k = o.read k
          rw [parent_read,ite_eq_right on,here,read_clean,ite_eq_right on]
          rfl
      case array a =>
        apply congrArg some
        apply congrArg Value.array
        refine slots a _ (fun i => ?_)
        cases h : names.slot p i.val with
        | true => exact atChild (.index i.val) h
        | false =>
          let b := positions (strip names p (some (.array a)))
          exact (Nested.at_slot names (extra names root) p n b i h).trans (fromParent i.val h)

theorem roundtrip (root : Raw N) :
    ∃ depth, ∀ n, depth ≤ n → view names (extra names root) [] (strip names [] root) n = root := by
  obtain ⟨ps,cover⟩ := Value.Observation.finite root
  refine ⟨Schema.depth ps,fun n le => restore names root n [] rfl ?_⟩
  intro q len
  apply cover
  simp only [List.nil_append]
  intro mem
  have small := Schema.shorter q ps mem
  omega

theorem outside_key (root : Raw N) (p q : Addr) (k : String) (outside : (names p).has k = false) :
    extra names root (p ++ .key k :: q) = Object.empty := by
  have through (s t : Addr) : inside names [] (s ++ t) = true → inside names [] s = true := by
    induction t generalizing s with
    | nil => simp
    | cons h t ih =>
      intro on
      have step := ih (s ++ [h]) (by simpa using on)
      rw [descend] at step
      exact (Bool.and_eq_true_iff.mp step).1
  have off : inside names [] (p ++ .key k :: q) ≠ true := by
    intro hit
    have h := through (p ++ [.key k]) q (by simpa using hit)
    simp [descend,Nested.allowed,outside] at h
  apply Object.ext
  intro j
  simp [extra,Nested.prune,read_clean,off]

#print axioms descend
#print axioms disjoint
#print axioms child
#print axioms retained
#print axioms exclusive
#print axioms slots
#print axioms restore
#print axioms roundtrip
#print axioms outside_key
end Wave.StepWave.Form.Partition
