import Wave.StepWave.Activity.Residual
import Wave.Schema.Interpretation.Identity
import Wave.Schema.Branch.Laws

namespace Wave.StepWave.Activity.Extras.Nested

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.Schema.Interpretation (accept)

abbrev Addr := List Step
abbrev Raw (N : Type) := Option (Value N)

-- The two key types share an owner, never a namespace. The only
-- extent is the length of the array in the field tree.
structure Names where
  keys : Addr → Object String Unit
  slot : Addr → Nat → Bool

structure Data (N : Type) where
  keys : Addr → Extras N
  slot : Addr → Nat → Raw N

instance : CoeFun Names (fun _ => Addr → Object String Unit) := ⟨Names.keys⟩
instance {N} : CoeFun (Data N) (fun _ => Addr → Extras N) := ⟨Data.keys⟩

def Data.empty {N} : Data N := ⟨fun _ => Object.empty, fun _ _ => none⟩

@[ext] theorem Data.ext {N} {x y : Data N} (keys : ∀ p, x p = y p)
    (slots : ∀ p i, x.slot p i = y.slot p i) : x = y := by
  cases x; cases y
  simp only [Data.mk.injEq]
  exact ⟨funext keys,funext fun p => funext (slots p)⟩

variable {N : Type} (names : Names) (xs : Data N)

def prune : Data N where
  keys p := clean (xs p) (names p)
  slot p i := if names.slot p i then none else xs.slot p i

theorem prune_twice : prune names (prune names xs) = prune names xs := by
  apply Data.ext
  · intro p; exact idempotent _ _
  · intro p i; cases h : names.slot p i <;> simp [prune,h]

def indexed (a : Wave.Algebra.Array (Value N)) (field : Nat → Bool)
    (extra : Nat → Raw N) :=
  Wave.Algebra.Array.ofObject a.length (Object.ofRead
    (fun i => if field i.val then a.read i else extra i.val)
    ⟨List.finRange a.length,fun i h => (h (List.mem_finRange i)).elim⟩)

@[simp] theorem read_indexed (a : Wave.Algebra.Array (Value N)) (field : Nat → Bool)
    (extra : Nat → Raw N) (i : Fin a.length) :
    (indexed a field extra).read i = if field i.val then a.read i else extra i.val :=
  Object.read_ofRead _ _ _

-- The input is the field-only reading after interpretation. Extras
-- are opaque. We never descend into them to look for field occurrences.
def attach (p : Addr) : Raw N → Raw N
  | some (.object o) => some (.object ((xs p).overlay (bindings (names p) o)))
  | some (.array a) => some (.array (indexed a (names.slot p) (xs.slot p)))
  | other => other

def view (p : Addr) (raw : Raw N) : Nat → Raw N
  | 0 => raw
  | n+1 => attach names xs p (Branch.read (accept N)
      (fun k v => view (p ++ [k]) (some v) n) raw)

def allowed (p : Addr) : Step → Bool
  | .key k => (names p).has k
  | .index i => names.slot p i

def route (p : Addr) : Addr → Prop
  | [] => True
  | k :: rest => allowed names p k = true ∧ route (p ++ [k]) rest

variable (p : Addr) (r : Raw N) (n : Nat)

theorem clean_view : view names (prune names xs) p r n = view names xs p r n := by
  induction n generalizing p r with
  | zero => rfl
  | succ n ih =>
    rw [view,view]
    simp only [ih]
    generalize Branch.read _ _ _ = v
    cases v with
    | none => rfl
    | some v =>
      cases v with
      | object o =>
        unfold attach prune
        exact congrArg (fun z => some (Value.object z)) (parent (xs p) (bindings (names p) o)).1
      | array a =>
        apply congrArg some
        apply congrArg Value.array
        refine Wave.Algebra.Array.ext (by rfl) ?_
        intro i
        refine (read_indexed a (names.slot p) ((prune names xs).slot p) i).trans ?_
        refine Eq.trans ?_ (read_indexed a (names.slot p) (xs.slot p) i).symm
        cases h : names.slot p i.val <;> simp [prune,h]
      | _ => rfl

theorem empty : view names xs p none n = none := by cases n <;> rfl

theorem through (k : Step) (ok : allowed names p k = true) :
    read? (attach names xs p r) [k] = read? r [k] := by
  cases r with
  | none => rfl
  | some v =>
    cases v with
    | array a =>
      cases k with
      | key => rfl
      | index i =>
        change names.slot p i = true at ok
        by_cases lt : i < a.length
        · have l : i < (indexed a (names.slot p) (xs.slot p)).length := lt
          simp [attach,read?,positions,l,lt]
          exact (read_indexed a _ _ ⟨i,lt⟩).trans (ite_eq_left ok)
        · have l : ¬ i < (indexed a (names.slot p) (xs.slot p)).length := lt
          simp [attach,read?,positions,l,lt]
    | object o =>
      cases k with
      | index => rfl
      | key k =>
        change (names p).has k = true at ok
        exact congrArg some ((parent_read (xs p) o (names p) k).trans (ite_eq_left ok))
    | _ => rfl

theorem one (k : Step) (ok : allowed names p k = true) :
    (read? (view names xs p r (n+1)) [k]).join =
      view names xs (p ++ [k]) (read? r [k]).join n := by
  have same : Field.read (accept N) r = r := by cases r <;> rfl
  rw [view,through _ _ _ _ _ ok,Branch.read_step,same]
  cases read? r [k] with
  | none => exact (empty _ _ _ _).symm
  | some v => cases v with
    | none => exact (empty _ _ _ _).symm
    | some => rfl

theorem lookup (q : Addr) (ok : route names p q) :
    (read? (view names xs p r (n + q.length)) q).join =
      view names xs (p ++ q) (read? r q).join n := by
  induction q generalizing p r with
  | nil => simp [read?]
  | cons k q ih =>
    obtain ⟨admit,rest⟩ := ok
    rw [List.length_cons, ← Nat.add_assoc,show k :: q = [k] ++ q from rfl,
        read_join_append,one _ _ _ _ _ k admit,ih _ _ rest,read_join_append,List.append_assoc]

-- A parent reads the local extra only when no current field owns its name.
theorem at_extra (q : Addr) (ok : route names p q) (o : Extras N)
    (here : (read? r q).join = some (.object o)) (k : String)
    (free : (names (p ++ q)).has k = false) :
    (read? (view names xs p r (n+1 + q.length)) (q ++ [.key k])).join =
      (xs (p ++ q)).read k := by
  rw [read_join_append,lookup _ _ _ _ _ _ ok,here,view]
  let values := Branch.bindings o (fun key v => view names xs (p ++ q ++ [.key key]) (some v) n)
  exact (parent_read (xs (p ++ q)) values (names (p ++ q)) k).trans (ite_eq_right (by simp [free]))

theorem at_slot (a : Wave.Algebra.Array (Value N)) (i : Fin a.length)
    (free : names.slot p i.val = false) :
    (read? (view names xs p (some (.array a)) (n+1)) [.index i.val]).join =
      xs.slot p i.val := by
  let b := Wave.Algebra.Array.ofObject a.length (Branch.bindings a.fields
    (fun j v => view names xs (p ++ [.index j.val]) (some v) n))
  change (read? (some (.array (indexed b (names.slot p) (xs.slot p)))) _).join = _
  have lt : i.val < (indexed b (names.slot p) (xs.slot p)).length := i.isLt
  simp [read?,positions,lt]
  exact (read_indexed b _ _ i).trans (ite_eq_right (by simp [free]))

theorem local_unique (ys : Addr → Extras N) (o : Addr → Extras N) :
    ((∀ q, (ys q).overlay (bindings (names q) (o q)) =
        (xs q).overlay (bindings (names q) (o q))) ∧
     (∀ q k, (names q).has k = true → (ys q).read k = none)) ↔ ys = (prune names xs).keys := by
  constructor
  · rintro ⟨same,apart⟩
    funext q
    exact (unique _ _ (bindings (names q) (o q))).mp ⟨same q,apart q⟩
  · rintro rfl
    exact ⟨fun q => (parent (xs q) (bindings (names q) (o q))).1,
      fun q => (parent (xs q) (bindings (names q) (o q))).2⟩

-- Paths may change. Follow the same occurrence across transfers.
theorem no_return (history : Nat → Data N) (fields : Nat → Names) (path : Nat → Addr)
    (carry : ∀ i, history (i+1) (path (i+1)) =
      clean (history i (path i)) (fields (i+1) (path (i+1))))
    (i j : Nat) (le : i+1 ≤ j) (k : String)
    (hit : (fields (i+1) (path (i+1))).has k = true) :
    (history j (path j)).read k = none := by
  apply gone (fun t => history t (path t)) _ (i+1) k _ j le
  · intro t name
    rw [carry,read_clean]
    split <;> simp
  · rw [carry,read_clean,ite_eq_left hit]

theorem hidden_after_move (history : Nat → Data N) (fields : Nat → Names) (path : Nat → Addr)
    (carry : ∀ i, history (i+1) (path (i+1)) =
      clean (history i (path i)) (fields (i+1) (path (i+1))))
    (i j : Nat) (le : i+1 ≤ j) (k : String)
    (hit : (fields (i+1) (path (i+1))).has k = true)
    (ok : route (fields j) [] (path j)) (o : Extras N)
    (here : (read? r (path j)).join = some (.object o))
    (free : (fields j (path j)).has k = false) :
    (read? (view (fields j) (history j) [] r (n+1 + (path j).length))
      (path j ++ [.key k])).join = none := by
  rw [at_extra _ _ _ _ _ _ ok o here k (by simpa using free), List.nil_append]
  exact no_return history fields path carry i j le k hit

#print axioms prune_twice
#print axioms at_slot
#print axioms read_indexed
#print axioms hidden_after_move
#print axioms clean_view
#print axioms empty
#print axioms through
#print axioms one
#print axioms lookup
#print axioms at_extra
#print axioms local_unique
#print axioms no_return

end Wave.StepWave.Activity.Extras.Nested
