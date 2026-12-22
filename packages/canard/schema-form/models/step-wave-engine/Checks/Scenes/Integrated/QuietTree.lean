import Checks.Recurrence.Tree.Protection.Decisions
import Checks.Scenes.Integrated.ReturnNotice

open Wave.StepWave

namespace Checks.Scenes.QuietTree

open Wave.Algebra
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (numeric)
open Wave.StepWave.Integrated.Changing.Decisions (pack finite)
open Checks.Scenes.ReturnNotice (spec input)

abbrev Full := Frame Nat Unit Unit Empty (numeric Nat)

def m : Model Nat Unit Unit Empty (numeric Nat) where
  frame _ := spec
  addr _ k := [.key k]
  view _ r := r
  permits _ _ _ := false
  protect _ _ _ := true

def first := capture m (start m () (some (.object input)))
def second := Protection.step m first
def choices (t : Full) := pack (evaluator m) (context m t.1) spec.keys

theorem unchanged :
    first.1.root = second.1.root ∧ first.1.shape = second.1.shape ∧
    mask first.1 first.2 = mask second.1 second.2 := by
  have next : second = (Wave.StepWave.Tree.complete m first.1 first.1.root,first.2) := by
    change finish m first.1 first.2 (combine m first.1 first.2 []) = _
    rw [Protection.empty, stationary _ _ _ _ rfl]
  have ok := Wave.StepWave.Tree.initial m () (some (.object input))
  have h : aligned m first.1 := ok
  rw [next]
  refine ⟨rfl,rfl,?_⟩
  funext k p
  cases p with
  | nil => exact congrFun (Wave.StepWave.Tree.unchanged m first.1 h).symm k
  | cons => rfl

theorem silent (k : String) :
    (choices first).fireF k = false ∧ (choices second).fireF k = false ∧
    (choices first).fireH k = false ∧ (choices second).fireH k = false := by
  by_cases h : k ∈ spec.keys
  · change k ∈ ["source","twice"] at h
    simp at h
    rcases h with rfl | rfl <;> exact ⟨rfl,rfl,rfl,rfl⟩
  · obtain ⟨a,b⟩ := finite (evaluator m) (context m first.1) spec.keys k h
    obtain ⟨c,d⟩ := finite (evaluator m) (context m second.1) spec.keys k h
    exact ⟨a,c,b,d⟩

theorem necessary :
    (choices first).same = false ∧ (choices second).same = true ∧
    second ≠ first ∧ Protection.step m second = second := by
  have a := Decisions.stop m first spec.keys (initial _ _ _) (fun _ _ => ⟨rfl,rfl⟩)
  have b := Decisions.stop m second spec.keys (valid_next _ _) (previous m first)
  refine ⟨rfl,rfl,fun h => ?_,b.mpr ⟨rfl,rfl⟩⟩
  have failed : (choices first).same = true := (a.mp h).2
  contradiction

#print axioms unchanged
#print axioms silent
#print axioms necessary

#eval IO.println <| Id.run do
  let row := fun cs => "| " ++ String.intercalate " | " cs ++ " |"
  let head := ["wave","source","twice","write twice","fire","same","fixed"]
  let columns := fun (n : String) (t : Full) =>
    let f := evaluator m ()
    let c := context m t.1
    let num := fun v => ((v : Option Nat).map toString).getD "undefined"
    let val := fun k => num (Wave.StepWave.Integrated.observed f c k)
    let req := (Wave.StepWave.Integrated.ask f c "twice").map toString
    let p := choices t
    row [n,val "source",val "twice",req.getD "-",toString (p.fireF "twice"),
      toString p.same,toString (p.same && resolve m () t.1.root == t.1.shape)]
  return String.intercalate "\n" [row head,row (head.map fun _ => "---"),
    columns "0" first,columns "1" second]

end Checks.Scenes.QuietTree
