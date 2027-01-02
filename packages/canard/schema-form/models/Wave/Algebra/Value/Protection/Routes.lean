import Wave.Algebra.Value.Protection.ChildExtent
import Wave.Algebra.Value.Protection.Join
import Wave.Algebra.Value.Protection.Nested

namespace Wave.Algebra.Value.Protection.Routes

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Observation
open ChildExtent (Rows extent needed)

variable {N : Type}

def size (lock : Bool) (a : Rows N) (y : Raw N) :=
  if lock then a.length else extent a (positions y).length

-- Change only the lengths of arrays needed to reach protected data.
-- The intermediate array contains claims, not data from the proposal.
def adjust : Value N → Mask → Raw N → Value N
  | .object ⟨d, c⟩, m, y =>
    .object ⟨d, fun k h => adjust (c k h) (fun p => m (.key k :: p)) (child y (.key k))⟩
  | .array ⟨n, d, c⟩, m, y =>
    let len := size (m []) ⟨n,d,c⟩ y
    let a : Rows N := ⟨n,d,fun k h =>
      adjust (c k h) (fun p => m (.index k.val :: p)) (child y (.index k.val))⟩
    .array (Wave.Algebra.Array.ofObject len (slots len (some (.array a))))
  | v, _, _ => v

def adapt (m : Mask) (x y : Raw N) := x.map (fun v => adjust v m y)

variable (m : Mask) (x y : Raw N)

theorem slot (a : Rows N) (i : Nat) :
    child (some (Value.array a)) (.index i) = a.items[i]?.join := by
  rw [Wave.Algebra.Array.getElem?_items]
  rfl

theorem included (a : Rows N) (i : Nat) (hit : a.items[i]?.join.isSome = true) :
    i < size (m []) a y := by
  have mem := (ChildExtent.member a i).mpr hit
  unfold size
  split
  · exact List.mem_range.mp (List.mem_filter.mp mem).1
  · exact (ChildExtent.positions _ _ _).mpr (.inr ⟨i,mem,Nat.le_refl _⟩)

theorem resize (a : Rows N) (i n : Nat)
    (yes : a.items[i]?.join.isSome = true → i < n) :
    child (some (Value.array (Wave.Algebra.Array.ofObject n (slots n (some (.array a)))))) (.index i) =
      child (some (.array a)) (.index i) := by
  by_cases h : i < n
  · change (if h : i < n then some ((slots n (some (.array a))).read ⟨i,h⟩) else none).join = _
    rw [dite_eq_left h,Option.join_some]
    exact Object.read_ofRead _ _ _
  · rw [child,read?_outside _ [] _ (show n ≤ i by omega),slot]
    cases hit : a.items[i]?.join with
    | none => rfl
    | some v => exact False.elim (h (yes (by rw [hit];rfl)))

theorem next (k : Step) :
    child (adapt m x y) k = adapt (fun p => m (k :: p)) (child x k) (child y k) := by
  cases x with
  | none => cases k <;> rfl
  | some v =>
    cases v with
    | object o =>
      cases k with
      | index => rfl
      | key k =>
        cases o with
        | mk d c =>
          by_cases hit : d.has k
          all_goals simp [child,adapt,adjust,read?,Value.fields,Object.read,hit]
    | array a =>
      cases k with
      | key => rfl
      | index i =>
        cases a with
        | mk n d c =>
          let b : Rows N := ⟨n,d,fun k h =>
            adjust (c k h) (fun p => m (.index k.val :: p)) (child y (.index k.val))⟩
          have same : child (some (.array b)) (.index i) =
              adapt (fun p => m (.index i :: p)) (child (some (.array ⟨n,d,c⟩)) (.index i))
                (child y (.index i)) := by
            by_cases hi : i < n
            · by_cases hv : d.has ⟨i,hi⟩
              all_goals simp [child,adapt,b,read?,positions,Wave.Algebra.Array.read,
                Wave.Algebra.Array.fields,Object.read,hi,hv] <;> rfl
            · simp [child,read?,positions,b,hi,adapt]
          refine (resize b i (size (m []) ⟨n,d,c⟩ y) ?_).trans same
          intro hit
          rw [← slot, same] at hit
          apply included
          rw [← slot]
          simpa [adapt] using hit
    | _ => cases k <;> rfl

theorem lookup (p : List Step) :
    (read? (adapt m x y) p).join =
      adapt (fun q => m (p ++ q)) (read? x p).join (read? y p).join := by
  induction p generalizing m x y with
  | nil => rfl
  | cons k p ih =>
    rw [show k :: p = [k] ++ p from rfl,read_join_append,read_join_append x,read_join_append y]
    change (read? (child (adapt m x y) k) p).join = _
    rw [next,ih]
    rfl

theorem locations (p : List Step) :
    support (adapt m x y) p = support x p := by
  unfold support
  rw [lookup]
  simp [adapt]

theorem marked (p : List Step) (yes : m p = true) :
    probe (adapt m x y) p = probe x p := by
  unfold probe
  rw [lookup]
  cases (read? x p).join with
  | none => rfl
  | some v =>
    cases v <;> try rfl
    rename_i a
    cases a
    simp [adapt,adjust,size,yes,label,Wave.Algebra.Array.ofObject]

theorem unchanged (ok : Keeps x y) : adapt m x y = x := by
  apply complete
  intro p
  by_cases hit : support x p = true
  · have same := ok p hit
    unfold probe at same ⊢
    rw [lookup]
    cases ex : (read? x p).join with
    | none => rfl
    | some v =>
      cases v <;> try rfl
      rename_i a
      rw [ex] at same
      cases ey : (read? y p).join with
      | none => rw [ey] at same; contradiction
      | some w =>
        rw [ey] at same
        cases w <;> simp [label] at same
        rename_i b
        have ar : b.length = a.length := same
        have len : extent a b.length = a.length := by
          have lo := ((ChildExtent.lower a b.length _).mp (Nat.le_refl _)).1
          have hi := ChildExtent.bounded a b.length
          omega
        cases a with
        | mk n d c =>
          simp only [adapt,Option.map_some,adjust,label,Wave.Algebra.Array.ofObject,size,positions,len]
          simp
  · have off := mt (has_label x p).mpr hit
    have no := mt (has_label (adapt m x y) p).mpr (by rw [locations];exact hit)
    exact (Classical.byContradiction no : probe (adapt m x y) p = none).trans
      (Classical.byContradiction off : probe x p = none).symm

theorem protect (p : List Step) (lock : m p = true) (hit : support x p = true) :
    probe (fill (adapt m x y) y) p = probe x p := by
  rw [retains _ _ p (by rw [locations];exact hit),marked _ _ _ _ lock]

theorem at_array (p : List Step) (a : Rows N) (hit : (read? x p).join = some (.array a)) :
    (positions (read? (fill (adapt m x y) y) p).join).length =
      size (m p) a (read? y p).join := by
  have sub := lookup m x y p
  rw [hit] at sub
  change (read? _ _).join = some (adjust (.array a) _ _) at sub
  rw [subtree _ _ _ _ sub]
  cases a
  simp only [adjust,arity,List.append_nil,Wave.Algebra.Array.ofObject]

#print axioms at_array
#print axioms slot
#print axioms included
#print axioms resize
#print axioms next
#print axioms lookup
#print axioms locations
#print axioms marked
#print axioms unchanged
#print axioms protect

end Wave.Algebra.Value.Protection.Routes
