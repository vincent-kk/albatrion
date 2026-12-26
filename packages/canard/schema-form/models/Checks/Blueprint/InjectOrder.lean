import Wave.StepWave.Engine
import Checks.Schema.Field
import Checks.Recurrence.Fragments.Inject.Basic

namespace Checks.Blueprint.InjectOrder

open Wave.Algebra Wave.StepWave Wave.StepWave.Form
open Wave.Recurrence.Inject.Ordered

inductive Site where
  | root | source | parent | child
  deriving DecidableEq

def props : Site → List (String × Site)
  | .root => [("source",.source),("p",.parent)]
  | .parent => [("x",.child)]
  | _ => []

def addr : String → Tree.Addr
  | "source" => [.key "source"]
  | "p" => [.key "p"]
  | "p/x" => [.key "p",.key "x"]
  | _ => []

def obj (n : Nat) : Value Nat := .object (Object.empty.write "x" (some (.number n)))

-- Two possible returns of the same handler. Keys are already resolved.
def entries (parentFirst : Bool) : List (String × Tree.Raw Nat) :=
  let p := ("p",some (obj 1))
  let x := ("p/x",some (Value.number 2))
  if parentFirst then [p,x] else [x,p]

def batch (parentFirst : Bool) : Batch Nat :=
  (entries parentFirst).foldl (fun b e => b.write e.1 (some e.2)) Object.empty

theorem lost : batch true = batch false := by
  apply Object.ext
  intro k
  simp only [batch,entries,ite_true,Bool.false_eq_true,ite_false,List.foldl_cons,
    List.foldl_nil,Object.read_write_at]
  by_cases h : k = "p"
  · subst k; rfl
  · simp [h]

theorem noDecoder (decode : Batch Nat → List String) :
    ¬ ∀ b, decode (batch b) = (entries b).map Prod.fst := by
  intro h
  have both := (h true).symm.trans ((congrArg decode lost).trans (h false))
  exact (by decide : (entries true).map Prod.fst ≠ (entries false).map Prod.fst) both

abbrev Example := Program Nat Site Unit Unit (Engine.numeric Nat)
abbrev Frame := Engine.Frame Nat Site Unit Unit (Engine.numeric Nat)

-- With no override the callback determines the order. A constant override
-- reproduces each of the two old fixed projections on this fixture.
def program (override : Option Bool) : Example where
  graph := {
    roots := [.root], properties := props, items := fun _ _ => [], expand := fun _ _ d => [d]
    allows := fun d k => match d with
      | .root | .parent => decide (k = .object)
      | _ => decide (k = .number) }
  fuel := 5
  key := fun p => match p with
    | [.key k] => k
    | [.key "p",.key "x"] => "p/x"
    | _ => ""
  addr := addr
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ _ => none
  formula := fun _ => none
  handler := fun d => if d = .source then some () else none
  expr := fun _ _ => ⟨[],fun _ => none⟩
  body := fun _ _ v _ => match v with
    | some 1 => entries (override.getD true)
    | some 2 => entries (override.getD false)
    | _ => []
  permits := fun _ _ k => k == "p" || k == "p/x"
  protect := fun _ _ _ => true

def input : Tree.Raw Nat :=
  some (.object ((Object.empty.write "source" (some (.number 0))).write "p" (some (obj 0))))

def cmd (n : Nat) : Engine.Command Nat := (true,Object.empty.write "source" (some (.number n)))

def read (a : Example) (t : Frame) (k : String) :=
  (Engine.numeric Nat).take (Engine.field a t (addr k))

def result (first : Option Bool) (n : Nat) : Option Nat := do
  let a := program first
  let t ← (Engine.boot a 2 id input).join
  let u ← (Engine.edit a 2 t (cmd n)).join
  read a u "p/x"

#print axioms lost
#print axioms noDecoder

-- An absent payload is an explicit write, even after a write to the same
-- destination. An unauthorized key must never reach the fallback address.
theorem repeated :
    Tree.dispatch (program none).model none "source"
      [("p/x",some (.number 3)),("missing",some .null),("p/x",none)] =
      [(addr "p/x",some (.number 3)),(addr "p/x",none)] := by rfl

#print axioms repeated

theorem settled :
    [result none 1, result none 2, result (some true) 1, result (some true) 2,
     result (some false) 1, result (some false) 2] =
    [some 2, some 1, some 2, some 2, some 1, some 1] := by decide +kernel

#print axioms settled

-- Inspect each initial and edited state and one wave successor.
abbrev Row := Option Nat × Option Nat × List String × Bool

def row (a : Example) (t : Frame) (past : List String) : Row :=
  let writes := Tree.injections (a.attached t.2) t.1.1
  (read a t "source", read a t "p/x", writes.map (fun w => a.key w.1), a.stable t past)

def pair (a : Example) (t : Frame) (past : List String) : List Row :=
  [row a t past, row a (a.wave t) (a.frame t.1.1.shape).keys]

def trace (first : Option Bool) : Option (List Row) := do
  let a := program first
  let start ← Transition.initial a id input
  let t ← (Engine.boot a 2 id input).join
  let editRows := fun n => pair a (NestedEdit.submit (cmd n) a t) (a.frame t.1.1.shape).keys
  return pair a start [] ++ editRows 1 ++ editRows 2

def expected (first second : Bool) : List Row :=
  let rows := fun n b =>
    [(some n,some 0,(entries b).map Prod.fst,false),(some n,some (if b then 2 else 1),[],true)]
  [(some 0,some 0,[],false),(some 0,some 0,[],true)] ++ rows 1 first ++ rows 2 second

theorem traces :
    trace none = some (expected true false) ∧
    trace (some true) = some (expected true true) ∧
    trace (some false) = some (expected false false) := by
  refine ⟨?_,?_,?_⟩ <;> decide +kernel

#print axioms traces

-- Print the certified rows without recomputing recursive object projections.
def showRow (r : Row) : String :=
  let (s,x,ws,fixed) := r
  let num := fun (n : Option Nat) => (n.map toString).getD "u"
  let writes := if ws.isEmpty then "-" else String.intercalate "," ws
  s!"{num s} | {num x} | {writes} | {fixed}"

#eval IO.println <| Id.run do
  let rows := (expected true false).zip ((expected true true).zip (expected false false))
  let labels := ["boot | 0","boot | 1","merge 1 | 0","merge 1 | 1","merge 2 | 0","merge 2 | 1"]
  return String.intercalate "\n" ((labels.zip rows).map fun (label,current,left,right) =>
    s!"| {label} | {showRow current} | {showRow left} | {showRow right} |")

end Checks.Blueprint.InjectOrder
