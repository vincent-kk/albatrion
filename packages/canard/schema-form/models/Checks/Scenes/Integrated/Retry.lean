import Wave.StepWave.Engine
import Checks.Scenes.Integrated.GraphForm

open Wave.StepWave

namespace Checks.Scenes.Retry

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form
open Checks.Scenes.GraphForm

abbrev FormState := Engine.Saved Nat Site Unit Unit (Engine.numeric Nat)

def source (n : Nat) : Engine.Raw Nat :=
  some (.object (Object.empty.write "source" (some (.number n))))

def fresh (fuel : Nat) := Engine.start (program fuel) 2 id none (source 0)

def restart (fuel budget : Nat) :=
  Engine.start (program fuel) budget id (fresh fuel) (some (.object input))

def cmd : Engine.Command Nat := (true,Object.empty.write "source" (some (.number 2)))

def edited (fuel budget : Nat) :=
  (restart fuel budget).bind fun t => Engine.change (program fuel) 2 t cmd

def reset (fuel budget : Nat) :=
  (edited fuel budget).bind fun t => Engine.reset (program fuel) 2 id t

def status {S : Type} : Option (Option S) → String
  | none => "wave limit"
  | some none => "structure limit"
  | some (some _) => "settled"

abbrev Row := String × List (Option Nat)
def display (fuel : Nat) (r : String) (form : Option FormState) : Row :=
  match form with
  | none => (r,[])
  | some t =>
    let get := fun k => (Engine.numeric Nat).take (Engine.field (program fuel) t.current (addr k))
    (r, (Engine.numeric Nat).take (read? t.initial (addr "source")).join ::
      ["source","on","y","twice"].map get)

def rows (fuel budget : Nat) : List Row :=
  let a := program fuel
  let next := some (Value.object input)
  let result := status (Engine.boot a budget id next)
  [display fuel (status (Engine.boot a 2 id (source 0))) (fresh fuel),
   display fuel result (restart fuel budget),
   display fuel (((restart fuel budget).map fun t =>
     status (Engine.edit a 2 t.current cmd)).getD "absent") (edited fuel budget),
   display fuel (((edited fuel budget).map fun t =>
     status (Engine.boot a 2 id t.initial)).getD "absent") (reset fuel budget)]

def old (status : String) : Row := (status,[some 0,some 0,some 0,none,none])
def opened : Row := ("settled",[some 1,some 1,some 1,some 3,some 6])

def changed (base : Nat) (twice : Option Nat) : Row := ("settled",[some base,some 2,some 2,none,twice])
def aborted (msg : String) := [old "settled",old msg,changed 0 none,old "settled"]
def complete := [old "settled",opened,changed 1 (some 6),opened]

theorem structureLimit : rows 4 1 = aborted "structure limit" := by decide +kernel
theorem waveLimit : rows 5 1 = aborted "wave limit" := by decide +kernel
theorem successful : rows 5 2 = complete := by decide +kernel

theorem noFirstForm :
    Engine.start (program 4) 1 id none (some (.object input)) = none ∧
    Engine.start (program 5) 1 id none (some (.object input)) = none := by
  rw [Recovery.unavailable,Recovery.unavailable]
  constructor <;> apply Option.isNone_iff_eq_none.mp <;> decide +kernel

#print axioms structureLimit
#print axioms waveLimit
#print axioms successful
#print axioms noFirstForm
-- Render the lists certified above, without evaluating the history again.
#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let cells := fun ((msg,ns) : Row) =>
    [msg,String.intercalate "," (ns.map fun n => (n.map toString).getD "-")]
  let head := ["input"] ++ ["A","B","C"].flatMap fun k =>
    [k ++ " outcome",k ++ " base,source,on,y,twice"]
  let mut lines := [line head,line (head.map fun _ => "---")]
  let labels := ["initial","reset(new)","merge","reset()"]
  for (label,u,v,w) in labels.zip ((aborted "structure limit").zip ((aborted "wave limit").zip complete)) do
    lines := lines ++ [line ([label] ++ cells u ++ cells v ++ cells w)]
  return String.intercalate "\n" lines
end Checks.Scenes.Retry
