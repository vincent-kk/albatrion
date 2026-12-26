import Checks.Scenes.TagWave
import Checks.Recurrence.Integrated.Prefix
import Checks.Recurrence.Integrated.Comparison

open Wave.StepWave

namespace Checks.Scenes.TagWave.Unified

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence.Settlement Checks.Recurrence

def spec (flip : Bool) : Integrated.Spec Nat (Option Nat) Nat Nat where
  keys := ["kind", "price", "total"]
  initialRule _ := graph.rule
  resolve f := [0, 1].find? fun i => match f "kind" with
    | some (.number n) => n == i
    | _ => false
  rule _ _ := graph.rule
  live _ := graph.active
  fallback _ _ := none
  formula b k := if k == "total" then b else none
  expr := formula
  handler b k := if k == "price" then b else none
  body k i v root := ((send flip k i v root).read "kind").toList.map fun w => ("kind",w)

abbrev Full := Integrated.State Nat (Option Nat) Nat Nat

def input (flip : Bool) (price : Nat) := Integrated.initial (spec flip) (fields price initial)
def before (flip : Bool) := Integrated.wave (spec flip) (input flip 7)
def changePrice (flip : Bool) (prev : Full) :=
  Integrated.edit (spec flip) prev (prev.raw.write "price" (some (.number 8)))
def edit (flip : Bool) := changePrice flip (before flip)

theorem ready (flip : Bool) : Integrated.valid (spec flip) (edit flip) :=
  Integrated.edit_valid _ _ _ (Integrated.next_valid _ _)

theorem prior (flip : Bool) :
    Integrated.stable (spec flip) (input flip 7) = false ∧
    Integrated.wave (spec flip) (before flip) = before flip := by
  refine ⟨rfl, (Integrated.test (spec flip) _ (Integrated.next_valid (spec flip) (input flip 7))).mp ?_⟩
  cases flip <;> rfl

theorem reaches :
    let trace := Integrated.run (spec false) (edit false)
    Integrated.stable (spec false) (trace 0) = false ∧
    Integrated.stable (spec false) (trace 1) = false ∧
    trace 3 = trace 2 ∧ (trace 2).raw.read "total" = some (.number 10) := by
  refine ⟨rfl, rfl, ?_, rfl⟩
  exact (Integrated.test _ _ (Integrated.valid_run _ _ (ready false) 2)).mp rfl

theorem protected_input :
    let trace := Integrated.run (spec true) (input true 8)
    Integrated.stable (spec true) (trace 0) = false ∧
    trace 2 = trace 1 ∧ (trace 1).raw.read "kind" = some (.number 0) ∧
    (trace 1).raw.read "total" = some (.number 9) := by
  refine ⟨rfl, ?_, rfl, rfl⟩
  exact (Integrated.test (spec true) _ (Integrated.next_valid (spec true) (input true 8))).mp rfl

-- Decode the compact row into all the entries checked by same_run_iff.
def expand (held : Bool) (price : Nat) (r : Row) :=
  (pick price r,
    [(r.kind.map Value.number, held, (none : Option (Nat × List (Option Nat))),
        (none : Option (Nat × Option Nat))),
     (some (.number price), held, none, r.seen.map fun p => (p.1, some p.2)),
     (r.total.map Value.number, false, r.seen.map (fun p => (p.1, [some p.2])), none)])

theorem sent_first :
    Integrated.snapshot (spec true) (Integrated.run (spec true) (edit true) 1) = expand false 8 sent := rfl

theorem sent_again :
    Integrated.snapshot (spec true) (Integrated.run (spec true) (edit true) 3) = expand false 8 sent := rfl

theorem oscillates :
    let trace := Integrated.run (spec true) (edit true)
    Diverges trace ∧ ∀ n, trace (1+n+2) = trace (1+n) := by
  apply Integrated.cycle _ _ (ready true) 1 2 (by decide)
  · exact sent_again.trans sent_first.symm
  · intro eq
    have bad : some (0 : Nat) = some 1 := congrArg Prod.fst eq
    contradiction

theorem all_oscillating (n : Nat) :
    Integrated.snapshot (spec true) (Integrated.run (spec true) (edit true) n) =
      expand false 8 (run n) := by
  cases n with
  | zero => rfl
  | succ n =>
    rw [Nat.add_comm]
    induction n using Nat.strongRecOn with
    | ind n ih =>
      match n with
      | 0 => exact sent_first
      | 1 => rfl
      | n+2 =>
        rw [← Nat.add_assoc, oscillates.2, TagWave.oscillates.2]
        exact ih n (by omega)

theorem settled :
    Integrated.snapshot (spec false) (Integrated.run (spec false) (edit false) 2) =
      expand false 8 finalRow ∧
    Integrated.snapshot (spec true) (Integrated.run (spec true) (input true 8) 1) =
      expand true 8 heldRow := ⟨rfl, rfl⟩

#print axioms all_oscillating
#print axioms settled
#print axioms sent_first
#print axioms sent_again
#print axioms ready
#print axioms prior
#print axioms reaches
#print axioms protected_input
#print axioms oscillates

#eval IO.println <| Id.run do
  let num := fun x : Option Nat => (x.map toString).getD "undefined"
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let head := ["case", "wave", "old kind/total", "integrated kind/total", "held kind",
    "old fixed", "integrated fixed"]
  let mut table := [row head, row (head.map fun _ => "---")]
  for (label, flip, held, price, seed, count) in
      [("load", false, true, 7, initial, 2), ("A", false, false, 8, edited, 3),
       ("B", true, false, 8, edited, 4), ("C", true, true, 8, initial, 2)] do
    let mut a := seed
    let start := if held then input flip price else
        changePrice flip (Integrated.cachedRun (spec flip) (input flip 7) 1)
    for n in List.range count do
      let b := Integrated.cachedRun (spec flip) start n
      let read := Integrated.number (spec flip) b
      let next := advance flip held price a
      table := table ++ [row [label, toString n, num a.kind ++ "/" ++ num a.total,
        num (read "kind") ++ "/" ++ num (read "total"), toString (b.held "kind"),
        toString (next == a), toString (Integrated.stable (spec flip) b)]]
      a := next
  return String.intercalate "\n" table

end Checks.Scenes.TagWave.Unified
