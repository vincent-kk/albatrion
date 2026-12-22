import Checks.Recurrence.Tree.Protection.Combined
import Checks.Scenes.Integrated.EntryOrder

open Wave.StepWave

namespace Checks.Scenes.NestedEntry

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (numeric seenF seenH)
open Wave.StepWave.Activity.Extras (clean)
open Wave.StepWave.Activity.Extras.Nested (Data Names prune)

abbrev Full := Combined.Full Nat Bool Empty String (numeric Nat)

def row : Addr := [.key "rows",.index 0]

def path : String → Addr
  | "row" => row
  | "y" => row ++ [.key "y"]
  | "p" => row ++ [.key "p"]
  | "k" => row ++ [.key "p",.key "k"]
  | "h" => row ++ [.key "p",.key "h"]
  | k => [.key k]

def keys := ["mode","stage","rows","row","h","k","p","y"]

def rule (k : String) : Interpretation Nat :=
  if k == "rows" then {allows := fun t => decide (t = .array), fallback := fun _ => none}
  else if k == "row" then EntryOrder.rule "p" else EntryOrder.rule k

def obj : Value Nat := .object Object.empty
def rows (n : Nat) : Value Nat := .array (Wave.Algebra.Array.ofItems (List.replicate n (some obj)))

def model : Model Nat Bool Empty String (numeric Nat) where
  frame _ := {
    keys := keys
    initialRule := rule
    resolve := fun f => (f "stage").isSome
    rule := fun _ => rule
    live := fun on k => on || ["mode","stage","rows","row"].contains k
    fallback := fun _ k =>
      if k == "p" then some (.object EntryOrder.effective)
      else if k == "y" then some (.number 3) else EntryOrder.effective.read k
    formula := fun _ _ => none
    expr := fun _ i => nomatch i
    handler := fun _ k => if k == "mode" || k == "stage" then some k else none
    body := fun _ k v _ =>
      if v != some 1 then []
      else if k == "mode" then [("stage",some (.number 1))]
      else [("rows",some (rows 2))] }
  addr _ := path
  view _ r := r
  permits _ k j := j == (if k == "mode" then "stage" else "rows")
  protect _ _ _ := true

def names (on : Bool) : Names where
  slot _ _ := true
  keys
  | [] => ((Object.empty.write "mode" (some ())).write "stage" (some ())).write "rows" (some ())
  | [.key "rows",.index 0] =>
    if on then (Object.empty.write "p" (some ())).write "y" (some ()) else Object.empty
  | [.key "rows",.index 0,.key "p"] =>
    if on then (Object.empty.write "k" (some ())).write "h" (some ()) else Object.empty
  | _ => Object.empty

def depth (_ : Bool) := 4

def extra : Data Nat where
  slot _ _ := none
  keys
  | [.key "rows",.index 0] => Object.empty.write "y" (some (.number 7))
  | _ => Object.empty

def raw (mode : Nat) : Raw Nat :=
  some (.object ((Object.empty.write "mode" (some (.number mode))).write "rows" (some (rows 1))))

def attach := Combined.attach model names depth
def next := Combined.wave model names depth

def init (n : Nat) : Full :=
  let xs := prune (names false) extra
  (capture (attach xs) (start (attach xs) false (raw n)),xs)

def prior := next (init 0)

-- Continuing fields use the settled prior observations. Only mode is edited.
def edited : Full :=
  let m := attach prior.2
  let input := write prior.1.1.root (path "mode") (some (.number 1))
  (capture m (transfer m false input m prior.1.1 some),prior.2)

def run (initializing : Bool) : Nat → Full
  | 0 => if initializing then init 1 else edited
  | i+1 => next (run initializing i)

def get (t : Full) (k : String) :=
  let s := t.1.1
  (read? ((attach t.2).view s.shape s.root) (path k)).join

def count (t : Full) := (positions (get t "rows")).length
def writes (t : Full) := injections (attach t.2) t.1.1

def stable (t : Full) :=
  let s := t.1.1
  let a := attach t.2
  let f := evaluator a s.shape
  let c := context a s
  (resolve a s.shape s.root == s.shape) && (keys ++ keys).all fun k =>
    decide (seenF f c k = s.lastF k ∧ seenH f c k = s.lastH k)

def Valid (t : Full) :=
  aligned model t.1.1 ∧ prune (names t.1.1.shape) t.2 = t.2 ∧
  ∀ k, k ∉ keys → t.1.1.lastF k = none ∧ t.1.1.lastH k = none

theorem verified (t : Full) (ok : Valid t) : stable t = true ↔ next t = t := by
  exact (Protection.test (attach t.2) t.1 ok.1 keys ok.2.2 _ beq_iff_eq).trans
    (Combined.stationary_iff model names depth t ok.2.1 ok.1).symm

theorem start_ok (n : Nat) : Valid (init n) := by
  refine ⟨initial (attach _) _ _,?_,fun _ _ => ⟨rfl,rfl⟩⟩
  exact Wave.StepWave.Activity.Extras.Nested.prune_twice _ _

theorem after (t : Full) : Valid (next t) :=
  ⟨Protection.after (attach t.2) t.1.1 t.1.2 _, Combined.ready model names depth t,
    Protection.previous (attach t.2) t.1⟩

theorem ready (b : Bool) (i : Nat) : Valid (run b i) := by
  cases i with
  | succ i => exact after _
  | zero =>
    cases b with
    | true => exact start_ok _
    | false =>
      exact ⟨transferred (attach prior.2) false _ (attach prior.2) prior.1.1 some,
        (after (init 0)).2.1,(after (init 0)).2.2⟩

theorem prior_fixed : prior ≠ init 0 ∧ next prior = prior := by
  change next (init 0) ≠ init 0 ∧ _
  rw [ne_eq,← verified _ (start_ok 0),← verified prior (after _)]
  exact ⟨by intro h; contradiction,rfl⟩

theorem first (b : Bool) :
    run b 1 ≠ run b 0 ∧ run b 2 ≠ run b 1 ∧ run b 3 = run b 2 := by
  change next (run b 0) ≠ run b 0 ∧ next (run b 1) ≠ run b 1 ∧ next (run b 2) = run b 2
  rw [ne_eq,ne_eq,← verified _ (ready b 0),← verified _ (ready b 1),← verified _ (ready b 2)]
  cases b <;> exact ⟨by intro h; contradiction,by intro h; contradiction,rfl⟩

theorem start_values (b : Bool) :
    (run b 0).1.1.held "rows" = b ∧ get (run b 0) "y" = some (.number 7) ∧
    (read? (run b 0).1.1.root (path "y")).join = none ∧
    writes (run b 0) = [(path "stage",some (.number 1))] := by
  cases b <;> exact ⟨rfl,rfl,rfl,rfl⟩

theorem entry (b : Bool) :
    (run b 1).1.1.held "p" = true ∧ (run b 1).1.1.held "y" = true ∧
    ((run b 1).2 row).read "y" = none ∧
    writes (run b 1) = [(path "rows",some (rows 2))] := by
  cases b <;> exact ⟨rfl,rfl,rfl,rfl⟩

def num (t : Full) (k : String) := (numeric Nat).take (get t k)

def readings (t : Full) := (count t,num t "y",num t "k",num t "h")

theorem result (b : Bool) :
    readings (run b 2) = ((if b then 1 else 2),some 3,some 2,some 9) := by
  cases b <;> decide +kernel

theorem before_proposal (b : Bool) :
    readings (run b 1) = (1,some 3,some 2,some 9) := by
  cases b <;> decide +kernel

#print axioms before_proposal
#print axioms verified
#print axioms start_ok
#print axioms after
#print axioms ready
#print axioms prior_fixed
#print axioms first
#print axioms start_values
#print axioms entry
#print axioms result

#eval IO.println <| Id.run do
  let line := fun cs => "| " ++ String.intercalate " | " cs ++ " |"
  let head := ["wave","A held rows","A length","A y/k/h","A write","A fixed",
    "B held rows","B length","B y/k/h","B write","B fixed"]
  let cols := fun t =>
    let val := fun k => match num t k with | some n => toString n | none => "-"
    let w := match writes t with
      | [(_,some (.number n))] => "stage=" ++ toString n
      | [(_,some (.array a))] => "rows length=" ++ toString a.length
      | _ => "-"
    [toString (t.1.1.held "rows"),toString (count t),String.intercalate "/" (["y","k","h"].map val),
      w,toString (stable t)]
  let pair := fun i => line ([toString i] ++ cols (run true i) ++ cols (run false i))
  let pre := fun i t => line ([i] ++ List.replicate 5 "-" ++ cols t)
  return String.intercalate "\n" ([line head,line (head.map fun _ => "---"),
    pre "B init 0" (init 0),pre "B init 1" prior] ++ (List.range 3).map pair)

end Checks.Scenes.NestedEntry
