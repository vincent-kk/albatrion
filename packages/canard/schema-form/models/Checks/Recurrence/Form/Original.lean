import Wave.StepWave.Form.Input.Supply
import Checks.Schema.Field

namespace Wave.StepWave.Form.Original

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Form.Supply

-- The input is an object when selected. The active type restriction
-- rejects this kind on reading. There is no default anywhere.
def graph : Schema Nat Unit where
  roots := [()]
  properties _ := [("x",())]
  items _ _ := []
  expand _ _ _ := [()]

def raw : Raw Nat := some (.object (Object.empty.write "x" (some (.number 7))))
def x := graph.table raw 2
def rule (_ : Addr) := Checks.Schema.Field.numeric

-- Replay the discarded choice: discarding child inputs merely because
-- the parent cannot be read, even though it kept its original.
def discarded :=
  let before := if (Field.read (rule []) raw).isSome then raw else none
  Lifecycle.startObject (children x [] (assemble x rule (fun _ => none) 1) before)
    Object.empty (Value.fields raw)

theorem lost :
    x.isSome = true ∧ (Field.read (rule []) raw).isNone = true ∧
    (Value.fields raw).read "x" = some (.number 7) ∧ discarded.read "x" = none ∧
    (Value.fields (assemble x rule (fun _ => none) (depthOf x) [] none raw)).read "x" =
      some (.number 7) := by
  exact ⟨rfl,rfl,rfl,rfl,rfl⟩

variable {N D : Type} (y : Layout D) (rules : Addr → Interpretation N)

theorem neutral (n : Nat) (p : Addr) (r : Raw N) :
    assemble y rules (fun _ => none) n p none r = r := by
  induction n generalizing p r with
  | zero => rfl
  | succ n ih =>
    have keep (z : Raw N) : retained (rules p) none z = z := rfl
    have empty : ((none : Raw N) <|> none) = none := rfl
    simp only [assemble,layer,empty,Lifecycle.start_no_default,keep]
    have no (r : Raw N) (free : Value.fields r = Object.empty) :
        made y p (Lifecycle.startObject
          (children y p (assemble y rules (fun _ => none) n) r) Object.empty Object.empty) = false := by
      apply Bool.eq_false_iff.mpr
      intro filled
      obtain ⟨k,h,hit⟩ := (materialized _ _ _).mp filled
      rw [Lifecycle.read_startObject] at hit
      simp [children,Object.read,h,Object.empty,free,ih] at hit
    cases r with
    | none => simp [Value.fields,no none rfl]
    | some v =>
      cases v
      case object o =>
        apply congrArg some
        apply congrArg Value.object
        split
        case isFalse => rfl
        apply Object.ext
        intro k
        rw [Lifecycle.read_startObject]
        cases on : (namesAt y p).has k <;>
          simp [children,Object.read,on,Value.fields,Object.empty,ih]
        rfl
      case array a =>
        simp only [Value.fields,no (some (.array a)) rfl,Bool.and_false,Bool.false_eq_true,ite_false]
        apply congrArg some
        apply congrArg Value.array
        let next := fun (i : Nat) (d z : Raw N) =>
          if (rules p).allows .array && (Schema.atSite y (p ++ [.index i])).isSome then
            assemble y rules (fun _ => none) n (p ++ [.index i]) d a.items[i]?.join else z
        let b := Lifecycle.startArray next (positions none) (some a)
        change b = a
        have size : b.length = a.length := Lifecycle.length_startArray _ _ _
        have eq : b.items = a.items := by
          apply List.ext_getElem (by simp [size])
          intro i hi hj
          have live : i < a.length := by simpa using hj
          have get := Lifecycle.read_startArray next (positions none) (some a) i live
          change b.items[i]? = some (next i _ _) at get
          have absent : (positions (none : Raw N)).items[i]?.join = none := by
            rw [List.getElem?_eq_none (by simp [positions,Wave.Algebra.Array.ofObject])]
            rfl
          rw [absent,List.getElem?_eq_getElem hi] at get
          simpa [next,ih,List.getElem?_eq_getElem hj] using get
        simpa using congrArg Wave.Algebra.Array.ofItems eq
      all_goals simp [Value.fields,Lifecycle.vacantObject]; exact fun _ _ => no _ rfl

theorem intact {I J : Type} {C : Wave.StepWave.Integrated.Channel N}
    (a : Program N D I J C) (snapshot input : Raw N) (t : Full N (Layout D) I J C)
    (ok : beginWith (fun _ => none) a snapshot input = some t) :
    let z := a.layout none snapshot
    ∃ depth, ∀ n, depth ≤ n →
      Wave.StepWave.Activity.Extras.Nested.view (reserved z a) t.2 [] t.1.1.root n = input := by
  obtain ⟨depth,restore⟩ := (prepared _ _ _ _ _ ok).2.2.2
  exact ⟨depth,fun n le => (restore n le).trans (neutral _ _ _ _ _)⟩

#print axioms lost
#print axioms neutral
#print axioms intact
end Wave.StepWave.Form.Original
