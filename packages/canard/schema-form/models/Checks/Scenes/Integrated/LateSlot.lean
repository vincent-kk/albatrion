import Checks.Recurrence.Tree.Protection.Settlement
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.LateSlot

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree
open Wave.StepWave.Integrated (numeric)

abbrev Full := Protection.Frame Nat Bool Empty Unit (numeric Nat)
def path : String → Addr
  | "item" => [.key "rows",.index 0]
  | k => [.key k]

def array (xs : List (Raw Nat)) : Value Nat := .array (Wave.Algebra.Array.ofItems xs)
def root : Raw Nat := some (.object (Object.empty.write "rows" (some (array [none]))))

def rule (k : String) : Interpretation Nat :=
  if k == "rows" then { allows := fun a => decide (a = .array), fallback := fun _ => none }
  else Checks.Schema.Field.numeric

-- The only sender is stage. The two plans issue exactly the same requests.
def model (parentFirst : Bool) : Model Nat Bool Empty Unit (numeric Nat) where
  frame _ := {
    keys := if parentFirst then ["stage","rows","item"] else ["stage","item","rows"]
    initialRule := rule
    resolve := fun f => (f "stage").isSome
    rule := fun _ => rule
    live := fun b k => k != "item" || b
    fallback := fun _ k => if k == "item" then some (.number 5) else none
    formula := fun _ _ => none
    expr := fun _ i => nomatch i
    handler := fun _ k => if k == "stage" then some () else none
    body := fun _ _ v _ => if v.isNone then [("stage",some (.number 1))]
      else [("rows",some (array []))] }
  addr _ := path
  view _ r := r
  permits _ _ j := j == "stage" || j == "rows"
  protect _ _ _ := true

def run (b : Bool) := Protection.trace (model b) (Protection.capture (model b) (start (model b) false root))
def slot (t : Full) := read? t.1.root (path "item")
def stable (b : Bool) (t : Full) :=
  let m := model b
  let f := evaluator m t.1.shape
  let c := context m t.1
  (resolve m t.1.shape t.1.root == t.1.shape) && (f.keys ++ f.keys).all fun k =>
    decide (Wave.StepWave.Integrated.seenF f c k = t.1.lastF k ∧
      Wave.StepWave.Integrated.seenH f c k = t.1.lastH k)

theorem verified (b : Bool) (i : Nat) :
    stable b (run b i) = true ↔ run b (i+1) = run b i := by
  have ok : aligned (model b) (run b i).1 := by
    cases i with
    | zero => exact initial _ _ _
    | succ i => exact Protection.valid_next (model b) (run b i)
  have past : ∀ k, k ∉ ((model b).frame false).keys →
      (run b i).1.lastF k = none ∧ (run b i).1.lastH k = none := by
    cases i with
    | zero => exact fun _ _ => ⟨rfl,rfl⟩
    | succ i => exact Protection.previous (model b) (run b i)
  exact Protection.test (model b) (run b i) ok _ past _ beq_iff_eq

theorem entry (b : Bool) :
    (run b 0).1.held "rows" = true ∧ (run b 0).1.held "item" = false ∧
    injections (model b) (run b 0).1 = [(path "stage",some (.number 1))] ∧
    slot (run b 1) = some (some (.number 5)) ∧
    (run b 1).1.held "item" = true ∧ (run b 1).2 "rows" (.index 0) [] = false ∧
    injections (model b) (run b 1).1 = [(path "rows",some (array []))] := by
  cases b <;> exact ⟨rfl,rfl,rfl,rfl,rfl,rfl,rfl⟩

theorem distinct :
    slot (run true 2) = some (some (.number 5)) ∧
    slot (run false 2) = some none ∧ (run false 2).1.held "item" = true :=
  ⟨rfl,rfl,rfl⟩

theorem length (b : Bool) (i : Nat) (range : i ≤ 2) :
    (positions (read? (run b i).1.root (path "rows")).join).length = 1 := by
  have cases3 : i = 0 ∨ i = 1 ∨ i = 2 := by omega
  rcases cases3 with rfl | rfl | rfl <;> cases b <;> rfl

theorem fixed (b : Bool) :
    run b 1 ≠ run b 0 ∧ run b 2 ≠ run b 1 ∧ run b 3 = run b 2 := by
  rw [ne_eq,ne_eq,← verified b 0,← verified b 1,← verified b 2]
  cases b <;> exact ⟨by intro h; contradiction,by intro h; contradiction,rfl⟩

#print axioms verified
#print axioms entry
#print axioms distinct
#print axioms length
#print axioms fixed

#eval IO.println <| Id.run do
  let row := fun cs => "| " ++ String.intercalate " | " cs ++ " |"
  let head := ["wave","A rows","A held item","A write","A fixed","B rows","B held item","B write","B fixed"]
  let cells := fun b i =>
    let t := run b i
    let xs := match slot t with
      | some (some (.number n)) => "[" ++ toString n ++ "]"
      | some none => "[undefined]"
      | _ => "[]"
    let ws := match injections (model b) t.1 with
      | [([.key "stage"],some (.number n))] => "stage=" ++ toString n
      | [([.key "rows"],some (.array a))] => "rows length=" ++ toString a.length
      | _ => "-"
    [xs,toString (t.1.held "item"),ws,toString (stable b t)]
  let lines := (List.range 3).map fun i => row ([toString i] ++ cells true i ++ cells false i)
  return String.intercalate "\n" ([row head,row (head.map fun _ => "---")] ++ lines)

end Checks.Scenes.LateSlot
