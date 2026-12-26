import Checks.Recurrence.Tree.Graph
import Wave.StepWave.Tree.Input
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.TreeRows

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree Wave.Schema.Graph.Evaluation
open Wave.StepWave.Integrated (numeric)

abbrev Full := State Nat (Shape Bool) Empty Unit (numeric Nat)

def addr : String → Addr
  | "a" => [.index 0]
  | "b" => [.index 1]
  | "qa" => [.index 0, .key "qty"]
  | "qb" => [.index 1, .key "qty"]
  | "ca" => [.index 0, .key "copy"]
  | "cb" => [.index 1, .key "copy"]
  | _ => []

def keys (two : Bool) :=
  if two then ["qa", "ca", "qb", "cb", "a", "b", "root"] else ["qa", "ca", "a", "root"]

def parts : Addr → List Bool
  | [.index _] => [false]
  | [.index _, .key k] =>
    if k == "qty" then [true] else if k == "copy" then [false] else []
  | _ => []

-- Neither handler changes the length. Supply the slot topology
-- from the external array operation. No condition reads a value.
def graph (two whole : Bool) : Graph Nat Bool Empty Unit (numeric Nat) where
  input := {
    parts := parts
    names := by
      intro p
      refine ⟨["qty", "copy"], ?_⟩
      intro k absent
      simp at absent
      match p with
      | [] => rfl
      | .key _ :: _ => rfl
      | [.index _] => simp [parts, absent.1, absent.2]
      | .index _ :: .index _ :: _ => rfl
      | .index _ :: .key _ :: _ => simp [parts]
    sources := fun _ _ => []
    test := fun _ _ => true
    root := fun _ => some (.array (Wave.Algebra.Array.ofItems
      (if two then [none, none] else [none])))
    view := fun _ _ => none
    addr := addr }
  plans _ := {
    keys := keys two
    initialRule := fun _ => Checks.Schema.Field.numeric
    resolve := fun _ _ => none
    rule := fun _ _ => Checks.Schema.Field.numeric
    live := fun _ _ => false
    fallback := fun _ _ => none
    formula := fun _ _ => none
    expr := fun _ i => nomatch i
    handler := fun _ _ => none
    body := fun k _ v _ =>
      [(if k == "qa" then "ca" else "cb",v.map Value.number)] }
  formula _ := none
  handler b := if b then some () else none
  rule _ p := match p with
    | [] => { allows := fun t => decide (t = .array), fallback := fun _ => none }
    | [.index _] => { allows := fun t => decide (t = .object), fallback := fun _ => none }
    | _ => Checks.Schema.Field.numeric
  depth _ := 3
  permits _ k j := j == (if k == "qa" then "ca" else "cb")
  protect _ _ v := match v with
    | .object _ | .array _ => whole
    | _ => true

def shape (two : Bool) := Wave.Schema.Graph.Evaluation.resolve (graph two false).input (fun _ => none)

def row (n : Nat) : Raw Nat :=
  some (.object (Object.empty.write "qty" (some (.number n))))

def input : Raw Nat := some (.array (Wave.Algebra.Array.ofItems [row 1, row 2]))

def begin (whole : Bool) := start (graph true whole).model (shape true) input
def next (two whole : Bool) (s : Full) := step (graph two whole).model s
def ready (whole : Bool) := next true whole (begin whole)

def cell (two whole : Bool) (s : Full) (k : String) : Option Nat :=
  let m := (graph two whole).model
  Wave.StepWave.Integrated.observed (evaluator m s.shape) (context m s) k

theorem requests (whole : Bool) :
    injections (graph true whole).model (begin whole) =
      [(addr "ca", some (.number 1)), (addr "cb", some (.number 2))] := by
  cases whole <;> rfl

theorem distinction :
    cell true false (ready false) "ca" = some 1 ∧ cell true false (ready false) "cb" = some 2 ∧
    cell true true (ready true) "ca" = none ∧ cell true true (ready true) "cb" = none := by
  exact ⟨rfl, rfl, rfl, rfl⟩

def edited :=
  let m := (graph true false).model
  let raw := write (ready false).root (addr "cb") (some (.number 9))
  transfer m (shape true) raw m (ready false) some

def prior : String → Option String
  | "root" => some "root"
  | "a" => some "b"
  | "qa" => some "qb"
  | "ca" => some "cb"
  | _ => none

def removed :=
  let raw := some (Value.array ((positions edited.root).remove 0))
  transfer (graph false false).model (shape false) raw (graph true false).model edited prior

def stable (two whole : Bool) (s : Full) :=
  let m := (graph two whole).model
  let f := evaluator m s.shape
  let t := context m s
  (keys two ++ keys true).all fun k =>
    decide (Wave.StepWave.Integrated.seenF f t k = s.lastF k ∧
      Wave.StepWave.Integrated.seenH f t k = s.lastH k)

theorem verified (two whole : Bool) (s : Full) (same : s.shape = shape two)
    (valid : aligned (graph two whole).model s)
    (past : ∀ k, k ∉ keys true → s.lastF k = none ∧ s.lastH k = none) :
    stable two whole s = true ↔ next two whole s = s := by
  have eq : Wave.StepWave.Tree.resolve (graph two whole).model s.shape s.root = s.shape :=
    same.symm
  exact test _ _ valid _ past true (iff_of_true rfl eq)

theorem first_fixed (whole : Bool) :
    next true whole (begin whole) ≠ begin whole ∧
    next true whole (ready whole) = ready whole := by
  have a := verified true whole (begin whole) rfl (initial _ _ _) (fun _ _ => ⟨rfl,rfl⟩)
  have b := verified true whole (ready whole) rfl
    (after (graph true whole).model (begin whole) _) (next_cover (graph true whole).model (begin whole))
  constructor
  · intro eq
    have h := a.mpr eq
    cases whole <;> contradiction
  · apply b.mp
    cases whole <;> rfl

theorem survivor :
    next true false edited = edited ∧ next false false removed = removed ∧
    cell false false removed "qa" = some 2 ∧ cell false false removed "ca" = some 9 ∧
    injections (graph false false).model removed = [] := by
  have cover : ∀ k, k ∉ keys true → edited.lastF k = none ∧ edited.lastH k = none :=
    next_cover (graph true false).model (begin false)
  have kept : ∀ k, k ∉ keys true → removed.lastF k = none ∧ removed.lastH k = none := by
    intro k outside
    have h : prior k = none := by
      simp [keys] at outside
      simp [prior, outside]
    simp [removed, transfer, h]
  exact ⟨(verified true false edited rfl (transferred _ _ _ _ _ _) cover).mp rfl,
    (verified false false removed rfl (transferred _ _ _ _ _ _) kept).mp rfl,
    rfl, rfl, rfl⟩

#print axioms requests
#print axioms distinction
#print axioms verified
#print axioms first_fixed
#print axioms survivor

def display (n : Option Nat) := (n.map toString).getD "undefined"

def columns (two whole : Bool) (s : Full) : List String :=
  let m := (graph two whole).model
  let get := cell two whole s
  let row := fun q c => display (get q) ++ "/" ++ display (get c)
  let write := fun k =>
    match Wave.StepWave.Integrated.request (evaluator m s.shape) (context m s) k with
    | none => "-"
    | some batch =>
      match (batch.lookup (if k == "qa" then "ca" else "cb")).join with
      | some (.number n) => toString n
      | _ => "undefined"
  [row "qa" "ca", if two then row "qb" "cb" else "-",
    write "qa" ++ "/" ++ write "qb", toString (stable two whole s)]

#eval IO.println <| Id.run do
  let line := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let head := ["input", "wave", "A row 0", "A row 1", "A writes", "A fixed",
    "B row 0", "B row 1", "B writes", "B fixed"]
  let pair := fun n f => line (["initial", n] ++ columns true false (f false) ++ columns true true (f true))
  let later := fun label two s => line ([label, "0"] ++ columns two false s ++ ["-", "-", "-", "-"])
  return String.intercalate "\n" [line head, line (head.map fun _ => "---"),
    pair "0" begin, pair "1" ready, later "row 1 copy = 9" true edited, later "remove(0)" false removed]

end Checks.Scenes.TreeRows
