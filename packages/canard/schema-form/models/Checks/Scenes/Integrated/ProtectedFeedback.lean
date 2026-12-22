import Checks.Scenes.Integrated.TypeFeedback
import Checks.Recurrence.Tree.Protection.Reduction
import Wave.Schema.Graph.Reading

open Wave.StepWave

namespace Checks.Scenes.ProtectedFeedback

open Wave.Algebra Wave.Algebra.Value.Path Wave.Recurrence.Settlement
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (numeric)
open Wave.Schema.Interpretation (accept)
open Wave.Algebra.Value.Protection (original support raw_keeps)
open Checks.Scenes.TypeFeedback.Unified (spec)

abbrev Full := Frame Nat Bool Empty Empty (numeric Nat)

def m : Model Nat Bool Empty Empty (numeric Nat) where
  frame _ := {spec true with
    keys := ["root","x"]
    initialRule := fun k => if k == "root" then accept Nat else (spec true).initialRule k
    rule := fun b k => if k == "root" then accept Nat else (spec true).rule b k}
  addr _ k := if k == "root" then [] else [.key k]
  view b r := Wave.Schema.Graph.Reading.compose
    (fun p => match p with | [] => accept Nat | _ => TypeFeedback.rule true b)
    (fun _ => true) [] r 1
  permits _ _ _ := false
  protect _ _ _ := true

def v (one : Bool) : Value Nat := .string (if one then "1" else "2")
def input (one : Bool) : Raw Nat := some (.object (Object.empty.write "x" (some (v one))))
def before (one : Bool) := TypeFeedback.initial true (some (v one))
def first (one : Bool) := capture m (start m (before one).2 (input one))
def atWave (one : Bool) := Protection.trace m (first one)
def supplied (one : Bool) := original (input one) (m.view (before one).2 (input one))
def reduced (one : Bool) := rootTrace m {(first one).1 with held := fun _ => false}
  (support (supplied one))

theorem cover (one : Bool) : covered m (supplied one) (first one).1 (first one).2 := by
  apply initial_cover m (start m (before one).2 (input one))
  · exact ⟨"root", by change "root" ∈ ["root","x"]; simp, rfl, rfl⟩
  · intro k mem _
    change k ∈ ["root","x"] at mem
    simp at mem
    rcases mem with rfl | rfl <;> cases one <;> exact ⟨rfl,rfl⟩

theorem same (one : Bool) (i : Nat) :
    reduced one i = {(atWave one i).1 with held := fun _ => false} :=
  erased m (supplied one) (first one).1 (first one).2 (cover one) (raw_keeps _ _)
    (initial _ _ _) i (fun _ _ => ⟨rfl,rfl⟩)

theorem update (t : Full) :
    (Protection.step m t).1.root = t.1.root ∧
    (Protection.step m t).1.shape = resolve m t.1.shape t.1.root := by
  have silent : formulas m t.1 ++ injections m t.1 = [] := rfl
  unfold Protection.step
  rw [silent, Protection.empty]
  obtain ⟨a,b⟩ := unchanged_activity m t.1 t.2 t.1.root rfl
  rw [a]
  exact ⟨b,rfl⟩

theorem project (one : Bool) (i : Nat) :
    (atWave one i).1.root = input one ∧
    (atWave one i).1.shape = (TypeFeedback.run true (before one) i).2 := by
  induction i with
  | zero => exact ⟨rfl,rfl⟩
  | succ i ih =>
    obtain ⟨a,b⟩ := update (atWave one i)
    refine ⟨a.trans ih.1, b.trans ?_⟩
    rw [ih.1, ih.2]
    have raw : (TypeFeedback.run true (before one) i).1 = some (v one) :=
      TypeFeedback.stored _ _ _
    rw [TypeFeedback.run]
    change _ = TypeFeedback.test (TypeFeedback.rule true _) (TypeFeedback.run true (before one) i).1
    rw [raw]
    cases (TypeFeedback.run true (before one) i).2 <;> cases one <;> rfl

theorem diverges : Diverges (atWave true) := by
  intro n eq
  have hit := congrArg (fun t : Full => t.1.shape) eq
  change (atWave true (n+1)).1.shape = (atWave true n).1.shape at hit
  rw [(project _ _).2, (project _ _).2] at hit
  have bad : Diverges (TypeFeedback.run true (before true)) :=
    (TypeFeedback.classify true _).1.mpr ⟨rfl,rfl⟩
  apply bad n
  exact Prod.ext ((TypeFeedback.stored true (some (v true)) _).trans
    (TypeFeedback.stored true (some (v true)) _).symm) hit

def steady (s : State Nat Bool Empty Empty (numeric Nat)) :=
  resolve m s.shape s.root == s.shape

theorem verified (one : Bool) (i : Nat) :
    (steady (atWave one i).1 = true ↔ atWave one (i+1) = atWave one i) ∧
    (steady (reduced one i) = true ↔ reduced one (i+1) = reduced one i) := by
  have ok : aligned m (atWave one i).1 := by
    cases i with
    | zero => exact initial _ _ _
    | succ i => exact valid_next m (atWave one i)
  have no (s : State Nat Bool Empty Empty (numeric Nat)) :
      Wave.StepWave.Integrated.seenF (evaluator m s.shape) (context m s) = (fun _ => none) ∧
      Wave.StepWave.Integrated.seenH (evaluator m s.shape) (context m s) = (fun _ => none) := by
    constructor
    · funext k
      unfold Wave.StepWave.Integrated.seenF Wave.StepWave.Integrated.formula
      split <;> rfl
    · funext k
      unfold Wave.StepWave.Integrated.seenH Wave.StepWave.Integrated.handler
      split <;> rfl
  have base : steady (atWave one i).1 = true ↔ atWave one (i+1) = atWave one i := by
    change _ ↔ Protection.step m (atWave one i) = atWave one i
    rw [criterion _ _ ok, steady, beq_iff_eq, (no _).1, (no _).2]
    symm
    apply and_iff_left_of_imp
    intro _
    cases i with
    | zero => exact ⟨rfl,rfl⟩
    | succ i =>
      obtain ⟨a,b⟩ := no (atWave one i).1
      exact ⟨a.symm,b.symm⟩
  refine ⟨base,?_⟩
  have check := exact_step m _ _ _ (cover one) (raw_keeps _ _) (initial _ _ _) i (fun _ _ => ⟨rfl,rfl⟩)
  exact Iff.trans (show steady (reduced one i) = true ↔ steady (atWave one i).1 = true by
    rw [same]; exact Iff.rfl) (base.trans check.symm)

theorem settles : atWave false 1 = atWave false 0 := (verified false 0).1.mp rfl

theorem reduced_results : Diverges (reduced true) ∧ reduced false 1 = reduced false 0 := by
  constructor
  · exact (exact_run m _ _ _ (cover true) (raw_keeps _ _) (initial _ _ _)
      (fun _ => ⟨rfl,rfl⟩)).2.mpr diverges
  · rw [same, same, settles]

#print axioms verified
#print axioms cover
#print axioms same
#print axioms update
#print axioms project
#print axioms diverges
#print axioms settles
#print axioms reduced_results

#eval IO.println <| Id.run do
  let row := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let head := ["case","wave","full arm","full x","full fixed","reduced arm","reduced x","reduced fixed"]
  let cols := fun (s : State Nat Bool Empty Empty (numeric Nat)) =>
    let x := match (read? (m.view s.shape s.root) [.key "x"]).join with
      | some (.number n) => toString n
      | some (.string v) => reprStr v
      | _ => "undefined"
    [if s.shape then "then" else "else", x, toString (steady s)]
  let mut lines := [row head, row (head.map fun _ => "---")]
  for (label,one,count) in [("A",true,4),("B",false,1)] do
    for i in [:count] do
      lines := lines ++ [row ([label,toString i] ++ cols (atWave one i).1 ++ cols (reduced one i))]
  return String.intercalate "\n" lines

end Checks.Scenes.ProtectedFeedback
