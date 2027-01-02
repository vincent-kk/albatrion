import Wave.StepWave.Form.Structure.Fragments
import Wave.StepWave.Form.Laws.Removal
import Wave.StepWave.Form.Input.Supply
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.ParentReturn

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (numeric)

inductive Site where
  | root | on | p | branch | x
  deriving DecidableEq

def props : Site → List (String × Site)
  | .root => [("on",.on),("p",.p)]
  | .branch => [("x",.x)]
  | _ => []

def parts : Site → Fragments.Part Unit Site
  | .p => .allOf [.site .p,.cond () (.site .branch) (.allOf [])]
  | d => .site d

def addr : String → Tree.Addr
  | "" => []
  | "x" => [.key "p",.key "x"]
  | k => [.key k]

def a : Program Nat Site Unit Unit (numeric Nat) where
  graph := {(Fragments.graph [.root] props (fun _ _ => []) parts
      (fun r _ _ => (numeric Nat).take (read? r (addr "on")).join == some 1) (fun _ _ _ => true)) with
    allows := fun d k => match d with
      | .root => decide (k = .object)
      | .p | .branch => decide (k = .object ∨ k = .string)
      | _ => decide (k = .number) }
  fuel := 4
  key := fun q => match q.getLast? with | some (.key k) => k | _ => ""
  addr := addr
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ q => match q with
    | [.key "p",.key "x"] => some (.number 5)
    | _ => none
  formula := fun _ => none
  handler := fun _ => none
  expr := fun _ _ => ⟨[],fun _ => none⟩
  body := fun _ _ _ _ => []
  permits := fun _ _ _ => false
  protect := fun _ _ _ => true

abbrev State := Form.Full Nat (Layout Site) Unit Unit (numeric Nat)
def input : Tree.Raw Nat :=
  let inner := (Object.empty.write "x" (some (.number 7))).write "note" (some (.number 9))
  some (.object ((Object.empty.write "on" (some (.number 1))).write "p" (some (.object inner))))

def x0 := a.graph.table input a.fuel
def init := enterFrom a.model namesAt depthOf x0 input (Supply.prepare x0 (a.fallback x0) a input)
def on (n : Nat) : Object String (Input Nat) := Object.empty.write "on" (some (.number n))
def hide := NestedEdit.submit (true,on 0) a init
def replace (v : Input Nat) := NestedEdit.submit (true,Object.empty.write "p" (some v)) a hide
def again (t : State) := NestedEdit.submit (true,(on 1).write "p" (some (.object Object.empty))) a t

abbrev Row := String × List (Option Nat) × Bool
def row (t : State) : Row :=
  let m := a.attached t.2
  let r := m.view t.1.1.shape t.1.1.root
  let get := fun raw path => (numeric Nat).take (read? raw path).join
  let kind := match (read? r (addr "p")).join with
    | some (.object _) => "object"
    | some (.string s) => s
    | none => "-"
    | _ => "other"
  (kind,[get r (addr "on"),get r (addr "x"),get t.1.1.root (addr "x"),
    (numeric Nat).take ((t.2 (addr "p")).read "note")],a.stable t [])

def start : Row := ("object",[some 1,some 7,some 7,some 9],true)
def hidden : Row := ("object",[some 0,none,some 7,some 9],true)
def gone (name : String) : Row := (name,[some 0,none,none,none],true)
def fresh : Row := ("object",[some 1,some 5,some 5,none],true)

theorem initial : Supply.beginWith (a.fallback x0) a input input = some init := by rfl

theorem table :
    row init = start ∧ row hide = hidden ∧ row (again hide) = start ∧
    row (replace .undefined) = gone "-" ∧ row (replace (.string "s")) = gone "s" ∧
    row (again (replace .undefined)) = fresh ∧ row (again (replace (.string "s"))) = fresh := by
  refine ⟨?_,?_,?_,?_,?_,?_,?_⟩ <;> decide +kernel

theorem settled :
    ∀ t ∈ [init,hide,again hide,replace .undefined,replace (.string "s"),
      again (replace .undefined),again (replace (.string "s"))], a.checked t = some t := by
  have zero : Checked.ready a init [] := by
    refine ⟨fun _ _ => ⟨rfl,rfl⟩,Wave.StepWave.Form.startAligned (a.attached init.2) _ _ _,?_,rfl⟩
    exact Wave.StepWave.Activity.Extras.Nested.prune_twice _ _
  have next (c : ObjectRoute.Command Nat) (t : State) (ok : Checked.ready a t [])
      (yes : (NestedEdit.submit c a t).1.1.shape.isSome = true) :=
    NestedEdit.ready c a t [] ok.1 yes
  have h := next (true,on 0) init zero (by decide +kernel)
  have del := next (true,Object.empty.write "p" (some .undefined)) hide h (by decide +kernel)
  have str := next (true,Object.empty.write "p" (some (.string "s"))) hide h (by decide +kernel)
  let back := (true,(on 1).write "p" (some (.object Object.empty)))
  intro t mem
  simp only [List.mem_cons,List.not_mem_nil,or_false] at mem
  rcases mem with rfl | rfl | rfl | rfl | rfl | rfl | rfl
  · exact (Checked.fixed _ _ _ zero).mp (by decide +kernel)
  · exact (Checked.fixed _ _ _ h).mp (by decide +kernel)
  · exact (Checked.fixed _ _ _ (next back hide h (by decide +kernel))).mp (by decide +kernel)
  · exact (Checked.fixed _ _ _ del).mp (by decide +kernel)
  · exact (Checked.fixed _ _ _ str).mp (by decide +kernel)
  · exact (Checked.fixed _ _ _ (next back _ del (by decide +kernel))).mp (by decide +kernel)
  · exact (Checked.fixed _ _ _ (next back _ str (by decide +kernel))).mp (by decide +kernel)

#print axioms initial
#print axioms table
#print axioms settled
#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let cells := fun ((parent,ns,done) : Row) =>
    [parent,String.intercalate "," (ns.map fun n => (n.map toString).getD "-"),toString done]
  let head := ["input","wave"] ++ ["A","B","C"].flatMap fun k =>
    [k ++ " p",k ++ " on,x,raw x,extra note",k ++ " fixed"]
  let mut lines := [line head,line (head.map fun _ => "---")]
  for (label,u,v,w) in [("initial",start,start,start),("hide",hidden,hidden,hidden),
      ("parent",hidden,gone "-",gone "s"),("return",start,fresh,fresh)] do
    lines := lines ++ [line ([label,"0"] ++ cells u ++ cells v ++ cells w)]
  return String.intercalate "\n" lines
end Checks.Scenes.ParentReturn
