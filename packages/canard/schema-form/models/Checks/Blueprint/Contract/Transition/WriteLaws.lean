import Wave.StepWave.Engine
import Checks.Blueprint.Contract.ArrayInput

namespace Checks.Blueprint.Contract.Transition

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw Change)
open Wave.StepWave.Form.Origin
open Wave.StepWave.Activity.Extras.Nested (Names Data)

variable {N : Type}

variable (names : Names) (s : SupplyPair N) (u v : List (Change N)) (r : Raw N)

theorem compose :
    (u ++ v).foldl (put names) (s,r) =
      v.foldl (put names) (u.foldl (Partition.put names) s,u.foldl (project names) r) := by
  simp only [List.foldl_append,projection]

theorem blank (f : Raw N → Raw N) (h : f none = none) (p : Addr) :
    follow f p none = none := by cases p with
  | nil => exact h
  | cons k => cases k <;> rfl

theorem atPath (f : Raw N → Raw N) (h : f none = none) (p : Addr) :
    (read? (follow f p r) p).join = f (read? r p).join := by
  induction p generalizing r with
  | nil => rfl
  | cons k q ih =>
    have miss : (read? (none : Raw N) q).join = none := Value.Observation.empty _
    cases r with
    | none => rw [blank _ h]; simp [Value.Observation.empty,h]
    | some val =>
      cases k <;> cases val <;> try solve | simp [follow,read?,positions,Value.fields,miss,h,ih,Wave.Algebra.Array.ofObject]
      case index.array i a =>
        by_cases lt : i < a.length
        · rw [follow, dite_eq_left lt]
          simp [read?,positions,lt,ih]
        · rw [follow, dite_eq_right lt]
          simp [read?,positions,lt,h]

theorem atField (p : Addr) (x : Raw N) (live : Partition.inside names [] p = true) :
    (read? (project names r (p,x)) p).join = x.bind (overlap (read? r p).join) := by
  simp only [project,Partition.covered _ _ _ live,List.nil_append]
  apply atPath
  cases x with
  | none => rfl
  | some v => cases v <;> rfl

-- A parent write to an extra may visit the container, but must not
-- erase a dormant field with the same spelling.
theorem extraRoute (k : Step) (q : Addr) (x : Raw N) (off : Activity.Extras.Nested.allowed names [] k = false)
    (child : (read? r [k]).join ≠ none) :
    project names r (k :: q,x) = r := by
  simp only [project,Partition.cut,off,Bool.false_eq_true,ite_false,List.nil_append]
  cases r with
  | none => simp [Value.Observation.empty] at child
  | some val =>
    cases k <;> cases val <;> try contradiction
    case key.object => simp [follow]
    case index.array => simp [follow]

theorem gap (a : Rows N) (i : Nat) (out : a.length ≤ i) (f : Raw N → Raw N) (q : Addr) :
    follow f (.index i :: q) (some (.array a)) = some (.array a) := by
  simp [follow,Nat.not_lt.mpr out]

theorem row (a : Rows Nat) (op : Method Nat) (i : Nat) (live : i < (rows a op).length) :
    (rows a op).items[i]? = match ArrayInput.origins a (.method op) i with
      | some j => a.items[j]?
      | none => some (inserted op) := by
  rw [ArrayInput.follows a op i live |>.symm, (labels a op i).2 live]
  exact transport a op i live

theorem deleted (p : Addr) (x : Raw N) (live : Partition.inside names [] p = true) :
    (read? (project names (project names r (p,none)) (p,x)) p).join = none := by
  rw [atField _ _ _ _ live, atField _ _ _ _ live]
  cases x with
  | none => rfl
  | some v => cases v <;> rfl

theorem separate (o : Object String (Value N)) (i j : String) (diff : j ≠ i)
    (f : Raw N → Raw N) (q : Addr) :
    (read? (follow f (.key i :: q) (some (.object o))) [.key j]).join = o.read j := by
  simp [follow,read?,Value.fields,Object.read_write_of_ne _ _ _ diff]

#print axioms deleted
#print axioms separate
#print axioms compose
#print axioms blank
#print axioms atPath
#print axioms atField
#print axioms extraRoute
#print axioms gap
#print axioms row

end Checks.Blueprint.Contract.Transition
