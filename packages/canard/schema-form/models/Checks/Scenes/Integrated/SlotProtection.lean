import Checks.Recurrence.Tree.Protection.Settlement
import Wave.Schema.Graph.Reading
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.SlotProtection

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema Wave.StepWave.Tree
open Wave.StepWave.Integrated (numeric request)

abbrev Full := Protection.Frame Nat Unit Empty Unit (numeric Nat)

def inputItems : Value Nat := .array (Wave.Algebra.Array.ofItems
  [some (.string "123"), some (.string "abc"), none])

def proposed (long : Bool) : Value Nat := .array (Wave.Algebra.Array.ofItems
  ((if long then [7,8,9,10] else [7]).map (fun n => some (.number n))))

def input : Raw Nat := some (.object ((Object.empty.write "source"
  (some (.number 1))).write "rows" (some inputItems)))

def rule : Addr → Interpretation Nat
  | [] => {allows := fun t => decide (t = .object), fallback := fun _ => none}
  | [.key "rows"] => {allows := fun t => decide (t = .array), fallback := fun _ => none}
  | _ => Checks.Schema.Field.numeric

-- The two keys in the calculation frame are the sender and its
-- destination. The item interpretations are composed by the reader.
def model (long : Bool) : Model Nat Unit Empty Unit (numeric Nat) where
  frame _ := {
    keys := ["source", "rows"]
    initialRule := fun k => rule [.key k]
    resolve := fun _ => ()
    rule := fun _ k => rule [.key k]
    live := fun _ _ => true
    fallback := fun _ _ => none
    formula := fun _ _ => none
    expr := fun _ i => nomatch i
    handler := fun _ k => if k == "source" then some () else none
    body := fun _ _ _ _ => [("rows",some (proposed long))] }
  addr _ k := [.key k]
  view _ v := Wave.Schema.Graph.Reading.compose rule (fun _ => true) [] v 3
  permits _ _ j := j == "rows"
  protect _ _ _ := true

def startAt (b : Bool) := Protection.capture (model b) (start (model b) () input)
def result (b : Bool) := Protection.step (model b) (startAt b)

def items (tree : Raw Nat) := (read? tree [.key "rows"]).join
def view (b : Bool) (t : Full) := items ((model b).view () t.1.root)
def stable (b : Bool) (t : Full) :=
  let f := evaluator (model b) ()
  let c := context (model b) t.1
  (f.keys ++ f.keys).all fun k =>
    decide (Wave.StepWave.Integrated.seenF f c k = t.1.lastF k ∧
      Wave.StepWave.Integrated.seenH f c k = t.1.lastH k)

theorem verified (b : Bool) (t : Full) (ok : aligned (model b) t.1)
    (past : ∀ k, k ∉ ((model b).frame ()).keys → t.1.lastF k = none ∧ t.1.lastH k = none) :
    stable b t = true ↔ Protection.step (model b) t = t :=
  Protection.test _ _ ok _ past true (iff_of_true rfl rfl)

theorem first_fixed (b : Bool) :
    result b ≠ startAt b ∧ Protection.step (model b) (result b) = result b := by
  have init := verified b (startAt b) (initial _ _ _) (fun _ _ => ⟨rfl,rfl⟩)
  have done := verified b (result b) (Protection.valid_next (model b) (startAt b))
    (Protection.previous (model b) (startAt b))
  constructor
  · intro eq
    have hit := init.mpr eq
    cases b <;> contradiction
  · apply done.mp
    cases b <;> rfl

theorem original (b : Bool) :
    read? (items (result b).1.root) [.index 0] = some (some (.string "123")) ∧
    read? (view b (result b)) [.index 0] = some (some (.number 123)) := by
  cases b <;> exact ⟨rfl,rfl⟩

theorem long_case :
    let a := view true (result true)
    (positions a).length = 3 ∧
    read? a [.index 1] = some (some (.number 8)) ∧
    read? a [.index 2] = some (some (.number 9)) ∧
    read? a [.index 3] = none := by
  exact ⟨rfl,rfl,rfl,rfl⟩

theorem short_case :
    let a := view false (result false)
    (positions a).length = 3 ∧ read? a [.index 1] = some none ∧ read? a [.index 2] = some none := by
  exact ⟨rfl,rfl,rfl⟩

#print axioms verified
#print axioms first_fixed
#print axioms original
#print axioms long_case
#print axioms short_case

def showValue : Raw Nat → String
  | some (.number n) => toString n
  | some (.string s) => "\"" ++ s ++ "\""
  | _ => "undefined"

def showArray (r : Raw Nat) : String :=
  "[" ++ String.intercalate ", " ((positions r).items.map showValue) ++ "]"

def columns (b : Bool) (s : Full) : List String :=
  let call := request (evaluator (model b) ()) (context (model b) s.1) "source"
  let send := match call with
    | some batch => showArray (batch.lookup "rows").join
    | none => "-"
  [showArray (items s.1.root), showArray (view b s), send, toString (stable b s)]

#eval IO.println <| Id.run do
  let line := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let head := ["wave", "A raw", "A read", "A write rows", "A fixed", "B raw", "B read", "B write rows", "B fixed"]
  let row := fun n f => line ([n] ++ columns true (f true) ++ columns false (f false))
  return String.intercalate "\n" [line head, line (head.map fun _ => "---"),
    row "0" startAt, row "1" result]

end Checks.Scenes.SlotProtection
