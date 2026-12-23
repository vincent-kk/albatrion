import Wave.StepWave.Form.Input.Supply
import Wave.StepWave.Form.Input.ObjectRoute

namespace Wave.StepWave.Form.NestedOriginal

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Activity.Extras (Extras)
open Wave.StepWave.Activity.Extras.Nested (Names allowed)
open Wave.StepWave.Form.Schema (namesAt pathsOf depthOf)

variable {N D : Type}

variable (before now : Names) (rule : Addr → Interpretation N) (fallback : Addr → Raw N)

-- An object edit can select new declarations inside a continuing
-- array. Its extent stays fixed. Vacant positions also admit defaults.
def rowsAt (p : Addr) (old : Raw N) (a : Rows N)
    (descend : Nat → Raw N → Raw N → Raw N) : Rows N :=
  Wave.Algebra.Array.ofObject a.length (Object.ofRead (fun i =>
    let q := p ++ [.index i.val]
    let was := before.slot p i.val
    let on := now.slot p i.val
    let prior := (read? old [.index i.val]).join
    if was || on then descend i.val prior
      (Lifecycle.update (rule q) was on (fallback q) prior (a.read i))
    else a.read i)
    ⟨List.finRange a.length,fun i h => (h (List.mem_finRange i)).elim⟩)

def objectAt (p : Addr) (raw o : Extras N)
    (descend : String → Raw N → Raw N → Raw N) : Extras N :=
  ObjectEdit.layer (before p) (now p)
    (fun k => rule (p ++ [.key k])) (fun k => fallback (p ++ [.key k])) raw o
    (fun k => descend k (raw.read k))

variable (keys : List String)

-- A denied container still routes edits and preserves hidden keys.
-- It contributes no defaults, including below the first blocked edge.
def assemble (fallback : Addr → Raw N) (keys : List String) : Nat → Addr → Raw N → Raw N → Raw N
  | 0, _, _, v => v
  | n+1, p, old, some (.object o) =>
    let give := if (rule p).allows .object then fallback else fun _ => none
    some (.object (objectAt before now rule give p (Value.fields old) o
      (fun k => assemble give keys n (p ++ [.key k]))))
  | n+1, p, old, other =>
    -- There are no surviving object bindings at this layer. Only a
    -- newly supplied child can turn the selected original into an object.
    let o := objectAt before now rule fallback p Object.empty Object.empty
      (fun k => assemble fallback keys n (p ++ [.key k]))
    if Lifecycle.vacantObject (rule p) other && Supply.madeAt keys (now p) o then
      some (.object o)
    else match other with
      | some (.array a) =>
        let give := if (rule p).allows .array then fallback else fun _ => none
        some (.array (rowsAt before now rule give p old a
          (fun i => assemble give keys n (p ++ [.index i]))))
      | v => v

variable (p : Addr) (old : Raw N) (o : Extras N) (k : String) (n : Nat)

theorem slot (a : Rows N) (i : Fin a.length)
    (retained : Lifecycle.vacantObject (rule p) (some (.array a)) = false) :
    let give := if (rule p).allows .array then fallback else fun _ => none
    let q := p ++ [.index i.val]
    let prior := (read? old [.index i.val]).join
    let selected := Lifecycle.update (rule q) (before.slot p i.val) (now.slot p i.val)
      (give q) prior (a.read i)
    (read? (assemble before now rule fallback keys (n+1) p old (some (.array a))) [.index i.val]).join =
      if before.slot p i.val || now.slot p i.val then
        assemble before now rule give keys n q prior selected
      else a.read i := by
  intro give q prior selected
  let b := rowsAt before now rule give p old a
    (fun j => assemble before now rule give keys n (p ++ [.index j]))
  have lt : i.val < b.length := i.isLt
  simp only [assemble,retained,Bool.false_and,Bool.false_eq_true,ite_false]
  change (read? (some (.array b)) _).join = _
  have get : (read? (some (Value.array b)) [.index i.val]).join = b.read i := by
    simp [read?,positions,lt]
    rfl
  rw [get]
  exact Object.read_ofRead _ _ i

-- An opaque slot belongs to the array payload. In a continuing
-- array the proposal is its original, including an inactive value.
theorem carried_slot (a : Rows N) (i : Fin a.length)
    (retained : Lifecycle.vacantObject (rule p) (some (.array a)) = false)
    (off : before.slot p i.val = false) (still : now.slot p i.val = false)
    (unchanged : a.read i = (read? old [.index i.val]).join) :
    (read? (assemble before now rule fallback keys (n+1) p old (some (.array a))) [.index i.val]).join =
      (read? old [.index i.val]).join := by
  rw [slot _ _ _ _ _ _ _ _ _ _ retained]
  simp [off,still,unchanged]

#print axioms carried_slot
#print axioms slot

theorem key :
    let give := if (rule p).allows .object then fallback else fun _ => none
    let raw := Value.fields old
    let q := p ++ [.key k]
    let selected := Lifecycle.update (rule q) ((before p).has k) ((now p).has k)
      (give q) (raw.read k) (o.read k)
    (Value.fields (assemble before now rule fallback keys (n+1) p old (some (.object o)))).read k =
      if (before p).has k || (now p).has k then
        assemble before now rule give keys n q (raw.read k) selected
      else raw.read k := by
  intro give raw q selected
  rw [assemble]
  exact ObjectEdit.read_layer _ _ _ _ _ _ _ k

theorem frozen (off : (before p).has k = false) (still : (now p).has k = false) :
    (Value.fields (assemble before now rule fallback keys (n+1) p old (some (.object o)))).read k =
      (Value.fields old).read k := by
  simp [key,off,still]

theorem flat (allowed : (rule p).allows .object = true) :
    (Value.fields (assemble before now rule fallback keys 1 p old (some (.object o)))) =
      ObjectEdit.originals (before p) (now p)
        (fun k => rule (p ++ [.key k])) (fun k => fallback (p ++ [.key k]))
        (Value.fields old) o := by
  simp only [assemble,allowed,ite_true]
  rfl

-- A missing object has the same active child readings as a fresh empty
-- object under the same transition. The parent itself can remain absent.
theorem missing_key (x : Layout D) (obj : (rule p).allows .object = true)
    (on : (namesAt x p).has k = true) :
    let q := p ++ [.key k]
    let entry := Lifecycle.update (rule q) ((before p).has k) true (fallback q) none none
    (Value.fields (assemble before (namesAt x) rule fallback (Supply.keyNames x)
      (n+1) p old none)).read k =
      assemble before (namesAt x) rule fallback (Supply.keyNames x) n q none entry := by
  intro q entry
  let next := fun j => assemble before (namesAt x) rule fallback (Supply.keyNames x) n
    (p ++ [.key j])
  let data := objectAt before (namesAt x) rule fallback p Object.empty Object.empty next
  have get : data.read k = next k none entry := by
    unfold data objectAt
    rw [ObjectEdit.read_layer]
    simp only [on,Bool.or_true,ite_true,Object.read_empty]
    rfl
  simp only [assemble,Lifecycle.empty_object_site]
  change (Value.fields (if (rule p).allows .object && Supply.made x p data
    then some (.object data) else none)).read k = next k none entry
  rw [← get,obj,Bool.true_and]
  split
  · rfl
  · rename_i miss
    have absent : data.read k = none := by
      cases h : data.read k with
      | none => rfl
      | some v => exact (miss ((Supply.materialized x p data).mpr ⟨k,on,by rw [h]; rfl⟩)).elim
    rw [absent]
    rfl

-- The presence test quantifies over current children only. The proposal
-- can be absent even when the old value contained an entire subtree.
theorem missing (x : Layout D) (obj : (rule p).allows .object = true) :
    (assemble before (namesAt x) rule fallback (Supply.keyNames x)
      (n+1) p old none).isSome = true ↔
      ∃ j, (namesAt x p).has j = true ∧
        let q := p ++ [.key j]
        let entry := Lifecycle.update (rule q) ((before p).has j) true (fallback q) none none
        (assemble before (namesAt x) rule fallback (Supply.keyNames x) n q none entry).isSome = true := by
  let next := fun j => assemble before (namesAt x) rule fallback (Supply.keyNames x) n
    (p ++ [.key j])
  let data := objectAt before (namesAt x) rule fallback p Object.empty Object.empty next
  simp only [assemble,Lifecycle.empty_object_site]
  change (if (rule p).allows .object && Supply.made x p data
    then some (Value.object data) else none).isSome = true ↔ _
  rw [obj,Bool.true_and,show (if Supply.made x p data then some (Value.object data)
    else none).isSome = Supply.made x p data by cases Supply.made x p data <;> rfl,
    Supply.materialized]
  apply exists_congr
  intro j
  apply and_congr_right
  intro on
  unfold data objectAt
  rw [ObjectEdit.read_layer]
  simp only [on,Bool.or_true,ite_true,Object.read_empty]
  rfl

#print axioms missing
#print axioms missing_key

theorem no_keys (empty : ∀ j, (now p).has j = false) :
    assemble before now rule fallback keys n p old none = none := by
  cases n with
  | zero => rfl
  | succ n =>
    have no (o : Extras N) : Supply.madeAt keys (now p) o = false := by
      simp [Supply.madeAt,List.any_eq_false,empty]
    simp only [assemble,no,Bool.and_false,Bool.false_eq_true,ite_false]

#print axioms no_keys

theorem cut (v : Raw N) (extra : Nat)
    (off : ∀ q : Addr, q.length = n → ∀ j,
      allowed before (p ++ q) j = false ∧ allowed now (p ++ q) j = false) :
    assemble before now rule fallback keys (n+1+extra) p old v =
      assemble before now rule fallback keys (n+1) p old v := by
  induction n generalizing p old v fallback with
  | zero =>
    rw [Nat.succ_add]
    cases v with
    | none =>
      have empty (j : String) : (now p).has j = false := by
        simpa [allowed] using (off [] rfl (.key j)).2
      rw [no_keys _ _ _ _ _ _ _ _ empty,no_keys _ _ _ _ _ _ _ _ empty]
    | some v =>
      have no (o : Extras N) : Supply.madeAt keys (now p) o = false := by
        have empty (j : String) : (now p).has j = false := by
          simpa [allowed] using (off [] rfl (.key j)).2
        simp [Supply.madeAt,List.any_eq_false,empty]
      cases v
      case object o =>
        simp only [assemble]
        apply congrArg some
        apply congrArg Value.object
        apply Object.ext
        intro j
        have away : (before p).has j = false ∧ (now p).has j = false := by
          simpa [allowed] using off [] rfl (.key j)
        simp [objectAt,ObjectEdit.read_layer,away]
      case array a =>
        simp only [assemble,no,Bool.and_false,Bool.false_eq_true,ite_false]
        apply congrArg some
        apply congrArg Value.array
        apply congrArg (Wave.Algebra.Array.ofObject a.length)
        apply Object.ext
        intro i
        have away : before.slot p i.val = false ∧ now.slot p i.val = false := by
          simpa [allowed] using off [] rfl (.index i.val)
        simp [away]
      all_goals simp [assemble,no]
  | succ n ih =>
    have same (fallback : Addr → Raw N) (j : Step) (r s : Raw N) :
        assemble before now rule fallback keys (n+1+extra) (p ++ [j]) r s =
          assemble before now rule fallback keys (n+1) (p ++ [j]) r s := by
      apply ih
      intro q len i
      simpa using off (j :: q) (by simp [len]) i
    rw [Nat.succ_add]
    cases v with
    | none => simp only [assemble,fun f j => funext fun r => funext (same f j r)]
    | some v =>
      cases v <;> try rfl
      all_goals simp only [assemble,fun f j => funext fun r => funext (same f j r)]

theorem outside (x : Layout D) (q : Addr) (high : depthOf x ≤ q.length+1) (j : Step) :
    allowed (namesAt x) q j = false := by
  have bound (ps : List Addr) (mem : q ++ [j] ∈ ps) :
      q.length+1 < Wave.StepWave.Form.Schema.depth ps := by
    induction ps with
    | nil => contradiction
    | cons p ps ih =>
      change q.length+1 < max (p.length+1) (Wave.StepWave.Form.Schema.depth ps)
      rcases List.mem_cons.mp mem with rfl | tail
      · simp; omega
      · exact Nat.lt_of_lt_of_le (ih tail) (Nat.le_max_right _ _)
  have absent : q ++ [j] ∉ pathsOf x := fun h => Nat.not_lt_of_le high (bound _ h)
  cases j with
  | key j => simp [allowed,namesAt,Schema.keysAt,Object.ofRead,absent]
  | index i =>
    change (Schema.atSite x (q ++ [.index i])).isSome = false
    cases x with
    | none => rfl
    | some xs =>
      letI : DecidableEq Step := Schema.eqStep
      have miss : xs.lookup (q ++ [.index i]) = none := by
        clear high
        induction xs with
        | nil => rfl
        | cons pair xs ih =>
          obtain ⟨k,v⟩ := pair
          simp [pathsOf] at absent
          simp only [List.lookup,show (q ++ [.index i] == k) = false by simp [absent.1]]
          exact ih (by simpa [pathsOf] using absent.2)
      simp [Schema.atSite,miss]

theorem depth (x : Layout D) (q : Addr) (high : depthOf x ≤ q.length+1) (j : String) :
    (namesAt x q).has j = false := outside x q high (.key j)

theorem sufficient (x y : Layout D) (v : Raw N) (extra : Nat)
    (large : max (depthOf x) (depthOf y) ≤ n+1) :
    assemble (namesAt x) (namesAt y) rule fallback (Supply.keyNames y) (n+1+extra) [] old v =
      assemble (namesAt x) (namesAt y) rule fallback (Supply.keyNames y) (n+1) [] old v := by
  apply cut
  intro q len j
  exact ⟨outside x q (by omega) j,outside y q (by omega) j⟩

#print axioms key
#print axioms frozen
#print axioms flat
#print axioms cut
#print axioms outside
#print axioms depth
#print axioms sufficient
end Wave.StepWave.Form.NestedOriginal
