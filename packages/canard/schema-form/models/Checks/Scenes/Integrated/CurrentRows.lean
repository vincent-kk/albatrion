import Wave.StepWave.Form.Input.Movement
import Wave.StepWave.Form.Laws.AfterMove
import Wave.StepWave.Form.Laws.Traversal
import Wave.StepWave.Form.Input.Supply
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.CurrentRows

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form Wave.StepWave.Tree
open Wave.StepWave.Tree.Protection
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (numeric)

inductive Site where
  | root | rows | row | qty | total | summary | saved
  deriving DecidableEq

def graph : Form.Schema Nat Site where
  roots := [.root]
  properties
    | .root => [("rows",.rows),("summary",.summary),("saved",.saved)]
    | .row => [("qty",.qty),("total",.total)]
    | _ => []
  items d _ := if d = .rows then [.row] else []
  expand _ _ d := [d]
  allows := fun d k => match d with
    | .root | .row => decide (k = .object)
    | .rows => decide (k = .array)
    | _ => decide (k = .number)

def row (i : Nat) (s : Addr := []) : Addr := .key "rows" :: .index i :: s

def key : Addr → String
  | [] => ""
  | [.key k] => k
  | [.key "rows",.index i] => toString i
  | [.key "rows",.index i,.key k] => toString i ++ k
  | _ => "outside"

def addr : String → Addr
  | "" => []
  | "0" => row 0
  | "1" => row 1
  | "2" => row 2
  | "0qty" => row 0 [.key "qty"]
  | "1qty" => row 1 [.key "qty"]
  | "2qty" => row 2 [.key "qty"]
  | "0total" => row 0 [.key "total"]
  | "1total" => row 1 [.key "total"]
  | "2total" => row 2 [.key "total"]
  | k => [.key k]

def a : Program Nat Site Bool Unit (numeric Nat) where
  graph := graph
  fuel := 13
  key := key
  addr := addr
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ _ => none
  formula := fun d => match d with
    | .total => some true
    | .summary => some false
    | _ => none
  handler := fun d => if d = .qty then some () else none
  expr := fun k localRow => if localRow then
      ⟨((Reference.relative 1 [.key "qty"] (addr k)).map key).toList,
        fun xs => xs.head?.join.map (fun q => q * 2)⟩
    else ⟨[key (row 1 [.key "qty"])],fun xs => xs.head?.join⟩
  body := fun _ _ v _ => [("saved",v.map Value.number)]
  permits := fun _ _ j => j == "saved"
  protect := fun _ _ _ => true

abbrev FrameState := Full Nat (Layout Site) Bool Unit (numeric Nat)
def input : Raw Nat :=
  let rs := [1,3,5].map fun n => some (Value.object (Object.empty.write "qty" (some (.number n))))
  some (.object (Object.empty.write "rows" (some (.array (Wave.Algebra.Array.ofItems rs)))))

def layout := graph.table input a.fuel
def supplied := Supply.prepare layout (fun _ => none) a input
def init := enterFrom a.model namesAt depthOf layout input supplied

theorem initialized : Supply.beginWith (fun _ => none) a input input = some init := by
  have live : layout.isSome = true := by decide +kernel
  change (if layout.isSome then some init else none) = _
  rw [live]; rfl
#print axioms initialized
def ready := a.wave init

def nextKeys := (a.frame (resolve (a.attached ready.2) ready.1.1.shape
  (Form.apply ready.1.1.root [.key "rows"] (.method (.remove 0))))).keys

def back (k : String) : Option String :=
  if k ∉ nextKeys then none else match addr k with
  | .key "rows" :: .index i :: rest =>
    if i < 2 then (Form.prior (N := Nat) 3 (.remove 0) i).map (fun j => key (row j rest))
    else none
  | _ => some k

def changed := Form.change a.model namesAt depthOf ready [.key "rows"] (.method (.remove 0))
  (fun _ r => (r,Activity.Extras.Nested.Data.empty)) back
def done := a.wave changed
def keys (u : FrameState) := (a.frame u.1.1.shape).keys
def read (u : FrameState) (k : String) :=
  (numeric Nat).take (read? ((a.attached u.2).view u.1.1.shape u.1.1.root) (addr k)).join

abbrev Report := List (Option Nat) × List (String × Option Nat) × List (String × Option Nat) × Bool

def output (u : FrameState) (past : List String) : Report :=
  let m := a.attached u.2
  let writes := fun ws => (ws : List (Change Nat)).map fun w => (key w.1,(numeric Nat).take w.2)
  (["0total","1total","2total","summary","saved"].map (read u),
    writes (formulas m u.1.1),writes (injections m u.1.1),a.stable u past)

def row0 : Report := ([none,none,none,none,none],
      [("0total",some 2),("1total",some 6),("2total",some 10),("summary",some 3)],
      [("saved",some 1),("saved",some 3),("saved",some 5)],false)
def row1 : Report := ([some 2,some 6,some 10,some 3,some 5],[],[],true)
def row2 : Report := ([some 6,some 10,none,some 3,some 5],[("summary",some 5)],[],false)
def row3 : Report := ([some 6,some 10,none,some 5,some 5],[],[],true)

theorem start :
    init.1.1.shape.isSome = true ∧ ready.1.1.shape.isSome = true ∧
    output init [] = row0 ∧ output ready (keys init) = row1 := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

theorem removal :
    changed.1.1.shape.isSome = true ∧ done.1.1.shape.isSome = true ∧
    output changed nextKeys = row2 ∧ output done (keys changed) = row3 := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

theorem one (a : Program Nat Site Bool Unit (numeric Nat)) (u : FrameState) (past : List String)
    (covered : ∀ k, k ∉ past → u.1.1.lastF k = none ∧ u.1.1.lastH k = none)
    (ok : aligned a.model u.1.1)
    (apart : Activity.Extras.Nested.prune (namesAt u.1.1.shape) u.2 = u.2)
    (valid : u.1.1.shape.isSome = true)
    (live : (a.wave u).1.1.shape.isSome = true)
    (off : a.stable u past = false)
    (on : a.stable (a.wave u) (a.frame u.1.1.shape).keys = true) :
    a.checked u = some (a.wave u) ∧ a.wave u ≠ u ∧ a.checked (a.wave u) = some (a.wave u) := by
  have step : a.checked u = some (a.wave u) := by
    change (if (a.wave u).1.1.shape.isSome then some (a.wave u) else none) = _
    rw [live];rfl
  refine ⟨step,?_,(a.verified (a.wave u) _ (a.previous u)
    (a.aligned_after u) (a.apart u) live).mp on⟩
  intro eq
  exact Bool.noConfusion (((a.verified u past covered ok apart valid).mpr
    (step.trans (congrArg some eq))).symm.trans off)

theorem prepared (a : Program Nat Site Bool Unit (numeric Nat)) (t : FrameState) :
    let v := Form.change a.model namesAt depthOf t [.key "rows"] (.method (.remove 0))
      (fun _ r => (r,Activity.Extras.Nested.Data.empty)) back
    aligned a.model v.1.1 ∧ Activity.Extras.Nested.prune (namesAt v.1.1.shape) v.2 = v.2 :=
  (Form.atomic a.model namesAt depthOf t [.key "rows"] (.method (.remove 0))
    (fun _ r => (r,Activity.Extras.Nested.Data.empty)) back).2.2

#print axioms prepared
theorem first :
    (a.checked init = some ready ∧ ready ≠ init ∧ a.checked ready = some ready) ∧
    (a.checked changed = some done ∧ done ≠ changed ∧ a.checked done = some done) := by
  constructor
  · exact one a init [] (fun _ _ => ⟨rfl,rfl⟩) (Wave.StepWave.Form.startAligned (a.attached init.2) _ _ _)
      (Activity.Extras.Nested.prune_twice _ _)
      start.1 start.2.1 (by decide +kernel)
      (by decide +kernel)
  · refine one a changed nextKeys ?_ (prepared a ready).1 (prepared a ready).2 removal.1 removal.2.1
      (by decide +kernel) (by decide +kernel)
    intro k out
    have fresh : back k = none := by rw [back,ite_eq_left out]
    exact (Form.no_prior a.model namesAt depthOf ready [.key "rows"] (.method (.remove 0))
      (fun _ r => (r,Activity.Extras.Nested.Data.empty)) back k fresh).imp_right And.left

#print axioms start
#print axioms removal
#print axioms one
#print axioms first
-- Print the projections verified by start and removal.
#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let head := ["input","wave","total[0]","total[1]","total[2]","summary","saved",
    "derived","inject","fixed"]
  let num := fun x => match x with | some (v : Nat) => toString v | none => "-"
  let writes := fun (xs : List (String × Option Nat)) =>
    if xs.isEmpty then "-" else String.intercalate ", " (xs.map fun z => z.1 ++ "=" ++ num z.2)
  let render := fun op i (r : Report) => line ([op,i] ++ r.1.map num ++
    [writes r.2.1,writes r.2.2.1,toString r.2.2.2])
  return String.intercalate "\n" [line head,line (head.map fun _ => "---"),
    render "initial" "0" row0,render "initial" "1" row1,
    render "remove(0)" "0" row2,render "remove(0)" "1" row3]

end Checks.Scenes.CurrentRows
