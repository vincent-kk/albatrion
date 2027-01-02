import Wave.StepWave.Engine

namespace Checks.Blueprint.Contract.Origins

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw Change)
open Wave.StepWave.Activity.Extras.Nested (Names Data)
open Wave.StepWave.Integrated (Channel)

variable {N D I J : Type} {C : Channel N}

-- A second field replacement erases the first one from both storage areas.
theorem overwrite (names : Names) (s : Raw N × Data N) (p : Addr) (u v : Raw N)
    (field : Partition.inside names [] p = true) :
    Partition.put names (Partition.put names s (p,u)) (p,v) =
      Partition.put names s (p,v) := by
  rcases s with ⟨r,xs⟩
  rw [Partition.field _ _ _ _ _ field, Partition.field _ _ _ _ _ field]
  unfold Partition.replace
  simp only [Partition.put,Partition.covered _ _ _ field,Partition.replace,write_write]
  congr 1
  apply Data.ext
  · intro q
    cases h : Partition.keeps p q true <;> simp [h]
  · intro q i
    cases h : Partition.keeps p q false <;> simp [h]

theorem indistinguishable (a : Program N D I J C) (t : Full N (Layout D) I J C)
    (p : Addr) (u v : Raw N) (tail : List (Change N))
    (field : Partition.inside (Supply.reserved t.1.1.shape a) [] p = true) :
    (a.stage t ((p,u) :: (p,v) :: tail)).1 = (a.stage t ((p,v) :: tail)).1 := by
  simp only [Program.stage,Program.components,Program.distribute,List.foldl_cons,
    overwrite _ _ _ _ _ field,Program.proposal,List.isEmpty]

-- A result-only classifier cannot distinguish a surviving object from a
-- deleted object rebuilt by the very same write. Both lists are nonempty.
theorem noResultClassifier (a : Program N D I J C) (t : Full N (Layout D) I J C)
    (p : Addr) (o : Object String (Value N))
    (field : Partition.inside (Supply.reserved t.1.1.shape a) [] p = true)
    (decideAt : Raw N × Data N → Bool) :
    ¬ (decideAt (a.stage t [(p,some (.object o))]).1 = true ∧
       decideAt (a.stage t [(p,none),(p,some (.object o))]).1 = false) := by
  rw [indistinguishable a t p _ _ [] field]
  simp

-- One location, after resolving effective writes. A prior object can
-- continue through object edits. A whole array write has no row source.
def carriesChildren : Raw N → Raw N → Bool
  | some (.object _), some (.object _) => true
  | _, _ => false

def continuous (old : Raw N) (effective : List (Raw N)) :=
  effective.all (carriesChildren old)

theorem cut (old : Raw N) (before after : List (Raw N)) (v : Raw N)
    (lost : carriesChildren old v = false) :
    continuous old (before ++ v :: after) = false := by
  simp [continuous,List.all_append,lost]

theorem objectPair (a b : Object String (Value N)) :
    continuous (some (.object a)) [some (.object b)] = true ∧
    continuous (some (.object a)) [none,some (.object b)] = false := by
  exact ⟨rfl,rfl⟩

theorem arrayPair (a b : Rows N) :
    continuous (some (.array a)) [] = true ∧
    continuous (some (.array a)) [some (.array b)] = false := by
  exact ⟨rfl,rfl⟩

open Wave.StepWave.Activity.Extras
open Wave.StepWave.Activity.Extras.Nested (allowed)

-- One supply, one immediate owner. This does not identify independent
-- supplies at the same address across two transitions.
def parentPart (names : Names) (r : Raw N) (p : Addr) : Step → Raw N
  | .key k => (Partition.extra names r p).read k
  | .index i => (Partition.extra names r).slot p i

theorem split (names : Names) (r : Raw N) (p : Addr) (k : Step)
    (route : Partition.inside names [] p = true) :
    ((read? (Partition.strip names p (read? r p).join) [k]).join,
      parentPart names r p k) =
    if allowed names p k then
      (Partition.strip names (p ++ [k]) (read? r (p ++ [k])).join, none)
    else (none, (read? r (p ++ [k])).join) := by
  rw [Partition.child,read_join_append]
  cases k with
  | index i =>
    cases h : names.slot p i <;>
      simp [parentPart,Partition.extra,Nested.prune,allowed,h,route,read_join_append]
  | key k =>
    cases h : (names p).has k <;>
      simp [parentPart,Partition.extra,Nested.prune,allowed,h,route,read_clean]
    cases (read? r p).join with
    | none => rfl
    | some v => cases v <;> rfl

-- Reading from the other share loses the child at every positive depth.
theorem mismatch (src dst : Names) (r : Raw N) (p : Addr) (k : Step) (n : Nat)
    (route : Partition.inside src [] p = true)
    (different : allowed src p k ≠ allowed dst p k) :
    (read? (Nested.view dst (Partition.extra src r) p
      (Partition.strip src p (read? r p).join) (n+1)) [k]).join = none := by
  have parts := split src r p k route
  cases h : allowed dst p k with
  | true =>
    rw [Nested.one _ _ _ _ _ _ h]
    rw [h] at different
    rw [ite_eq_right different] at parts
    rw [(Prod.mk.inj parts).1]
    exact Nested.empty _ _ _ _
  | false =>
    rw [h] at different
    rw [ite_eq_left (by simpa using different)] at parts
    have empty : parentPart src r p k = none := congrArg Prod.snd parts
    generalize Partition.strip _ _ _ = v
    cases v with
    | none => cases k <;> rfl
    | some v =>
      cases v <;> cases k <;> try rfl
      case object.key o j =>
        change (dst p).has j = false at h
        exact (parent_read _ _ _ _).trans ((ite_eq_right (by simp [h])).trans empty)
      case array.index a i =>
        by_cases lt : i < a.length
        · exact (Nested.at_slot dst _ p n a ⟨i,lt⟩ h).trans empty
        · let v := Nested.view dst (Partition.extra src r) p (some (.array a)) (n+1)
          have bound : ¬ i < (positions v).length := lt
          change (read? v [.index i]).join = none
          simp [read?,bound]

#print axioms mismatch

open Wave.StepWave.Tree.Protection
open Wave.Algebra.Value.Protection

-- A mark alone does not protect an extra in the current observation.
theorem noCarrier (a : Program N D I J C) (t : Full N (Layout D) I J C)
    (p q : Addr) (off : ∀ r k tail, q = r ++ k :: tail →
      t.1.1.held (a.key (p ++ r)) = false) :
    a.heldAbove t p q = false := by
  apply Bool.eq_false_iff.mpr
  intro h
  obtain ⟨r,k,tail,e,held,_⟩ := (a.ancestors t p q).mp h
  rw [off r k tail e] at held
  contradiction

-- Promoting an interior claim to an owner claim also locks the owner.
theorem ownerLock {X : Type} (m : Tree.Model N X I J C) (t : Frame N X I J C)
    (keys : List String) (k : String) (mem : k ∈ keys) (held : t.1.held k = true)
    (present : support t.1.root (m.addr t.1.shape k) = true) :
    Combined.lock m t keys (m.addr t.1.shape k) = true := by
  apply List.any_eq_true.mpr
  refine ⟨k,mem,?_⟩
  simp only [decide_eq_true_eq, Bool.and_eq_true]
  refine ⟨Nat.le_refl _,?_⟩
  unfold Joint.claim
  simp only [held,present,Bool.and_self,ite_true]
  unfold support
  rw [Joint.at_owner]
  unfold support at present
  cases h : (read? t.1.root (m.addr t.1.shape k)).join with
  | none => simp [h] at present
  | some v => cases v <;> simp [mix,combine,mask,held]

#print axioms noCarrier
#print axioms ownerLock
#print axioms split
#print axioms noResultClassifier
#print axioms cut
#print axioms objectPair
#print axioms arrayPair
#print axioms overwrite
#print axioms indistinguishable
end Checks.Blueprint.Contract.Origins
