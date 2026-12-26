import Wave.StepWave.Form.Input.Basic

namespace Wave.StepWave.Form

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree
variable {N : Type}

-- Called only for destinations inside the new array. A vacant old
-- position still has an origin. Insertion is the only fresh destination.
def prior (n : Nat) : Method N → Nat → Option Nat
  | .insert i _, j => if i > n || j < i then some j else if j = i then none else some (j-1)
  | .remove i, j => some (if j < i then j else j+1)
  | .push _, j => if j < n then some j else none
  | .pop, j => some (if j < n-1 then j else j+1)
  | .clear, _ => none

def inserted : Method N → Raw N
  | .insert _ v | .push v => v
  | _ => none

variable (a : Rows N) (op : Method N) (j : Nat)

theorem rearranged {A : Type} (a : Wave.Algebra.Array A) (fresh : Raw N → Option A)
    (live : j < (rearrange a fresh op).length) :
    (rearrange a fresh op).items[j]? = match prior a.length op j with
      | some i => a.items[i]?
      | none => some (fresh (inserted op)) := by
  cases op with
  | insert i v =>
    by_cases h : i ≤ a.length
    · rw [rearrange,Wave.Algebra.Array.getElem?_insert _ _ _ _ h]
      simp only [prior,inserted,show decide (i > a.length) = false by simp [h],Bool.false_or,
        decide_eq_true_eq]
      split <;> simp_all [rearrange]
      split <;> simp_all
    · have outside := Nat.lt_of_not_ge h
      simp [rearrange,Wave.Algebra.Array.insert_outside _ _ _ outside,prior,outside]
  | remove i =>
    rw [rearrange,Wave.Algebra.Array.getElem?_remove]
    simp only [prior]
    split <;> rfl
  | pop =>
    change (a.remove (a.length-1)).items[j]? = _
    rw [Wave.Algebra.Array.getElem?_remove]
    simp only [prior]
    split <;> rfl
  | push v =>
    simp only [rearrange,Wave.Algebra.Array.length_push] at live
    rw [rearrange,Wave.Algebra.Array.push,Wave.Algebra.Array.getElem?_insert _ _ _ _ (Nat.le_refl _)]
    simp only [prior,inserted]
    by_cases h : j < a.length
    · simp [h]
    · simp [show j = a.length by omega]
  | clear => exact False.elim (Nat.not_lt_zero _ live)

theorem transport (live : j < (rows a op).length) :
    (rows a op).items[j]? = match prior a.length op j with
      | some i => a.items[i]?
      | none => some (inserted op) :=
  rearranged op j a id live

theorem origin (live : j < (rows a op).length) (i : Nat)
    (same : prior a.length op j = some i) :
    i < a.length ∧ (rows a op).items[j]? = a.items[i]? := by
  have eq := transport a op j live
  simp only [same] at eq
  refine ⟨?_,eq⟩
  apply Classical.byContradiction
  intro out
  rw [List.getElem?_eq_none (show a.items.length ≤ i by simpa using Nat.le_of_not_gt out),
    Wave.Algebra.Array.getElem?_items,dite_eq_left live] at eq
  contradiction

-- Position labels use the same method as data. Every old slot has
-- a label, including vacant slots. Fresh slots have none.
theorem labels :
    let tags := Wave.Algebra.Array.ofItems ((List.range a.length).map some)
    let after := rearrange tags (fun _ => none) op
    after.length = (rows a op).length ∧
    (j < (rows a op).length → after.items[j]? = some (prior a.length op j)) := by
  intro tags after
  have size : tags.length = a.length := by
    change ((List.range a.length).map some).length = a.length
    simp
  have len : after.length = (rows a op).length := by
    cases op <;> simp [after,rows,rearrange,Wave.Algebra.Array.push,Wave.Algebra.Array.pop,
      Wave.Algebra.Array.insert,Wave.Algebra.Array.remove,Wave.Algebra.Array.clear,
      Wave.Algebra.Array.ofItems,Wave.Algebra.Array.ofObject,List.length_insertIdx,List.length_eraseIdx,size]
  refine ⟨len,?_⟩
  intro live
  have go : j < after.length := len.symm ▸ live
  rw [rearranged op j tags (fun _ => none) go,size]
  cases h : prior a.length op j with
  | none => rfl
  | some i =>
    have lt := (origin a op j live i h).1
    simp [tags,lt]

-- A row-relative reference and an absolute index use different
-- addresses. Their subtrees agree exactly when those lookups agree.
def lookup (a : Rows N) (i : Nat) (p : Addr) := (read? a.items[i]?.join p).join

theorem compare (live : j < (rows a op).length) (i : Nat)
    (same : prior a.length op j = some i) (p : Addr) :
    lookup (rows a op) j p = lookup a i p ∧
    (lookup (rows a op) j p = lookup (rows a op) i p ↔
      lookup a i p = lookup (rows a op) i p) := by
  have eq : lookup (rows a op) j p = lookup a i p := by
    unfold lookup
    rw [(origin a op j live i same).2]
  rw [eq]
  simp

theorem different (x y : Value N) (diff : x ≠ y) :
    let start := Wave.Algebra.Array.ofItems [some x,some y]
    let moved := rows start (.remove 0)
    prior (N := N) start.length (.remove 0) 0 = some 1 ∧
    lookup moved 0 [] = some y ∧ lookup moved 1 [] = none ∧ lookup start 0 [] ≠ lookup moved 0 [] := by
  intro start moved
  simp [lookup,moved,rows,rearrange,start,Wave.Algebra.Array.remove,read?,diff,prior]

theorem carry_source {X I J : Type} {C : Wave.StepWave.Integrated.Channel N}
    (m : Model N X I J C) (x : X) (root : Raw N) (old : State N X I J C)
    (key : Nat → String) (i : Nat) (same : prior a.length op j = some i)
    (active : Wave.StepWave.Integrated.active (m.frame old.shape) old.shape (key i) = true) :
    let fromKey := fun name => if name = key j then (prior a.length op j).map key else none
    let t := transfer m x root m old fromKey
    t.held (key j) = false ∧ t.lastF (key j) = old.lastF (key i) ∧
      t.lastH (key j) = old.lastH (key i) := by
  intro fromKey t
  exact carried m x root m old fromKey _ _ (by simp [fromKey,same]) active

theorem two_moves (op' : Method N) (k i : Nat)
    (live : k < (rows (rows a op) op').length)
    (second : prior (rows a op).length op' k = some j)
    (first : prior a.length op j = some i) :
    (rows (rows a op) op').items[k]? = a.items[i]? := by
  obtain ⟨mid,eq⟩ := origin _ _ _ live _ second
  exact eq.trans (origin a op j mid i first).2

#print axioms carry_source
#print axioms two_moves
#print axioms rearranged
#print axioms labels
#print axioms transport
#print axioms origin
#print axioms compare
#print axioms different

end Wave.StepWave.Form
