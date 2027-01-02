import Checks.Blueprint.InjectOrder
import Wave.Algebra.Array.Methods.Basic

namespace Checks.Blueprint.InjectRoute

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Checks.Blueprint.InjectOrder (Example Frame cmd)

def before : Value Nat := .object (Object.empty.write "0" (some (.number 0)))
def incoming : Value Nat := .array (Wave.Algebra.Array.ofItems [some (.number 7)])
def input : Tree.Raw Nat :=
  some (.object ((Object.empty.write "source" (some (.number 0))).write "p" (some before)))

def addr : String → Tree.Addr
  | "name" => [.key "p",.key "0"]
  | "slot" => [.key "p",.index 0]
  | k => InjectOrder.addr k

-- Both programs receive the same two values. Only the translation of
-- the last token of /p/0 differs. No handler sees an intermediate root.
def zero (v : Value Nat) : String := match v with
  | .array _ => "slot"
  | _ => "name"

def program (route : Value Nat) : Example :=
  { InjectOrder.program none with
    graph := {
      roots := [.root]
      properties := fun d => match d with
        | .root => [("source",.source),("p",.parent)]
        | .parent => [("0",.child)]
        | _ => []
      items := fun d _ => if d = .parent then [.child] else []
      expand := fun _ _ d => [d]
      allows := fun d k => match d with
        | .root => decide (k = .object)
        | .parent => decide (k = .object ∨ k = .array)
        | _ => decide (k = .number) }
    key := fun p => match p with
      | [.key "p",.key "0"] => "name"
      | [.key "p",.index 0] => "slot"
      | [.key k] => k
      | _ => ""
    addr := addr
    body := fun _ _ v _ => if v == some 1 then
      [("p",some incoming),(zero route,some (.number 2))] else []
    permits := fun _ _ k => k == "p" || k == "name" || k == "slot" }

-- The actual handler returns the same external names in both directions.
-- This graph has no conditional fragments, so the frozen declarations
-- coincide with its original edges.
def dynamic : Example :=
  let base := program before
  {base with
    body := fun _ _ v _ => if v == some 1 then
      [("/p",some incoming),("/p/0",some (.number 2))] else []
    destination := fun _ _ j => match j with
      | "/p" => .path base.graph ["p"]
      | "/p/0" => .path base.graph ["p","0"]
      | _ => .field j }

-- The ambiguity persists for every starting root once the parent is replaced.
theorem typed (root : Tree.Raw Nat) :
    let put := fun k => Tree.applyAll root [(addr "p",some incoming),(addr k,some (.number 2))]
    put "name" ≠ put "slot" := by
  intro put
  have atParent (step : Step) :
      (read? (Tree.applyAll root
        [(addr "p",some incoming),(addr "p" ++ [step],some (.number 2))]) (addr "p")).join =
        write (some incoming) [step] (some (.number 2)) := by
    change (read? (write (write root _ _) _ _) _).join = _
    rw [Ordered.parent_first,read?_write _ _ _ _ (show read? root (addr "p") =
      some ((Value.fields root).read "p") from rfl)]
    rfl
  intro eq
  have same := congrArg (fun r => (read? r (addr "p")).join) eq
  have bad := (atParent (.key "0")).symm.trans (same.trans (atParent (.index 0)))
  have kinds := congrArg (Option.map Value.kind) bad
  exact (by decide : some Value.Kind.object ≠ some Value.Kind.array) kinds

def inspect (a : Example) (t : Frame) : String :=
  let num := fun k => ((Engine.numeric Nat).take (Engine.field a t (addr k))).map toString
  match Engine.field a t (addr "p") with
  | some (.object _) => "{0:" ++ (num "name").getD "u" ++ "}"
  | some (.array xs) => if xs.length == 1 then "[" ++ (num "slot").getD "u" ++ "]" else "other"
  | _ => "absent"

def result (a : Example) : Option String := do
  let t ← (Engine.boot a 2 id input).join
  let u ← (Engine.edit a 2 t (cmd 1)).join
  return inspect a u

theorem settled : result (program before) = some "{0:2}" ∧ result dynamic = some "[2]" ∧
    result (program incoming) = result dynamic := by
  decide +kernel

-- Confirm the first interpretation from the actual pre-wave form and
-- the second from the immediately preceding write at the same address.
theorem origins :
    (Engine.boot (program before) 2 id input).join.map (fun t =>
      let a := program before
      let u := NestedEdit.submit (cmd 1) a t
      let p := Engine.field a u (addr "p")
      let next := write (Engine.root a u) (addr "p") (some incoming)
      (p.map zero, (read? next (addr "p")).join.map zero)) =
      some (some "name",some "slot") := by decide +kernel

abbrev Row := Option Nat × String × List String × Bool

def row (a : Example) (t : Frame) (past : List String) : Row :=
  let ws := Tree.injections (a.attached t.2) t.1.1
  (InjectOrder.read a t "source", inspect a t, ws.map (fun w => a.key w.1), a.stable t past)

def trace (a : Example) : Option (List Row) := do
  let start ← Transition.initial a id input
  let t ← (Engine.boot a 2 id input).join
  let u := NestedEdit.submit (cmd 1) a t
  let keys := fun (v : Frame) => (a.frame v.1.1.shape).keys
  return [row a start [],row a t (keys start),row a u (keys t),row a (a.wave u) (keys u)]

def expected (key final : String) : List Row :=
  [(some 0,"{0:0}",[],false),(some 0,"{0:0}",[],true),
   (some 1,"{0:0}",["p",key],false),(some 1,final,[],true)]

theorem traces :
    trace (program before) = some (expected "name" "{0:2}") ∧
    trace dynamic = some (expected "slot" "[2]") ∧
    trace (program incoming) = trace dynamic := by
  refine ⟨?_,?_,?_⟩ <;> decide +kernel

-- Moving the parent write to an earlier source or a preceding typed
-- formula changes neither the route nor the shared observation.
theorem acrossSources :
    let m := dynamic.model
    let layout := dynamic.graph.table input dynamic.fuel
    let after := write input (addr "p") (some incoming)
    let child := ("other","/p/0",some (Value.number 2))
    Tree.routed m layout input [("source","/p",some incoming),child] =
      [(addr "p",some incoming),(addr "slot",some (.number 2))] ∧
    Tree.routed m layout after [child] = [(addr "slot",some (.number 2))] ∧
    Tree.routed m layout after [("source","/p",some before),child] =
      [(addr "p",some before),(addr "name",some (.number 2))] := by
  exact ⟨rfl,rfl,rfl⟩

theorem denied :
    let m := {dynamic.model with permits := fun _ _ k => k != "slot"}
    let layout := dynamic.graph.table input dynamic.fuel
    Tree.routed m layout input
      [("source","/p",some incoming),("source","/p/0",some (.number 2))] =
      [(addr "p",some incoming)] := by rfl

#print axioms acrossSources
#print axioms denied

def display (r : Row) : String :=
  let (s,p,ws,fixed) := r
  let writes := if ws.isEmpty then "-" else String.intercalate "," ws
  s!"{(s.map toString).getD "u"} | {p} | {writes} | {fixed}"

#eval IO.println <| Id.run do
  let rows := (expected "name" "{0:2}").zip (expected "slot" "[2]")
  let labels := ["boot | 0","boot | 1","merge | 0","merge | 1"]
  return String.intercalate "\n" ((labels.zip rows).map fun (label,left,right) =>
    s!"| {label} | {display left} | {display right} |")

#print axioms origins
#print axioms traces
#print axioms typed
#print axioms settled

end Checks.Blueprint.InjectRoute
