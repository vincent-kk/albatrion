import Checks.Scenes.Integrated.LateSlot
import Checks.Recurrence.Tree.Protection.Owned

open Wave.StepWave

namespace Checks.Scenes.JointEntry

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (numeric seenF seenH)
open Checks.Scenes.LateSlot (slot path array)

abbrev Full := Owned.Pair Nat Bool Empty Unit (numeric Nat)

def names (x : Bool) : Object String Unit :=
  ((Object.empty.write "stage" (some ())).write "rows" (some ())).write "y"
    (if x then some () else none)

-- Change the order of both the late grants and the existing owners.
def model (b : Bool) : Model Nat Bool Empty Unit (numeric Nat) :=
  {LateSlot.model b with frame := fun x =>
    {(LateSlot.model b).frame x with
      keys := if b then ["stage","rows","item","y"] else ["stage","y","item","rows"]
      live := fun on k => on || (k != "y" && k != "item")
      fallback := fun _ k => if k == "y" then some (.number 3)
        else if k == "item" then some (.number 5) else none}}

def input (v : Value Nat) := (Value.fields LateSlot.root).write "y" (some v)

variable (b : Bool) (v : Value Nat)

def run := Owned.run (model b) names (Owned.begin (model b) names false (input v))
def view (i : Nat) := Owned.attach (model b) names (run b v i).2
def parent (i : Nat) :=
  let s := (run b v i).1.1
  (read? ((view b v i).view s.shape s.root) (path "y")).join
def stable (i : Nat) :=
  let s := (run b v i).1.1
  let a := view b v i
  let f := evaluator a s.shape
  let c := context a s
  (resolve a s.shape s.root == s.shape) && (f.keys ++ f.keys).all fun k =>
    decide (seenF f c k = s.lastF k ∧ seenH f c k = s.lastH k)

theorem verified (i : Nat) :
    stable b v i = true ↔ run b v (i+1) = run b v i := by
  have ok : aligned (model b) (run b v i).1.1 := by
    cases i with
    | zero => exact initial (view b v 0) _ _
    | succ i => exact Protection.after (view b v i) (run b v i).1.1 (run b v i).1.2 _
  have disjoint : Wave.StepWave.Activity.Extras.clean (run b v i).2
      (names (run b v i).1.1.shape) = (run b v i).2 := by
    cases i with
    | zero => exact Owned.ready (model b) names false (input v)
    | succ i => exact Owned.next_ready (model b) names (run b v i)
  have past : ∀ k, k ∉ ((model b).frame false).keys →
      (run b v i).1.1.lastF k = none ∧ (run b v i).1.1.lastH k = none := by
    cases i with
    | zero => exact fun _ _ => ⟨rfl,rfl⟩
    | succ i => exact Protection.previous (view b v i) (run b v i).1
  exact (Protection.test (view b v i) (run b v i).1 ok _ past _ beq_iff_eq).trans
    (Owned.fixed _ _ _ disjoint ok).symm

abbrev sample (other : Bool) : Value Nat := .number (if other then 11 else 7)

theorem simultaneous (other : Bool) :
    parent b (sample other) 0 = some (sample other) ∧ slot (run b (sample other) 0).1 = some none ∧
    parent b (sample other) 1 = some (.number 3) ∧ (run b (sample other) 1).2.read "y" = none ∧
    slot (run b (sample other) 1).1 = some (some (.number 5)) ∧
    injections (view b (sample other) 1) (run b (sample other) 1).1.1 = [(path "rows",some (array []))] ∧
    parent b (sample other) 2 = some (.number 3) ∧
    slot (run b (sample other) 2).1 = some (some (.number 5)) ∧
    (positions (read? (run b (sample other) 2).1.1.root (path "rows")).join).length = 1 := by
  cases other <;> cases b <;> exact ⟨rfl,rfl,rfl,rfl,rfl,rfl,rfl,rfl,rfl⟩

theorem first (other : Bool) :
    run b (sample other) 1 ≠ run b (sample other) 0 ∧ run b (sample other) 2 ≠ run b (sample other) 1 ∧ run b (sample other) 3 = run b (sample other) 2 := by
  rw [ne_eq,ne_eq,← verified b (sample other) 0,← verified b (sample other) 1,← verified b (sample other) 2]
  cases other <;> cases b <;> exact ⟨by intro h; contradiction,by intro h; contradiction,rfl⟩

#print axioms verified
#print axioms simultaneous
#print axioms first

#eval IO.println <| Id.run do
  let row := fun cs => "| " ++ String.intercalate " | " cs ++ " |"
  let head := ["wave","A rows","A parent.y","A write","A fixed","B rows","B parent.y","B write","B fixed"]
  let cells := fun b i =>
    let v := Value.number (Number := Nat) 7
    let t := (run b v i).1
    let xs := match slot t with
      | some (some (.number n)) => "[" ++ toString n ++ "]"
      | some none => "[undefined]"
      | _ => "[]"
    let y := match parent b v i with
      | some (.number n) => toString n
      | _ => "-"
    let w := match injections (view b v i) t.1 with
      | [([.key "stage"],some (.number n))] => "stage=" ++ toString n
      | [([.key "rows"],some (.array a))] => "rows length=" ++ toString a.length
      | _ => "-"
    [xs,y,w,toString (stable b v i)]
  let lines := (List.range 3).map fun i => row ([toString i] ++ cells true i ++ cells false i)
  return String.intercalate "\n" ([row head,row (head.map fun _ => "---")] ++ lines)

end Checks.Scenes.JointEntry
