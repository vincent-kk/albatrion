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

def assemble : Nat → Addr → Raw N → Raw N → Raw N
  | 0, _, _, v => v
  | n+1, p, old, some (.object o) =>
    let raw := Value.fields old
    some (.object (ObjectEdit.layer (before p) (now p)
      (fun k => rule (p ++ [.key k])) (fun k => fallback (p ++ [.key k])) raw o
      (fun k => assemble n (p ++ [.key k]) (raw.read k))))
  | n+1, p, old, some (.array a) =>
    some (.array (rowsAt before now rule fallback p old a
      (fun i => assemble n (p ++ [.index i]))))
  | _+1, _, _, v => v

variable (p : Addr) (old : Raw N) (o : Extras N) (k : String) (n : Nat)

theorem slot (a : Rows N) (i : Fin a.length) :
    let q := p ++ [.index i.val]
    let prior := (read? old [.index i.val]).join
    let selected := Lifecycle.update (rule q) (before.slot p i.val) (now.slot p i.val)
      (fallback q) prior (a.read i)
    (read? (assemble before now rule fallback (n+1) p old (some (.array a))) [.index i.val]).join =
      if before.slot p i.val || now.slot p i.val then
        assemble before now rule fallback n q prior selected
      else a.read i := by
  let b := rowsAt before now rule fallback p old a
    (fun j => assemble before now rule fallback n (p ++ [.index j]))
  have lt : i.val < b.length := i.isLt
  intro q prior selected
  change (read? (some (.array b)) _).join = _
  have get : (read? (some (Value.array b)) [.index i.val]).join = b.read i := by
    simp [read?,positions,lt]
    rfl
  rw [get]
  exact Object.read_ofRead _ _ i

#print axioms slot

theorem key :
    let raw := Value.fields old
    let q := p ++ [.key k]
    let selected := Lifecycle.update (rule q) ((before p).has k) ((now p).has k)
      (fallback q) (raw.read k) (o.read k)
    (Value.fields (assemble before now rule fallback (n+1) p old (some (.object o)))).read k =
      if (before p).has k || (now p).has k then
        assemble before now rule fallback n q (raw.read k) selected
      else raw.read k := by
  intro raw q selected
  rw [assemble]
  exact ObjectEdit.read_layer _ _ _ _ _ _ _ k

theorem frozen (off : (before p).has k = false) (still : (now p).has k = false) :
    (Value.fields (assemble before now rule fallback (n+1) p old (some (.object o)))).read k =
      (Value.fields old).read k := by
  simp [key,off,still]

theorem flat :
    (Value.fields (assemble before now rule fallback 1 p old (some (.object o)))) =
      ObjectEdit.originals (before p) (now p)
        (fun k => rule (p ++ [.key k])) (fun k => fallback (p ++ [.key k]))
        (Value.fields old) o := rfl

theorem cut (v : Raw N) (extra : Nat)
    (off : ∀ q : Addr, q.length = n → ∀ j,
      allowed before (p ++ q) j = false ∧ allowed now (p ++ q) j = false) :
    assemble before now rule fallback (n+1+extra) p old v =
      assemble before now rule fallback (n+1) p old v := by
  induction n generalizing p old v with
  | zero =>
    rw [Nat.succ_add]
    cases v with
    | none => rfl
    | some v =>
      cases v <;> try rfl
      case object o =>
        apply congrArg some
        apply congrArg Value.object
        apply Object.ext
        intro j
        have away : (before p).has j = false ∧ (now p).has j = false := by
          simpa [allowed] using off [] rfl (.key j)
        exact (frozen before now rule fallback p old o j _ away.1 away.2).trans
          (frozen before now rule fallback p old o j _ away.1 away.2).symm
      case array a =>
        apply congrArg some
        apply congrArg Value.array
        apply congrArg (Wave.Algebra.Array.ofObject a.length)
        apply Object.ext
        intro i
        have away : before.slot p i.val = false ∧ now.slot p i.val = false := by
          simpa [allowed] using off [] rfl (.index i.val)
        simp [away]
  | succ n ih =>
    have same (j : Step) (r s : Raw N) :
        assemble before now rule fallback (n+1+extra) (p ++ [j]) r s =
          assemble before now rule fallback (n+1) (p ++ [j]) r s := by
      apply ih
      intro q len i
      simpa using off (j :: q) (by simp [len]) i
    rw [Nat.succ_add]
    cases v with
    | none => rfl
    | some v =>
      cases v <;> try rfl
      all_goals simp only [assemble,fun j => funext fun r => funext (same j r)]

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
    assemble (namesAt x) (namesAt y) rule fallback (n+1+extra) [] old v =
      assemble (namesAt x) (namesAt y) rule fallback (n+1) [] old v := by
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
