import Wave.StepWave.Form.Structure.Fragments
import Wave.StepWave.Form.Input.EntryDefaults
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.ObjectDefaults

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form Wave.StepWave.Tree
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (numeric)

inductive Site where
  | root | gate | on | p | k | h
  deriving DecidableEq

def props : Site → List (String × Site)
  | .root => [("on",.on)]
  | .gate => [("p",.p)]
  | .p => [("k",.k),("h",.h)]
  | _ => []

def parts : Site → Fragments.Part Unit Site
  | .root => .allOf [.site .root,.cond () (.site .gate) (.allOf [])]
  | d => .site d

def graph : Form.Schema Nat Site :=
  {(Fragments.graph [.root] props (fun _ _ => []) parts
      (fun r _ _ => (numeric Nat).take (read? r [.key "on"]).join == some 1)
      (fun _ _ _ => true)) with
    allows := fun d k => match d with
      | .root | .gate | .p => decide (k = .object)
      | _ => decide (k = .number) }

def own : Addr → Raw Nat
  | [.key "p"] => some (.object ((Object.empty.write "k" (some (.number 1))).write
      "h" (some (.number 9))))
  | [.key "p",.key "k"] => some (.number 2)
  | _ => none

def addr : String → Addr
  | "" => []
  | "on" => [.key "on"]
  | "p" => [.key "p"]
  | k => [.key "p",.key k]

def base : Program Nat Site Unit Unit (numeric Nat) where
  graph := graph
  fuel := 5
  key := fun q => match q.getLast? with | some (.key k) => k | _ => ""
  addr := addr
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ => own
  formula := fun _ => none
  handler := fun _ => none
  expr := fun _ _ => ⟨[],fun _ => none⟩
  body := fun _ _ _ _ => []
  permits := fun _ _ _ => false
  protect := fun _ _ _ => true

def program (joint : Bool) :=
  if joint then { base with fallback := fun x => EntryDefaults.fallback x (base.rule x) own }
  else base

def input : Raw Nat := some (.object (Object.empty.write "on" (some (.number 0))))
def x0 := graph.table input base.fuel
def init (b : Bool) :=
  let a := program b
  enterFrom a.model namesAt depthOf x0 input (Supply.prepare x0 own a input)

def cmd (give : Bool) : ObjectRoute.Command Nat :=
  let o := Object.empty.write "on" (some (.number 1))
  (true,if give then o.write "p" (some (.object (Object.empty.write "k" (some (.number 8))))) else o)

def changed (b give : Bool) := NestedEdit.submit (cmd give) (program b) (init b)

def report (b : Bool) (t : Form.Full Nat (Layout Site) Unit Unit (numeric Nat)) :=
  let a := program b
  let view := (a.attached t.2).view t.1.1.shape t.1.1.root
  (["on","k","h"].map (fun k => (numeric Nat).take (read? view (addr k)).join),a.stable t [])

theorem supplied (b : Bool) : Supply.beginWith own (program b) input input = some (init b) := by
  cases b <;> rfl

def initialValues : List (Option Nat) × Bool := ([some 0,none,none],true)
def literal : List (Option Nat) × Bool := ([some 1,some 1,some 9],true)
def assembled : List (Option Nat) × Bool := ([some 1,some 2,some 9],true)
def literalWithInput : List (Option Nat) × Bool := ([some 1,some 8,none],true)
def assembledWithInput : List (Option Nat) × Bool := ([some 1,some 8,some 9],true)

theorem initial_row (b : Bool) : report b (init b) = initialValues := by
  cases b <;> decide +kernel

theorem table :
    report false (changed false false) = literal ∧
    report true (changed true false) = assembled ∧
    report false (changed false true) = literalWithInput ∧
    report true (changed true true) = assembledWithInput := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

theorem first (b give : Bool) :
    (program b).checked (init b) = some (init b) ∧
    (program b).checked (changed b give) = some (changed b give) := by
  have start : Checked.ready (program b) (init b) [] := by
    refine ⟨fun _ _ => ⟨rfl,rfl⟩,Wave.StepWave.Form.startAligned ((program b).attached (init b).2) _ _ _,?_,by cases b <;> decide +kernel⟩
    exact Wave.StepWave.Activity.Extras.Nested.prune_twice _ _
  have ready := NestedEdit.ready (cmd give) (program b) (init b) [] start.1
    (by cases b <;> cases give <;> decide +kernel)
  refine ⟨(Checked.fixed _ _ _ start).mp ?_,(Checked.fixed _ _ _ ready).mp ?_⟩
  all_goals cases b <;> cases give <;> decide +kernel

#print axioms supplied
#print axioms initial_row
#print axioms table
#print axioms first
#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let num := fun (n : Option Nat) => (n.map toString).getD "-"
  let cells := fun ((ns,done) : List (Option Nat) × Bool) => ns.map num ++ [toString (done : Bool)]
  let head := ["input","wave","A on","A p.k","A p.h","A fixed","B on","B p.k","B p.h","B fixed"]
  let mut lines := [line head,line (head.map fun _ => "---")]
  for (label,left,right) in [
    ("initial",initialValues,initialValues),
    ("on=1",literal,assembled),
    ("on=1,p.k=8",literalWithInput,assembledWithInput)] do
    lines := lines ++ [line ([label,"0"] ++ cells left ++ cells right)]
  return String.intercalate "\n" lines

end Checks.Scenes.ObjectDefaults
