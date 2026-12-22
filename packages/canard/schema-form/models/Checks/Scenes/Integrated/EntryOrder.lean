import Checks.Recurrence.Tree.Protection.Entry
import Checks.Scenes.Integrated.ExtraGrant

open Wave.StepWave

namespace Checks.Scenes.EntryOrder

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (numeric seenF seenH)

def parentDefault : Object String (Value Nat) :=
  (Object.empty.write "k" (some (.number 1))).write "h" (some (.number 9))

def children : Object String (Lifecycle.Entry Nat) :=
  (Object.empty.write "k" (some (Lifecycle.terminal Checks.Schema.Field.numeric (some (.number 2))))).write
    "h" (some (Lifecycle.terminal Checks.Schema.Field.numeric none))

def effective := Lifecycle.startObject children parentDefault Object.empty

def path : String → Addr
  | "k" => [.key "p",.key "k"]
  | "h" => [.key "p",.key "h"]
  | k => [.key k]

def rule (k : String) : Interpretation Nat :=
  if k == "p" then {allows := fun t => decide (t = .object), fallback := fun _ => none}
  else Checks.Schema.Field.numeric

-- Only the parent fallback differs. For the children use their effective
-- fallback in both experiments, including h inherited from the parent.
def model (resolved first : Bool) : Model Nat Bool Empty Unit (numeric Nat) :=
  {ExtraGrant.model false with
    addr := fun _ => path
    frame := fun x => { (ExtraGrant.model false).frame x with
      keys := if first then ["source","on","p","k","h"] else ["source","on","h","k","p"]
      initialRule := rule
      rule := fun _ => rule
      live := fun on k => on || k == "source" || k == "on"
      fallback := fun _ k => if k == "p" then some (.object (if resolved then effective else parentDefault))
        else effective.read k }}

variable (resolved first : Bool)

def run : Nat → ExtraGrant.Full
  | 0 => capture (model resolved first) (start (model resolved first) false (ExtraGrant.initialData true))
  | i+1 => Joint.step (model resolved first) (run i)

def get (i : Nat) (k : String) := (read? (run resolved first i).1.root (path k)).join

def stable (i : Nat) :=
  let m := model resolved first
  let s := (run resolved first i).1
  let f := evaluator m s.shape
  let c := context m s
  (resolve m s.shape s.root == s.shape) && (f.keys ++ f.keys).all fun k =>
    decide (seenF f c k = s.lastF k ∧ seenH f c k = s.lastH k)

theorem verified (i : Nat) :
    stable resolved first i = true ↔ run resolved first (i+1) = run resolved first i := by
  let m := model resolved first
  let t := run resolved first
  have ok : aligned m (t i).1 := by
    cases i with
    | zero => exact initial m _ _
    | succ i => exact Protection.after m (t i).1 (t i).2 _
  have past : ∀ k, k ∉ (m.frame false).keys →
      (t i).1.lastF k = none ∧ (t i).1.lastH k = none := by
    cases i with
    | zero => exact fun _ _ => ⟨rfl,rfl⟩
    | succ i => exact Protection.previous m (t i)
  exact (Protection.test m (t i) ok _ past _ beq_iff_eq).trans (Joint.fixed m (t i) ok).symm

theorem reachable :
    get resolved first 0 "p" = none ∧
    injections (model resolved first) (run resolved first 0).1 = [(path "on",some (.number 1))] ∧
    (run resolved first 1).1.held "p" = true ∧
    (run resolved first 1).1.held "k" = true ∧
    get resolved first 1 "k" = some (.number (if resolved || first then 2 else 1)) ∧
    get resolved first 1 "h" = some (.number 9) := by
  cases resolved <;> cases first <;> exact ⟨rfl,rfl,rfl,rfl,rfl,rfl⟩

theorem first_fixed :
    run resolved first 1 ≠ run resolved first 0 ∧ run resolved first 2 = run resolved first 1 := by
  rw [ne_eq,← verified resolved first 0,← verified resolved first 1]
  cases resolved <;> cases first <;> exact ⟨by intro h; contradiction,rfl⟩

theorem different :
    get false true 1 "k" ≠ get false false 1 "k" ∧
    get true true 1 "k" = get true false 1 "k" := by
  simp only [(reachable false true).2.2.2.2.1,(reachable false false).2.2.2.2.1,
    (reachable true true).2.2.2.2.1,(reachable true false).2.2.2.2.1]
  refine ⟨?_,rfl⟩
  intro h
  have bad : (2 : Nat) = 1 := Value.number.inj (Option.some.inj h)
  contradiction

#print axioms verified
#print axioms reachable
#print axioms first_fixed
#print axioms different

#eval IO.println <| Id.run do
  let row := fun cs => "| " ++ String.intercalate " | " cs ++ " |"
  let head := ["wave","write on","raw parent first","raw child first",
    "resolved parent first","resolved child first","all fixed"]
  let cell := fun r b i k => match get r b i k with
    | some (.number n) => toString n
    | _ => "-"
  let pair := fun r b i => cell r b i "k" ++ "/" ++ cell r b i "h"
  let line := fun i =>
    let w := match injections (model false true) (run false true i).1 with
      | [(_,some (.number n))] => toString n
      | _ => "-"
    let done := [false,true].all fun r => [false,true].all fun b => stable r b i
    row [toString i,w,pair false true i,pair false false i,pair true true i,
      pair true false i,toString done]
  return String.intercalate "\n" ([row head,row (head.map fun _ => "---")] ++ (List.range 2).map line)

end Checks.Scenes.EntryOrder
