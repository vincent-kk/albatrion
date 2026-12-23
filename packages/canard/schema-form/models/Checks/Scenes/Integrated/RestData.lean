import Wave.StepWave.Form.Settlement.Rest
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.RestData

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Form
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Wave.StepWave.Integrated (numeric)

inductive Site where
  | root | x | number | wide
  deriving DecidableEq

def addr (k : String) : Tree.Addr := if k == "" then [] else [.key k]

def narrow (r : Tree.Raw Nat) :=
  let get := fun k => (numeric Nat).take (read? r (addr k)).join
  (get "x").isSome && get "wide" != some 1

def a : Program Nat Site Unit Unit (numeric Nat) where
  graph := {
    roots := [.root]
    properties := fun d => if d = .root then [("x",.x),("wide",.wide)] else []
    items := fun _ _ => []
    expand := fun r _ d => if d = .x then (if narrow r then [.number] else [.x]) else [d]
    allows := fun d k => match d with
      | .root => decide (k = .object)
      | .x => decide (k = .string ∨ k = .number)
      | _ => decide (k = .number) }
  fuel := 3
  key := fun p => match p with | [.key k] => k | _ => ""
  addr := addr
  base := fun _ => Checks.Schema.Field.numeric
  fallback := fun _ _ => none
  formula := fun _ => none
  handler := fun _ => none
  expr := fun _ _ => ⟨[],fun _ => none⟩
  body := fun _ _ _ _ => []
  permits := fun _ _ _ => false
  protect := fun _ _ _ => true

abbrev State := Transition.Frame Nat Site Unit Unit (numeric Nat)
def input (n : Option Nat) : Tree.Raw Nat :=
  some (.object (Object.empty.write "x" (n.map Value.number)))
def first (n : Option Nat) : State :=
  let x := a.graph.table (input n) a.fuel
  enterFrom a.model namesAt depthOf x (input n) (Supply.prepare x (a.fallback x) a (input n))

-- The direct edits below are confined to continuing scalar fields.
-- They introduce no extras, defaults or changes in address.
def supply (_ : Layout Site) (r : Tree.Raw Nat) :=
  (r,(Activity.Extras.Nested.Data.empty : Activity.Extras.Nested.Data Nat))
def put (t : State) (k : String) (v : Input Nat) :=
  Form.change a.model namesAt depthOf t (addr k) (.overwrite v) supply some

def number := put (first none) "x" (.number 1)
def text := put (first none) "x" (.string "1")
def inferred := put number "x" (.string "1")
def widen (t : State) := put t "wide" (.number 1)
def note (n : Nat) : Object String (Input Nat) := Object.empty.write "note" (some (.number n))
def extra (n : Nat) := ObjectEdit.submit false (note n) a (first none)
def both : Edit Nat := .overwrite (.object (Object.empty.write "x" (some (.number 3))))
def common (n : Nat) := Form.change a.model namesAt depthOf (first (some n)) [] both supply some

def value (t : State) := Boundary.field a t (addr "x")
def parent (t : State) := (Value.fields (Boundary.root a t)).read "note"

local instance : DecidableEq Step := Schema.eqStep

theorem empty (t : State) (k : String) (v : Input Nat) :
    (put t k v).2 = Activity.Extras.Nested.Data.empty := by
  refine Activity.Extras.Nested.Data.ext (fun p => ?_) (fun p i => by
      simp [put,Form.change,Activity.Extras.Nested.prune,supply,Activity.Extras.Nested.Data.empty])
  apply Object.ext
  intro j
  change (Activity.Extras.clean Object.empty _).read j = Object.empty.read j
  simp [Activity.Extras.read_clean]

theorem layout :
    text.1.1.root = inferred.1.1.root ∧ text.2 = inferred.2 ∧
    (value text).map Value.kind ≠ (value inferred).map Value.kind := by
  refine ⟨?_,?_,by decide +kernel⟩
  · exact (write_write (first none).1.1.root (addr "x")
      (some (.number 1)) (some (.string "1"))).symm
  · unfold text inferred; rw [empty,empty]

theorem original :
    number.1.1.shape = inferred.1.1.shape ∧ number.2 = inferred.2 ∧
    (value (widen number)).map Value.kind ≠ (value (widen inferred)).map Value.kind := by
  refine ⟨by decide +kernel,?_,by decide +kernel⟩
  unfold number inferred;rw [empty,empty]

theorem atNote (n : Nat) (k : String) :
    let t := first none
    let x := (extra n).1.1.shape
    let was := (namesAt t.1.1.shape []).has k
    let now := (namesAt x []).has k
    (Value.fields (extra n).1.1.root).read k =
      Wave.Schema.Lifecycle.update (a.rule x [.key k]) was now none
        ((Value.fields t.1.1.root).read k) ((note n).read k |>.bind Input.overwrite) := by
  intro t x was now
  have h := (ObjectEdit.submitted false (note n) a t _ rfl k).1
  unfold Ownership.originalAt Ownership.proposed at h
  simp only [Bool.false_eq_true,ite_false] at h
  rw [← Input.read_overwrite_object]
  exact h

theorem extraKey :
    (extra 8).1.1.root = (extra 9).1.1.root ∧ (extra 8).1.1.shape = (extra 9).1.1.shape ∧
    (numeric Nat).take (parent (extra 8)) ≠ (numeric Nat).take (parent (extra 9)) ∧
    (Boundary.field a (extra 8) (addr "note")).isNone = true ∧
    (Boundary.field a (extra 9) (addr "note")).isNone = true := by
  have same : (extra 8).1.1.shape = (extra 9).1.1.shape := by decide +kernel
  refine ⟨?_,same,by decide +kernel,by decide +kernel,by decide +kernel⟩
  suffices eq : Value.fields (extra 8).1.1.root = Value.fields (extra 9).1.1.root from
    congrArg (fun o => some (Value.object o)) eq
  apply Object.ext
  intro k
  rw [atNote,atNote,same]
  by_cases h : k = "note"
  · subst k
    have off : (namesAt (first none).1.1.shape []).has "note" = false := by decide +kernel
    have no : (namesAt (extra 9).1.1.shape []).has "note" = false := by decide +kernel
    rw [off,no];rfl
  · have miss (n : Nat) : (note n).read k = none := Object.read_write_of_ne _ _ _ h
    rw [miss,miss]

theorem baseline :
    Rest.save (common 1) = Rest.save (common 2) ∧
    (numeric Nat).take (value (first (some 1))) ≠ (numeric Nat).take (value (first (some 2))) := by
  have h : (common 1).1.1.shape = (common 2).1.1.shape := by decide +kernel
  have clear (n : Nat) : (common n).2 = Activity.Extras.Nested.Data.empty := by
    refine Activity.Extras.Nested.Data.ext (fun p => ?_) (fun p i => by
      simp [common,Form.change,Activity.Extras.Nested.prune,supply,Activity.Extras.Nested.Data.empty])
    apply Object.ext
    intro j
    change (Activity.Extras.clean Object.empty _).read j = Object.empty.read j
    simp [Activity.Extras.read_clean]
  refine ⟨?_,by decide +kernel⟩
  unfold Rest.save
  have raw (n : Nat) : (common n).1.1.root = Form.apply none [] both := rfl
  rw [raw,raw,clear,clear,h]

theorem init (n : Option Nat) (valid : (first n).1.1.shape.isSome = true) :
    Transition.initial a id (input n) = some (first n) := by
  change (if (first n).1.1.shape.isSome then some (first n) else none) = _
  rw [ite_eq_left valid]

theorem cold (n : Option Nat) (ok : (first n).1.1.shape.isSome = true) : Checked.ready a (first n) [] :=
  ⟨fun _ _ => ⟨rfl,rfl⟩,Wave.StepWave.Form.startAligned (a.attached (first n).2) _ _ _,
   Activity.Extras.Nested.prune_twice _ _,ok⟩

theorem direct (t : State) (k : String) (v : Input Nat) (ok : Checked.ready a t [])
    (live : (put t k v).1.1.shape.isSome = true) : Checked.ready a (put t k v) [] := by
  have h := (Form.atomic a.model namesAt depthOf t (addr k) (.overwrite v) supply some).2.2
  exact ⟨ok.1,h.1,h.2,live⟩

theorem changed (t : State)
    (noHistory : ∀ k, k ∉ ([] : List String) → t.1.1.lastF k = none ∧ t.1.1.lastH k = none)
    (xs : Activity.Extras.Nested.Data Nat) (e : Edit Nat)
    (f : Layout Site → Tree.Raw Nat → Tree.Raw Nat × Activity.Extras.Nested.Data Nat)
    (live : (Form.change a.model namesAt depthOf (t.1,xs) [] e f some).1.1.shape.isSome = true) :
    Checked.ready a (Form.change a.model namesAt depthOf (t.1,xs) [] e f some) [] := by
  have h := (Form.atomic a.model namesAt depthOf (t.1,xs) [] e f some).2.2
  exact ⟨noHistory,h.1,h.2,live⟩

theorem tagged (n : Nat) (live : (extra n).1.1.shape.isSome = true) :
    Checked.ready a (extra n) [] :=
  changed (first none) (fun _ _ => ⟨rfl,rfl⟩) (ObjectEdit.extras false (note n) (first none))
    (ObjectEdit.edit false (note n)) (ObjectEdit.supply false (note n) a (first none)) live

theorem overwritten (n : Nat) (live : (common n).1.1.shape.isSome = true) :
    Checked.ready a (common n) [] :=
  changed (first (some n)) (fun _ _ => ⟨rfl,rfl⟩) (first (some n)).2 both supply live

def showValue : Tree.Raw Nat → String
  | some (.number n) => toString n
  | some (.string s) => "\"" ++ s ++ "\""
  | none => "-"
  | _ => "other"

def row (t : State) : List String :=
  [showValue (read? t.1.1.root (addr "x")).join,showValue (value t),showValue (parent t)]

def check (t : State) (cells : List String) := row t = cells ∧ a.checked t = some t

theorem fixed (t : State) (cells : List String) (ok : Checked.ready a t [])
    (test : row t = cells ∧ a.stable t [] = true) : check t cells :=
  ⟨test.1,(Checked.fixed a t [] ok).mp test.2⟩

def blank := ["-","-","-"]
def str := ["\"1\"","\"1\"","-"]
def converted := ["\"1\"","1","-"]
def num (n : Nat) := [toString n,toString n,"-"]
def tag (n : Nat) := ["-","-",toString n]

theorem fields :
    check (first none) blank ∧ check number (num 1) ∧ check text str ∧ check inferred converted ∧
      check (widen number) (num 1) ∧ check (widen inferred) str := by
  have start := cold none (by decide +kernel)
  have n := direct _ "x" (.number 1) start (by decide +kernel)
  have t := direct _ "x" (.string "1") start (by decide +kernel)
  have i := direct _ "x" (.string "1") n (by decide +kernel)
  exact ⟨fixed _ _ start (by decide +kernel),fixed _ _ n (by decide +kernel),
    fixed _ _ t (by decide +kernel),fixed _ _ i (by decide +kernel),
    fixed _ _ (direct _ _ _ n (by decide +kernel)) (by decide +kernel),
    fixed _ _ (direct _ _ _ i (by decide +kernel)) (by decide +kernel)⟩

theorem others :
    check (extra 8) (tag 8) ∧ check (extra 9) (tag 9) ∧
    check (first (some 1)) (num 1) ∧ check (first (some 2)) (num 2) ∧
    check (common 1) (num 3) ∧ check (common 2) (num 3) := by
  exact ⟨fixed _ _ (tagged 8 (by decide +kernel)) (by decide +kernel),
    fixed _ _ (tagged 9 (by decide +kernel)) (by decide +kernel),
    fixed _ _ (cold (some 1) (by decide +kernel)) (by decide +kernel),
    fixed _ _ (cold (some 2) (by decide +kernel)) (by decide +kernel),
    fixed _ _ (overwritten 1 (by decide +kernel)) (by decide +kernel),
    fixed _ _ (overwritten 2 (by decide +kernel)) (by decide +kernel)⟩

theorem resetTo (n : Nat) (ok : a.checked (first (some n)) = some (first (some n))) :
    Recovery.reset a 0 id ⟨input (some n),common n⟩ =
      some ⟨input (some n),first (some n)⟩ := by
  let t := first (some n)
  have ready := (Checked.next a t t ok).2
  have live := ready.2.2.2
  have done := (Checked.fixed a t [] (cold _ live)).mpr ok
  have hit : Transition.boot a 0 id (input (some n)) = some (some t) := by
    unfold Transition.boot
    rw [init _ live]
    change (if t.1.1.shape.isSome then Compact.run a t [] 0 else some none) = _
    rw [ite_eq_left live,Compact.outcome]
    unfold Checked.search
    simp [Bounded.search,Checked.stop,done]
  unfold Recovery.reset Recovery.start
  dsimp only
  rw [hit]; rfl

theorem bothReset :
    Recovery.reset a 0 id ⟨input (some 1),common 1⟩ =
      some ⟨input (some 1),first (some 1)⟩ ∧
    Recovery.reset a 0 id ⟨input (some 2),common 2⟩ =
      some ⟨input (some 2),first (some 2)⟩ :=
  ⟨resetTo _ others.2.2.1.2,resetTo _ others.2.2.2.1.2⟩

#print axioms empty
#print axioms layout
#print axioms original
#print axioms atNote
#print axioms extraKey
#print axioms baseline
#print axioms init
#print axioms cold
#print axioms direct
#print axioms changed
#print axioms tagged
#print axioms overwritten
#print axioms fixed
#print axioms fields
#print axioms others
#print axioms resetTo
#print axioms bothReset
-- All rows have been checked at the initial fixed point of their input.
#eval IO.println <| Id.run do
  let line := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let head := ["test","input A / B","wave","A raw x","A x","A note","B raw x","B x","B note","fixed"]
  let mut lines := [line head,line (head.map fun _ => "---")]
  let reset := fun n => Recovery.reset a 0 id ⟨input (some n),common n⟩
  let some left := reset 1 | return "reset failed for x=1"
  let some right := reset 2 | return "reset failed for x=2"
  let start := first none
  for (test,label,u,v) in [("layout","{} / {}",start,start),
      ("layout","- / x=1",start,number),("layout","x=\"1\" / x=\"1\"",text,inferred),
      ("raw","{} / {}",start,start),("raw","x=1 / x=1",number,number),
      ("raw","- / x=\"1\"",number,inferred),("raw","wide=1 / wide=1",widen number,widen inferred),
      ("extra","{} / {}",start,start),("extra","note=8 / note=9",extra 8,extra 9),
      ("initial","{x:1} / {x:2}",first (some 1),first (some 2)),
      ("initial","{x:3} / {x:3}",common 1,common 2),("initial","reset / reset",left.current,right.current)] do
    let done := a.stable u [] && a.stable v []
    lines := lines ++ [line ([test,label,"0"] ++ row u ++ row v ++ [toString done])]
  return String.intercalate "\n" lines

end Checks.Scenes.RestData
