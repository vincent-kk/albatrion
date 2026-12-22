import Checks.Scenes.Integrated.AddressProtection
import Checks.Recurrence.Tree.Protection.Sparse

open Wave.StepWave

namespace Checks.Scenes.SparseAddress

open Checks.Scenes.AddressProtection
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (seenF seenH)

def visit (k : String) := k == "stage"

def walk (b : Bool) : Nat → Full
  | 0 => begin b
  | i+1 => Sparse.advance model (walk b i) visit

theorem outside (t : Full) (k : String) (skip : visit k = false) :
    seenF (evaluator model ()) (context model t.1) k = none ∧
    seenH (evaluator model ()) (context model t.1) k = none := by
  unfold seenF seenH Wave.StepWave.Integrated.formula Wave.StepWave.Integrated.handler
  have h : k ≠ "stage" := by simpa [visit] using skip
  simp [evaluator, model,h]

theorem select_only : (model.frame ()).keys.filter visit = ["stage"] := rfl

theorem all (b : Bool) : walk b = run b := by
  funext n
  induction n with
  | zero => rfl
  | succ n ih =>
    rw [walk, ih]
    apply Sparse.exact_wave
    intro k h
    obtain ⟨f,g⟩ := outside (run b n) k h
    cases n with
    | zero => exact ⟨f,g⟩
    | succ n =>
      obtain ⟨x,y⟩ := outside (run b n) k h
      exact ⟨f.trans x.symm,g.trans y.symm⟩

theorem writes_to_skipped :
    visit "address" = false ∧
    cell (walk false 1) "country" = some (.string "KR") ∧
    cell (walk false 2) "country" = some (.string "JP") ∧
    cell (walk true 2) "country" = some (.string "KR") := by
  rw [all,all]
  exact ⟨rfl,results.1,results.2.2.1,results.2.2.2.1⟩

theorem first (b : Bool) :
    walk b 1 ≠ walk b 0 ∧ walk b 2 ≠ walk b 1 ∧ walk b 3 = walk b 2 := by
  rw [all]
  exact first_fixed b

#print axioms outside
#print axioms select_only
#print axioms all
#print axioms writes_to_skipped
#print axioms first

theorem check (b : Bool) (i : Nat) :
    stable (walk b i) = true ↔ walk b (i+1) = walk b i := by
  rw [all]
  exact verified b i

#print axioms check

#eval IO.println <| Id.run do
  let line := fun cs => "| " ++ String.intercalate " | " cs ++ " |"
  let head := ["case","wave","full country","full write","full fixed",
    "sparse country","sparse write","sparse fixed"]
  let display := fun (v : Raw Nat) => match v with
    | some (.string name) => name
    | _ => "undefined"
  let cols := fun (t : Full) (ws : List (Change Nat)) =>
    let target := ws.find? (fun w => match w.1 with
      | [.key "address"] => true
      | _ => false)
    let write := match target with
      | none => "-"
      | some w => display (Wave.Algebra.Value.Path.read? w.2 [.key "country"]).join
    [display (cell t "country"),write,toString (stable t)]
  let mut lines := [line head,line (head.map fun _ => "---")]
  for (label,b) in [("A",false),("B",true)] do
    for i in [:3] do
      let a := run b i
      let c := walk b i
      lines := lines ++ [line ([label,toString i] ++ cols a (formulas model a.1 ++ injections model a.1)
        ++ cols c (Sparse.writes model c ((model.frame ()).keys.filter visit)
          ((model.sources ()).filter visit)))]
  return String.intercalate "\n" lines

end Checks.Scenes.SparseAddress
