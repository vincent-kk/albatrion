import Wave.StepWave.Form.Structure.Fragments
import Wave.StepWave.Form.Input.Supply
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.GraphForm

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form Wave.StepWave.Tree
open Wave.StepWave.Tree.Protection
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (numeric)

inductive Site where
  | base | extra | source | flag | y | twice
  deriving DecidableEq

def declarations : Site → Fragments.Part Unit Site
  | .base => .allOf [.site .base,.cond () (.site .extra) (.allOf [])]
  | d => .site d

def props : Site → List (String × Site)
  | .base => [("source",.source),("on",.flag),("twice",.twice)]
  | .extra => [("y",.y)]
  | _ => []

def addr (k : String) : Addr := if k == "" then [] else [.key k]

def schema : Form.Schema Nat Site :=
  {(Fragments.graph [.base] props (fun _ _ => []) declarations
      (fun root _ _ => (numeric Nat).take (read? root (addr "on")).join == some 1)
      (fun _ _ _ => true)) with
    allows := fun d k => match d with
      | .base | .extra => decide (k = .object)
      | _ => decide (k = .number) }

def program (budget : Nat) : Program Nat Site Unit Unit (numeric Nat) where
  graph := schema
  fuel := budget
  key := fun p => match p with | [.key k] => k | _ => ""
  addr := addr
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ p => match p with | [.key "y"] => some (.number 3) | _ => none
  formula := fun d => if d = .twice then some () else none
  handler := fun d => if d = .source then some () else none
  expr := fun _ _ => ⟨["y"],fun xs => xs.head?.join.map (fun n => n * 2)⟩
  body := fun _ _ v _ => [("on",v.map Value.number)]
  permits := fun _ _ j => j == "on"
  protect := fun _ _ _ => true

abbrev State := Form.Full Nat (Layout Site) Unit Unit (numeric Nat)

def input : Object String (Value Nat) :=
  (Object.empty.write "source" (some (.number 1))).write "y" (some (.number 7))

def init (fuel : Nat) : State :=
  let x := schema.table (some (.object input)) fuel
  let a := program fuel
  enterFrom a.model namesAt depthOf x (some (.object input)) (Supply.prepare x (a.fallback x) a (some (.object input)))

theorem initialized (fuel : Nat) (ok : (schema.table (some (.object input)) fuel).isSome = true) :
    let r := some (Value.object input)
    Supply.beginWith ((program fuel).fallback (schema.table r fuel)) (program fuel) r r =
      some (init fuel) := by
  intro r
  change (if (schema.table r fuel).isSome then some (init fuel) else none) = _
  rw [ite_eq_left ok]

#print axioms initialized

def run : Nat → State
  | 0 => init 5
  | i+1 => (program 5).wave (run i)

def value (t : State) (k : String) :=
  let m := (program 5).attached t.2
  (numeric Nat).take (read? (m.view t.1.1.shape t.1.1.root) (addr k)).join

def past : Nat → List String
  | 0 => []
  | i+1 => ((program 5).frame (run i).1.1.shape).keys

def stable (i : Nat) := (program 5).stable (run i) (past i)
theorem verified (i : Nat) (ok : (run i).1.1.shape.isSome = true) :
    stable i = true ↔ (program 5).checked (run i) = some (run i) := by
  apply Program.verified _ _ _ _ _ _ ok
  · cases i with
    | zero => exact fun _ _ => ⟨rfl,rfl⟩
    | succ i => exact Program.previous _ _
  · cases i with
    | zero => exact Wave.StepWave.Form.startAligned ((program 5).attached (init 5).2) _ _ _
    | succ i => exact (program 5).aligned_after (run i)
  · cases i with
    | zero =>
      exact Wave.StepWave.Activity.Extras.Nested.prune_twice _ _
    | succ i => exact (program 5).apart (run i)

theorem checked_transition (a : Program Nat Site Unit Unit (numeric Nat)) (t : State) :
    a.checked t = some (a.wave t) ↔ (a.wave t).1.1.shape.isSome = true := by
  change (if (a.wave t).1.1.shape.isSome then some (a.wave t) else none) = some (a.wave t) ↔ _
  split <;> simp_all

theorem first_of_tests
    (valid : ∀ i ≤ 2, (run i).1.1.shape.isSome = true)
    (observed : stable 0 = false ∧ stable 1 = false ∧ stable 2 = true) :
    run 1 ≠ run 0 ∧ run 2 ≠ run 1 ∧ run 3 = run 2 := by
  have changed (i : Nat) (small : i < 2) (off : stable i = false) : run (i+1) ≠ run i := by
    intro eq
    have yes := (checked_transition (program 5) (run i)).mpr (valid (i+1) small)
    change (program 5).checked (run i) = some (run (i+1)) at yes
    rw [eq,← verified i (valid i (by omega)),off] at yes
    contradiction
  have quiet := (verified 2 (valid 2 (by decide))).mp observed.2.2
  refine ⟨changed 0 (by decide) observed.1, changed 1 (by decide) observed.2.1,?_⟩
  have last (a : Program Nat Site Unit Unit (numeric Nat)) (t : State)
      (fixed : a.checked t = some t) : a.wave t = t := by
    rw [Program.checked_proposal] at fixed
    split at fixed
    · exact Option.some.inj fixed
    · contradiction
  exact last _ _ quiet

#print axioms verified
#print axioms checked_transition
#print axioms first_of_tests

theorem observed :
    (run 0).1.1.shape.isSome = true ∧ (run 1).1.1.shape.isSome = true ∧
    (run 2).1.1.shape.isSome = true ∧ stable 0 = false ∧ stable 1 = false ∧ stable 2 = true := by
  decide +kernel

theorem first : run 1 ≠ run 0 ∧ run 2 ≠ run 1 ∧ run 3 = run 2 := by
  apply first_of_tests _ observed.2.2.2
  intro i h
  have small : i = 0 ∨ i = 1 ∨ i = 2 := by omega
  rcases small with rfl | rfl | rfl
  · exact observed.1
  · exact observed.2.1
  · exact observed.2.2.1

theorem values :
    value (run 0) "y" = some 7 ∧ value (run 1) "y" = some 3 ∧
    value (run 2) "twice" = some 6 ∧ (init 4).1.1.shape.isSome = true ∧
    ((program 4).checked (init 4)).isSome = false := by decide +kernel

#print axioms observed
#print axioms first
#print axioms values

-- Certify each displayed observation without repeatedly evaluating
-- the entire tree in the formatter.
abbrev Row := Option Nat × Option Nat × Option Nat × Option Nat ×
  List (Option Nat) × List (Option Nat) × Bool
def report (i : Nat) : Row :=
  let t := run i
  let m := (program 5).attached t.2
  let showWrite := fun (ws : List (Change Nat)) => ws.map fun w => (numeric Nat).take w.2
  (t.1.1.shape.map List.length,value t "on",value t "y",value t "twice",
    showWrite (injections m t.1.1),showWrite (formulas m t.1.1),stable i)

def rows : List Row := [
  (some 4,none,some 7,none,[some 1],[some 14],false),
  (some 5,some 1,some 3,some 14,[],[some 6],false),
  (some 5,some 1,some 3,some 6,[],[],true)]

theorem table : (init 4).1.1.shape.map List.length = some 4 ∧
    ((program 4).checked (init 4)).isSome = false ∧
    (List.range 3).map report = rows := by
  refine ⟨by decide +kernel,by decide +kernel,?_⟩
  simp only [show List.range 3 = [0,1,2] from rfl, List.map_cons,List.map_nil,rows,List.cons.injEq]
  refine ⟨?_,?_,?_,True.intro⟩
  all_goals
    repeat' apply Prod.ext
    all_goals decide +kernel

#print axioms table

#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let head := ["wave","A fields","A next","B fields","B on","B parent.y","B twice",
    "B inject","B derived","B fixed"]
  let num := fun n => match n with | some (v : Nat) => toString v | none => "-"
  let write := fun (ws : List (Option Nat)) => match ws with
    | [none] => "undefined"
    | [some v] => toString v
    | _ => "-"
  let mut lines := [line head,line (head.map fun _ => "---")]
  for (r,i) in rows.zipIdx do
    let (size,on,y,twice,inj,f,fixed) := r
    lines := lines ++ [line [toString i,if i == 0 then "4" else "-",
      if i == 0 then "exhausted" else "-",num size,num on,num y,num twice,
      write inj,write f,toString fixed]]
  return String.intercalate "\n" lines

end Checks.Scenes.GraphForm
