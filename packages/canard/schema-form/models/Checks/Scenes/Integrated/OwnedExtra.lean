import Checks.Recurrence.Tree.Protection.Owned
import Checks.Scenes.Integrated.ExtraGrant

open Wave.StepWave

namespace Checks.Scenes.OwnedExtra

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (numeric active seenF seenH)

-- Replay the original single activation with the unsplit external input.
def names (x : Bool) : Object String Unit :=
  ((Object.empty.write "source" (some ())).write "on" (some ())).write "y"
    (if x then some () else none)

def old := ExtraGrant.model false
def input := Value.fields (ExtraGrant.initialData false)
def startAt := Owned.begin old names false input
def endAt := Owned.step old names startAt

theorem replay :
    startAt.2.read "y" = ExtraGrant.extra ∧
    (read? startAt.1.1.root [.key "y"]).join = none ∧
    endAt.2.read "y" = none ∧
    (read? endAt.1.1.root [.key "y"]).join = some (.number 3) ∧
    endAt.1.1.held "y" = true ∧ endAt ≠ startAt ∧
    Owned.step old names endAt = endAt := by
  refine ⟨rfl,rfl,rfl,rfl,rfl,fun h => ?_,?_⟩
  · have bad : true = false := congrArg (fun x => x.1.1.shape) h
    contradiction
  · apply (Owned.fixed old names endAt (Owned.next_ready _ _ _)
      (Protection.after (Owned.attach old names startAt.2) _ _ _)).mpr
    apply (Protection.test (Owned.attach old names endAt.2) endAt.1 (Protection.after (Owned.attach old names startAt.2) _ _ _)
      ["source","on","y"] (Protection.previous (Owned.attach old names startAt.2) startAt.1)
      true (iff_of_true rfl rfl)).mp
    rfl

-- Same external object. Only the initial declaration of y differs.
abbrev Full := Owned.Pair Nat Nat Empty Unit (numeric Nat)

def hasY (declared : Bool) (n : Nat) := (declared && n == 0) || n == 1 || n == 3
def keys (declared : Bool) (n : Nat) : Object String Unit :=
  (Object.empty.write "stage" (some ())).write "y" (if hasY declared n then some () else none)

def m (declared : Bool) : Model Nat Nat Empty Unit (numeric Nat) where
  frame _ := {
    keys := ["stage","y"]
    initialRule := fun _ => Checks.Schema.Field.numeric
    resolve := fun f => match f "stage" with | some (.number i) => i | _ => 0
    rule := fun _ _ => Checks.Schema.Field.numeric
    live := fun n k => k != "y" || hasY declared n
    fallback := fun n k => if k == "y" && n == 1 then some (.number 3)
      else if k == "y" && n == 3 then some (.number 9) else none
    formula := fun _ _ => none
    expr := fun _ i => nomatch i
    handler := fun _ k => if k == "stage" then some () else none
    body := fun _ _ v _ => if v.getD 0 < 3 then
      [("stage",some (.number (v.getD 0 + 1)))] else [] }
  addr _ k := [.key k]
  view _ r := r
  permits _ _ j := j == "stage"
  protect _ _ _ := true

def data : Object String (Value Nat) := Object.empty.write "y" (some (.number 7))
def run (b : Bool) := Owned.run (m b) (keys b) (Owned.begin (m b) (keys b) 0 data)
def current (b : Bool) (i : Nat) := Owned.attach (m b) (keys b) (run b i).2
def parent (b : Bool) (i : Nat) :=
  let s := (run b i).1.1
  (read? ((current b i).view s.shape s.root) [.key "y"]).join
def raw (b : Bool) (i : Nat) := (read? (run b i).1.1.root [.key "y"]).join

def stable (b : Bool) (i : Nat) :=
  let s := (run b i).1.1
  let a := current b i
  let f := evaluator a s.shape
  let c := context a s
  (resolve a s.shape s.root == s.shape) && (f.keys ++ f.keys).all fun k =>
    decide (seenF f c k = s.lastF k ∧ seenH f c k = s.lastH k)

theorem verified (b : Bool) (i : Nat) :
    stable b i = true ↔ run b (i+1) = run b i := by
  have ok : aligned (m b) (run b i).1.1 := by
    cases i with
    | zero => exact initial (current b 0) _ _
    | succ i => exact Protection.after (current b i) (run b i).1.1 (run b i).1.2 _
  have disjoint : Wave.StepWave.Activity.Extras.clean (run b i).2
      (keys b (run b i).1.1.shape) = (run b i).2 := by
    cases i with
    | zero => exact Owned.ready (m b) (keys b) 0 data
    | succ i => exact Owned.next_ready (m b) (keys b) (run b i)
  have past : ∀ k, k ∉ ["stage","y"] →
      (run b i).1.1.lastF k = none ∧ (run b i).1.1.lastH k = none := by
    cases i with
    | zero => exact fun _ _ => ⟨rfl,rfl⟩
    | succ i => exact Protection.previous (current b i) (run b i).1
  exact (Protection.test (current b i) (run b i).1 ok _ past _ beq_iff_eq).trans
    (Owned.fixed _ _ _ disjoint ok).symm

theorem results (b : Bool) :
    let saved := some (Value.number (Number := Nat) (if b then 7 else 3))
    parent b 0 = some (.number 7) ∧ parent b 1 = saved ∧
      parent b 2 = none ∧ raw b 2 = saved ∧ (run b 2).2.read "y" = none ∧
      parent b 3 = saved ∧ parent b 4 = saved := by
  cases b <;> exact ⟨rfl,rfl,rfl,rfl,rfl,rfl,rfl⟩

theorem first (b : Bool) :
    run b 1 ≠ run b 0 ∧ run b 2 ≠ run b 1 ∧ run b 3 ≠ run b 2 ∧ run b 4 ≠ run b 3 ∧
      run b 5 = run b 4 := by
  rw [ne_eq,ne_eq,ne_eq,ne_eq,← verified b 0,← verified b 1,← verified b 2,
    ← verified b 3,← verified b 4]
  cases b <;> exact ⟨by intro h; contradiction,by intro h; contradiction,
    by intro h; contradiction,by intro h; contradiction,rfl⟩

theorem stages (b : Bool) (i : Nat) (h : i ≤ 4) :
    (read? (run b i).1.1.root [.key "stage"]).join =
      (if i = 0 then none else some (.number (min i 3))) ∧
    injections (current b i) (run b i).1.1 =
      (if i < 3 then [([.key "stage"],some (.number (i+1)))] else []) := by
  have cases5 : i = 0 ∨ i = 1 ∨ i = 2 ∨ i = 3 ∨ i = 4 := by omega
  rcases cases5 with rfl | rfl | rfl | rfl | rfl <;> cases b <;> exact ⟨rfl,rfl⟩

#print axioms stages
#print axioms replay
#print axioms verified
#print axioms results
#print axioms first

#eval IO.println <| Id.run do
  let row := fun cs => "| " ++ String.intercalate " | " cs ++ " |"
  let head := ["wave","stage","write stage","A parent.y","A field raw","A extra","A fixed",
    "B parent.y","B field raw","B extra","B fixed"]
  let display := fun (x : Raw Nat) => match x with
    | some (.number n) => toString n
    | _ => "-"
  let cols := fun b i => [display (parent b i),display (raw b i),
    display ((run b i).2.read "y"),toString (stable b i)]
  let line := fun i =>
    let t := (run false i).1.1
    let stage := (read? t.root [.key "stage"]).join
    let write := (injections (current false i) t).head?.bind Prod.snd
    row ([toString i,display stage,display write] ++ cols false i ++ cols true i)
  return String.intercalate "\n" ([row head,row (head.map fun _ => "---")] ++ (List.range 5).map line)

end Checks.Scenes.OwnedExtra
