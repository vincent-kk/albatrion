import Checks.Scenes.Integrated.TreeRows
import Checks.Recurrence.Tree.Direct

open Wave.StepWave

namespace Checks.Scenes.TreeParent

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree Wave.Schema.Graph
open Wave.StepWave.Integrated (numeric)

-- The graph and both handlers are unchanged. Only the way in which
-- their calculated requests interact with protected targets differs.
theorem children :
    let m := (TreeRows.graph true true).model
    let s := TreeRows.begin true
    let t := Direct.step m s
    TreeRows.cell true true t "ca" = some 1 ∧ TreeRows.cell true true t "cb" = some 2 ∧
      Direct.step m s ≠ s ∧ Direct.step m t = t := by
  intro m s t
  have ok : aligned m s := initial _ _ _
  have ok' : aligned m t := by
    intro k
    change Wave.StepWave.Integrated.active (m.frame t.shape) t.shape k = false →
      carry m s t.shape k = false
    intro off
    simp [carry, grant, off]
  have covered : ∀ k, k ∉ TreeRows.keys true → t.lastF k = none ∧ t.lastH k = none :=
    next_cover m s
  refine ⟨rfl, rfl, ?_, ?_⟩
  · exact fun eq => (TreeRows.first_fixed true).1 ((Direct.same_test m s ok).mp eq)
  · apply (Direct.same_test m t ok').mpr
    apply (TreeRows.verified true true t rfl ok' covered).mp
    exact (by decide +kernel :
      TreeRows.stable true true (Direct.step (TreeRows.graph true true).model
        (TreeRows.begin true)) = true)

abbrev Full := State Nat Unit Empty Unit (numeric Nat)

def location : String → Addr
  | "x" => [.key "p", .key "x"]
  | k => [.key k]

def rule : Addr → Interpretation Nat
  | [] | [.key "p"] => {allows := fun t => decide (t = .object), fallback := fun _ => none}
  | _ => Checks.Schema.Field.numeric

def model (direct : Bool) : Model Nat Unit Empty Unit (numeric Nat) where
  frame _ := {
    keys := ["source", "p", "x"]
    initialRule := fun k => rule (location k)
    resolve := fun _ => ()
    rule := fun _ k => rule (location k)
    live := fun _ _ => true
    fallback := fun _ _ => none
    formula := fun _ _ => none
    expr := fun _ i => nomatch i
    handler := fun _ k => if k == "source" then some () else none
    body := fun _ _ v _ => [("p",some (.object
      (Object.empty.write "x" (v.map Value.number))))] }
  addr _ := location
  view _ v := Reading.compose rule (fun _ => true) [] v 3
  permits _ _ j := j == "p"
  protect _ _ v := match v with
    | .object _ | .array _ => direct
    | _ => true

def input : Raw Nat :=
  some (.object ((Object.empty.write "source" (some (.number 2))).write "p" (some (.object Object.empty))))

def begin (direct : Bool) : Full := start (model direct) () input

def wave (direct : Bool) (s : Full) :=
  if direct then Direct.step (model direct) s else step (model direct) s

def settled (direct : Bool) := wave direct (begin direct)

def get (direct : Bool) (s : Full) (k : String) :=
  Wave.StepWave.Integrated.observed (evaluator (model direct) ()) (context (model direct) s) k

def stable (direct : Bool) (s : Full) :=
  let m := model direct
  let f := evaluator m ()
  let t := context m s
  (f.keys ++ f.keys).all fun k =>
    decide (Wave.StepWave.Integrated.seenF f t k = s.lastF k ∧
      Wave.StepWave.Integrated.seenH f t k = s.lastH k)

theorem verified (d : Bool) (s : Full) (ok : aligned (model d) s)
    (past : ∀ k, k ∉ ((model d).frame ()).keys → s.lastF k = none ∧ s.lastH k = none) :
    stable d s = true ↔ wave d s = s := by
  have same : Wave.StepWave.Tree.resolve (model d) s.shape s.root = s.shape := rfl
  have eq : stable d s = true ↔ step (model d) s = s :=
    test _ _ ok _ past true (iff_of_true rfl same)
  unfold wave
  cases d
  · exact eq
  · exact eq.trans (Direct.same_test _ _ ok).symm

theorem first_fixed (d : Bool) :
    wave d (begin d) ≠ begin d ∧ wave d (settled d) = settled d := by
  have ok := verified d (begin d) (initial _ _ _) (fun _ _ => ⟨rfl,rfl⟩)
  have alignedNext : aligned (model d) (settled d) := by
    cases d <;> intro k <;>
      change Wave.StepWave.Integrated.active _ () k = false → carry _ _ () k = false
    all_goals intro h; simp [carry, grant, h]
  have past : ∀ k, k ∉ ((model d).frame ()).keys →
      (settled d).lastF k = none ∧ (settled d).lastH k = none := by
    cases d
    · exact next_cover (model false) (begin false)
    · exact next_cover (model true) (begin true)
  constructor
  · intro eq
    have h := ok.mpr eq
    cases d <;> contradiction
  · apply (verified _ _ alignedNext past).mp
    cases d <;> rfl

theorem contrast :
    injections (model true) (begin true) = injections (model false) (begin false) ∧
    (settled true).root = input ∧ get true (settled true) "x" = none ∧
    get false (settled false) "x" = some 2 := by
  refine ⟨rfl, ?_, rfl, rfl⟩
  rfl

#print axioms children
#print axioms verified
#print axioms first_fixed
#print axioms contrast

def columns (d : Bool) (s : Full) : List String :=
  let read := get d s
  let m := model d
  let send := Wave.StepWave.Integrated.request (evaluator m ()) (context m s) "source"
  let write := match send with
    | none => "-"
    | some batch =>
      match (read? (batch.lookup "p").join [.key "x"]).join with
      | some (.number n) => "{x:" ++ toString n ++ "}"
      | _ => "undefined"
  let p := match (read? (m.view () s.root) [.key "p"]).join with
    | some (.object _) => ((read "x").map (fun n => "{x:" ++ toString n ++ "}")).getD "{}"
    | _ => "undefined"
  [TreeRows.display (read "source"), p, TreeRows.display (read "x"), write, toString (stable d s)]

#eval IO.println <| Id.run do
  let line := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let head := ["wave", "A source", "A p", "A p.x", "A write p", "A fixed",
    "B source", "B p", "B p.x", "B write p", "B fixed"]
  let row := fun label f => line ([label] ++ columns true (f true) ++ columns false (f false))
  return String.intercalate "\n" [line head, line (head.map fun _ => "---"),
    row "0" begin, row "1" settled]

end Checks.Scenes.TreeParent
