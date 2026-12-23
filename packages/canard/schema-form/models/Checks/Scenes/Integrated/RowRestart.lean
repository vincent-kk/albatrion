import Wave.StepWave.Form.Input.Replacement
import Wave.StepWave.Form.Settlement.Checked
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.RowRestart

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form
open Wave.StepWave.Form.Schema (namesAt depthOf atSite)
open Wave.StepWave.Integrated (numeric)

inductive Site where
  | root | row | plain | qty
  deriving DecidableEq

def qty (i : Nat) : Tree.Addr := [.index i,.key "qty"]

def own : Tree.Addr → Tree.Raw Nat
  | [.index _,.key "qty"] => some (.number 5)
  | _ => none

def a : Program Nat Site Unit Unit (numeric Nat) where
  graph := {
    roots := [.root]
    properties := fun d => if d = .row then [("qty",.qty)] else []
    items := fun d _ => if d = .root then [.row] else []
    expand := fun _ _ d => [d]
    allows := fun d k => match d with
      | .root => decide (k = .array)
      | .row | .plain => decide (k = .object)
      | .qty => decide (k = .number) }
  fuel := 5
  key := Address.key
  addr := Address.addr
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ => own
  formula := fun _ => none
  handler := fun _ => none
  expr := fun _ _ => ⟨[],fun _ => none⟩
  body := fun _ _ _ _ => []
  permits := fun _ _ _ => false
  protect := fun _ _ _ => true

abbrev State := Form.Full Nat (Layout Site) Unit Unit (numeric Nat)
def empty : Tree.Raw Nat := some (.object Object.empty)
def input : Tree.Raw Nat := some (.array (.ofItems [empty,empty]))
def x := a.graph.table input a.fuel
def init := enterFrom a.model namesAt depthOf x input (Supply.prepare x own a input)
def direct (_ : Layout Site) (r : Tree.Raw Nat) := (r,(Activity.Extras.Nested.Data.empty : Activity.Extras.Nested.Data Nat))
def clearQty := Form.change a.model namesAt depthOf init (qty 1) (.overwrite .undefined) direct some
def back (k : String) := match a.addr k with
  | .index i :: p => some (a.key (.index (i+1) :: p))
  | _ => some k
def moved := Form.change a.model namesAt depthOf clearQty [] (.method (.remove 0)) direct back
def newRow := Replacement.replace a own clearQty (.ofItems [empty])

abbrev Row := Nat × Option Nat × Option Nat × Bool
def row (t : State) : Row :=
  let r := (a.attached t.2).view t.1.1.shape t.1.1.root
  let get := fun i => (numeric Nat).take (read? r (qty i)).join
  ((positions r).length,get 0,get 1,a.stable t [])

theorem initial : Supply.beginWith own a input input = some init := by rfl

theorem table :
    row init = (2,some 5,some 5,true) ∧ row clearQty = (2,some 5,none,true) ∧
    row moved = (1,none,none,true) ∧ row newRow = (1,some 5,none,true) := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

theorem settled :
    ∀ t ∈ [init,clearQty,moved,newRow], a.checked t = some t := by
  have zero : Checked.ready a init [] := by
    refine ⟨fun _ _ => ⟨rfl,rfl⟩,Wave.StepWave.Form.startAligned (a.attached init.2) _ _ _,?_,rfl⟩
    exact Wave.StepWave.Activity.Extras.Nested.prune_twice _ _
  have next (t : State) (ok : ∀ k, t.1.1.lastF k = none ∧ t.1.1.lastH k = none) (p : Tree.Addr) (e : Edit Nat)
      (s : Layout Site → Tree.Raw Nat → Tree.Raw Nat × Activity.Extras.Nested.Data Nat)
      (fromKey : String → Option String)
      (yes : (Form.change a.model namesAt depthOf t p e s fromKey).1.1.shape.isSome = true) :
      Checked.ready a (Form.change a.model namesAt depthOf t p e s fromKey) [] := by
    have ready := (Form.atomic a.model namesAt depthOf t p e s fromKey).2.2
    refine ⟨?_,ready.1,ready.2,yes⟩
    intro k _
    change (fromKey k).bind t.1.1.lastF = none ∧ (fromKey k).bind t.1.1.lastH = none
    cases fromKey k with
    | none => exact ⟨rfl,rfl⟩
    | some l => exact ok l
  have h := next init (fun k => zero.1 k (by simp)) (qty 1) (.overwrite .undefined) direct some (by decide +kernel)
  have m := next clearQty (fun k => h.1 k (by simp)) [] (.method (.remove 0)) direct back (by decide +kernel)
  have n := next (Replacement.preview a clearQty (.ofItems [empty]))
    (fun k => h.1 k (by simp)) [] (.overwrite (.array (.ofItems [empty])))
    (fun y => Supply.prepare y own a) (Replacement.keep a) (by decide +kernel)
  intro t mem
  simp only [List.mem_cons,List.not_mem_nil,or_false] at mem
  rcases mem with rfl | rfl | rfl | rfl
  · exact (Checked.fixed _ _ _ zero).mp (by decide +kernel)
  · exact (Checked.fixed _ _ _ h).mp (by decide +kernel)
  · exact (Checked.fixed _ _ _ m).mp (by decide +kernel)
  · exact (Checked.fixed _ _ _ n).mp (by decide +kernel)

-- An extra key, visible only through its parent, controls the qty field.
def expand (r : Tree.Raw Nat) (p : Tree.Addr) (d : Site) : List Site :=
  let tag : Option Nat := (numeric Nat).take (read? r (p ++ [.key "note"])).join
  if d = Site.row then (if tag == some 9 then [d] else [Site.plain]) else [d]

def gated : Program Nat Site Unit Unit (numeric Nat) :=
  {a with
   graph := {a.graph with expand := expand}
   key := fun p => match p with
     | [] => ""
     | [.index _] => "0"
     | _ => "qty"
   addr := fun k => if k == "" then [] else if k == "0" then [.index 0] else qty 0}

def tagged : Tree.Raw Nat := some (.array (.ofItems [
  some (.object (Object.empty.write "note" (some (.number 9))))]))
def oldLayout := gated.graph.table tagged gated.fuel
def old := enterFrom gated.model namesAt depthOf oldLayout tagged (Supply.prepare oldLayout own gated tagged)
def stale := Form.change gated.model namesAt depthOf old [] (.overwrite (.array (.ofItems [empty])))
  (fun y => Supply.prepare y own gated) (Replacement.keep gated)
def cleanRow := Replacement.replace gated own old (.ofItems [empty])

theorem preview :
    gated.stable old [] = true ∧
    (atSite stale.1.1.shape (qty 0)).isSome = true ∧ gated.stable stale [] = false ∧
    (atSite cleanRow.1.1.shape (qty 0)).isSome = false ∧ gated.stable cleanRow [] = true := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

abbrev Probe := Bool × Option Nat × Option Nat × Bool
def probe (t : State) (past : List String) : Probe :=
  ((atSite t.1.1.shape (qty 0)).isSome,
   (numeric Nat).take (read? (gated.attached t.2 |>.view t.1.1.shape t.1.1.root) (qty 0)).join,
   (numeric Nat).take (read? t.1.1.root (qty 0)).join,gated.stable t past)
def before : Probe := (true,some 5,some 5,true)
def mistaken : Probe := (true,some 5,some 5,false)
def after : Probe := (false,none,some 5,true)
def absent : Probe := (false,none,none,true)

theorem comparison :
    probe old [] = before ∧ probe stale [] = mistaken ∧
    probe (gated.wave stale) (gated.frame stale.1.1.shape).keys = after ∧
    probe cleanRow [] = absent := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

theorem readyReplacement (t : State) (emptyPast : ∀ k,
    t.1.1.lastF k = none ∧ t.1.1.lastH k = none)
    (e : Edit Nat) (supply : Layout Site → Tree.Raw Nat →
      Tree.Raw Nat × Activity.Extras.Nested.Data Nat) (origin : String → Option String)
    (yes : (Form.change gated.model namesAt depthOf t [] e supply origin).1.1.shape.isSome = true) :
    Checked.ready gated (Form.change gated.model namesAt depthOf t [] e supply origin) [] := by
  have h := (Form.atomic gated.model namesAt depthOf t [] e supply origin).2.2
  refine ⟨?_,h.1,h.2,yes⟩
  intro k _
  change (origin k).bind t.1.1.lastF = none ∧ (origin k).bind t.1.1.lastH = none
  cases origin k with
  | none => exact ⟨rfl,rfl⟩
  | some j => exact emptyPast j

theorem fixedPoints :
    gated.checked old = some old ∧ gated.checked cleanRow = some cleanRow ∧
    gated.checked stale = some (gated.wave stale) ∧ gated.wave stale ≠ stale ∧
    gated.checked (gated.wave stale) = some (gated.wave stale) := by
  have start : Checked.ready gated old [] := by
    refine ⟨fun _ _ => ⟨rfl,rfl⟩,Wave.StepWave.Form.startAligned (gated.attached old.2) _ _ _,?_,rfl⟩
    exact Wave.StepWave.Activity.Extras.Nested.prune_twice _ _
  have ok (xs : Activity.Extras.Nested.Data Nat) :=
    readyReplacement (old.1,xs) (fun _ => ⟨rfl,rfl⟩) (.overwrite (.array (.ofItems [empty])))
      (fun y => Supply.prepare y own gated) (Replacement.keep gated)
  have step : gated.checked stale = some (gated.wave stale) := by
    change (if (gated.wave stale).1.1.shape.isSome then some (gated.wave stale) else none) = _
    exact ite_eq_left (by decide +kernel)
  have clean : Checked.ready gated cleanRow [] :=
    ok (Replacement.preview gated old (.ofItems [empty])).2 (by decide +kernel)
  have bad : Checked.ready gated stale [] := ok old.2 (by decide +kernel)
  refine ⟨(Checked.fixed _ _ _ start).mp preview.1,
    (Checked.fixed _ _ _ clean).mp preview.2.2.2.2,step,?_,
    (Checked.fixed _ _ _ (Checked.next _ _ _ step).2).mp ?_⟩
  · intro eq
    have yes := (Checked.fixed _ _ _ bad).mpr (step.trans (congrArg some eq))
    exact Bool.noConfusion (yes.symm.trans preview.2.2.1)
  · exact congrArg (fun p : Probe => p.2.2.2) comparison.2.2.1

#print axioms fixedPoints
#print axioms comparison
#print axioms preview
#print axioms initial
#print axioms table
#print axioms settled
#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let cells := fun ((len,q,r,fixed) : Row) =>
    [toString len,(q.map toString).getD "-",(r.map toString).getD "-",toString fixed]
  let head := ["input","wave"] ++ ["A","B"].flatMap fun k =>
    [k ++ " length",k ++ " qty[0]",k ++ " qty[1]",k ++ " fixed"]
  let mut lines := [line head,line (head.map fun _ => "---")]
  for (label,u,v) in [("initial",init,init),("delete qty[1]",clearQty,clearQty),
      ("remove / replace",moved,newRow)] do
    lines := lines ++ [line ([label,"0"] ++ cells (row u) ++ cells (row v))]
  return String.intercalate "\n" lines
#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let cells := fun ((live,q,v,done) : Probe) =>
    [toString live,(q.map toString).getD "-",(v.map toString).getD "-",toString done]
  let head := ["input","wave"] ++ ["A","B"].flatMap fun k =>
    [k ++ " live",k ++ " qty",k ++ " raw",k ++ " fixed"]
  return String.intercalate "\n" [line head,line (head.map fun _ => "---"),
    line (["initial","0"] ++ cells before ++ cells before),
    line (["replace","0"] ++ cells mistaken ++ cells absent),
    line (["replace","1"] ++ cells after ++ ["-","-","-","-"])]
end Checks.Scenes.RowRestart
