import Wave.StepWave.Form.Structure.Fragments
import Wave.StepWave.Form.Input.Ownership
import Wave.StepWave.Form.Input.Supply
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.GraphMove

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Form Wave.StepWave.Tree
open Wave.StepWave.Tree.Protection
open Wave.StepWave.Activity.Extras (clean)
open Wave.StepWave.Activity.Extras.Nested (Data prune)
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (numeric)

inductive Site where
  | root | single | row | details | y | twice
  deriving DecidableEq

def schema : Form.Schema Nat Site :=
  {(Fragments.graph [.root]
      (fun d => if d = .details then [("y",.y),("twice",.twice)] else [])
      (fun d _ => match d with | .root => [.row] | .single => [.details] | _ => [])
      (fun d => if d = .root then .allOf [.site .root,.cond () (.site .single) (.allOf [])]
        else .site d)
      (fun raw _ _ => (positions raw).length == 1) (fun _ _ _ => true)) with
    allows := fun d k => match d with
      | .root | .single => decide (k = .array)
      | .row | .details => decide (k = .object)
      | _ => decide (k = .number) }

def key : Addr → String
  | [] => ""
  | [.index 0] => "0"
  | [.index 1] => "1"
  | [.index 0,.key k] => k
  | _ => "outside"

def addr : String → Addr
  | "" => []
  | "0" => [.index 0]
  | "1" => [.index 1]
  | k => [.index 0,.key k]

def a : Program Nat Site Unit Empty (numeric Nat) where
  graph := schema
  fuel := 4
  key := key
  addr := addr
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ p => if key p == "y" then some (.number 3) else none
  formula := fun d => if d = .twice then some () else none
  handler := fun _ => none
  expr := fun _ _ => ⟨["y"],fun xs => xs.head?.join.map (fun n => n * 2)⟩
  body := fun _ i => nomatch i
  permits := fun _ _ _ => false
  protect := fun _ _ _ => true

abbrev State := Form.Full Nat (Layout Site) Unit Empty (numeric Nat)

def obj (n : Nat) := (Object.empty.write "y" (some (Value.number n))).write "tag" (some (.number (n+1)))
def startRows : Rows Nat :=
  Wave.Algebra.Array.ofItems [some (.object (obj 4)),some (.object (obj 7))]

def initial : State :=
  let raw := some (Value.array startRows)
  let x := schema.table raw a.fuel
  enterFrom a.model namesAt depthOf x raw (Supply.prepare x (a.fallback x) a raw)

theorem initialized :
    let raw := some (Value.array startRows)
    let x := schema.table raw a.fuel
    Supply.beginWith (a.fallback x) a raw raw = some initial := by
  rfl

#print axioms initialized

def back (k : String) : Option String :=
  match k with
  | "" => some ""
  | "0" => (Form.prior (N := Nat) startRows.length (.remove 0) 0).map (fun i => key [.index i])
  | _ => none

def moved : Data Nat where
  slot _ _ := none
  keys
  | .index 0 :: rest => Ownership.move startRows (.remove 0) 0
      (fun i => ⟨fun p => initial.2 (.index i :: p),fun _ _ => none⟩) Data.empty rest
  | _ => Object.empty

def supply (x : Layout Site) (r : Raw Nat) : Raw Nat × Data Nat :=
  let fields := namesAt x [.index 0]
  let y := Ownership.originalAt Object.empty fields true Object.empty Object.empty "y"
    (a.rule x (addr "y")) (a.fallback x (addr "y"))
  (if y.isSome then write r (addr "y") y else r,moved)

def changed : State :=
  Form.change a.model namesAt depthOf (initial.1,moved) [] (.method (.remove 0)) supply back

def settled := a.wave changed

def num (t : State) (k : String) :=
  let r := (a.attached t.2).view t.1.1.shape t.1.1.root
  (numeric Nat).take (read? r (addr k)).join

def seen := (a.frame changed.1.1.shape).keys

theorem initial_test : a.stable initial [] = true ↔ a.checked initial = some initial := by
  apply Program.verified
  · exact fun _ _ => ⟨rfl,rfl⟩
  · exact Wave.StepWave.Form.startAligned (a.attached initial.2) _ _ _
  · exact Wave.StepWave.Activity.Extras.Nested.prune_twice _ _
  · rfl

theorem changed_test : a.stable changed [] = true ↔ a.checked changed = some changed := by
  apply Program.verified
  · intro k _
    change (back k).bind initial.1.1.lastF = none ∧ (back k).bind initial.1.1.lastH = none
    cases back k <;> exact ⟨rfl,rfl⟩
  · exact (atomic a.model namesAt depthOf (initial.1,moved) [] (.method (.remove 0)) supply back).2.2.1
  · exact (atomic a.model namesAt depthOf (initial.1,moved) [] (.method (.remove 0)) supply back).2.2.2
  · decide +kernel

theorem final_test (valid : settled.1.1.shape.isSome = true) :
    a.stable settled seen = true ↔ a.checked settled = some settled := by
  apply Program.verified _ _ _ (a.previous changed) _ (a.apart changed) valid
  exact a.aligned_after changed

theorem before :
    a.stable initial [] = true ∧ num initial "y" = some 4 ∧
    num changed "tag" = some 8 ∧ num changed "y" = some 3 ∧
    num changed "twice" = none ∧ a.stable changed [] = false := by decide +kernel

theorem result :
    settled.1.1.shape.isSome = true ∧ num settled "tag" = some 8 ∧
    num settled "y" = some 3 ∧ num settled "twice" = some 6 ∧
    a.stable settled seen = true := by decide +kernel

#print axioms initial_test
#print axioms changed_test
#print axioms final_test
#print axioms before
#print axioms result

theorem first :
    a.checked initial = some initial ∧ a.checked changed = some settled ∧
    settled ≠ changed ∧ a.checked settled = some settled := by
  have live : (a.wave changed).1.1.shape.isSome = true := result.1
  have step : a.checked changed = some settled := by
    change (if (a.wave changed).1.1.shape.isSome then some settled else none) = some settled
    rw [live];rfl
  refine ⟨initial_test.mp before.1,step,?_,(final_test live).mp result.2.2.2.2⟩
  intro eq
  have off := before.2.2.2.2.2
  have bad := (changed_test.mpr (step.trans (congrArg some eq))).symm.trans off
  exact Bool.noConfusion bad

#print axioms first

#eval IO.println <| Id.run do
  let line := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let head := ["input","wave","length","row 0 tag","row 0 y","extra y","twice","derived","fixed"]
  let showN := fun x => match x with | some (n : Nat) => toString n | _ => "-"
  let row := fun op i (t : State) ks =>
    let m := a.attached t.2
    let request := match formulas m t.1.1 with
      | [(_,some (.number n))] => toString n
      | _ => "-"
    line [op,i,toString (positions t.1.1.root).length,showN (num t "tag"),showN (num t "y"),
      showN ((numeric Nat).take ((t.2 [.index 0]).read "y")),showN (num t "twice"),request,
      toString (a.stable t ks)]
  return String.intercalate "\n" [line head,line (head.map fun _ => "---"),
    row "initial" "0" initial [],row "remove(0)" "0" changed [],row "remove(0)" "1" settled seen]

end Checks.Scenes.GraphMove
