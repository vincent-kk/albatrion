import Checks.Recurrence.TwoChoices
import Wave.StepWave.Bounded
import Checks.Recurrence.AfterWrite.SelectedCompatibility
import Checks.Schema.Graph.Discriminator
import Checks.Schema.Field
import Wave.Recurrence.Settlement.Laws

open Wave.StepWave

namespace Checks.Scenes.TagWave

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema Wave.Schema.Controls
open Wave.Recurrence Wave.Recurrence.Settlement Wave.Schema.Graph
open Checks.Recurrence.AfterWrite

-- The price is fixed throughout one settlement. The two writers share
-- a declaration branch and both observe only price, even on replacement.
structure Row where
  kind : Option Nat
  total : Option Nat
  seen : Option (Nat × Nat)
  deriving DecidableEq

def graph : Derived.Schema Nat := ⟨Checks.Schema.Field.numeric, Object.empty, fun _ => true⟩

def fields (price : Nat) (r : Row) : Fields Nat :=
  ((Object.empty.write "kind" (r.kind.map Value.number)).write
    "price" (some (.number price))).write "total" (r.total.map Value.number)

def rules (p : List Step) : Interpretation Nat :=
  match p with
  | [] | [.key "rows", .index 0] => graph.rule.select [.object]
  | [.key "rows"] => graph.rule.select [.array]
  | _ => graph.rule

def tag (price : Nat) (r : Row) : Option Nat :=
  let root := Value.object (Object.empty.write "rows"
    (some (.array (Array.ofItems [some (.object (fields price r))]))))
  numericReading graph.rule (Reading.inputAt rules (fun _ => true) [] (some root)
    [.key "rows", .index 0, .key "kind"])

theorem nested_tag (price : Nat) (r : Row) : tag price r = r.kind := by
  cases r with
  | mk kind total seen => cases kind <;> rfl

def pick (price : Nat) (r : Row) :=
  [0, 1].find? fun i => tag price r == some i

def formula (_ : String) (i : Nat) : Formula Nat :=
  ⟨["price"], fun args => args.head?.join.map (· + (i + 1))⟩

def send (flip : Bool) (_ : String) (i : Nat) (v : Option Nat) (_ : Inject.RootValue Nat) :
    Inject.Ordered.Batch Nat :=
  if v == some 8 then
    Object.empty.write "kind" (some (some (.number (if flip && i == 1 then 0 else 1))))
  else Object.empty

def proposed (flip : Bool) (price : Nat) (r : Row) : Fields Nat :=
  let choose := pick price r
  let f := fun k => if k == "total" then choose else none
  let h := fun k => if k == "price" then choose else none
  let priorF := fun k => if k == "total" then r.seen.map fun p => (p.1, [some p.2]) else none
  let priorH := fun k => if k == "price" then r.seen.map fun p => (p.1, some p.2) else none
  Selected.propose (fun _ => graph.rule) graph.active (fields price r) ["kind", "price", "total"]
    f formula h (send flip) priorF priorH

theorem price_fixed (flip : Bool) (price : Nat) (r : Row) :
    (proposed flip price r).read "price" = some (.number price) := by
  unfold proposed
  apply Selected.preserves (P := fun v => v = some (.number price))
  · rfl
  · intro i h
    contradiction
  · intro x _ j _ v read y hit
    unfold send at hit
    split at hit <;> contradiction

theorem numeric (flip : Bool) (price : Nat) (r : Row) (k : String) :
    ∃ n : Option Nat, (proposed flip price r).read k = n.map Value.number := by
  unfold proposed
  apply Selected.preserves (P := fun v => ∃ n : Option Nat, v = n.map Value.number)
  · simp only [fields, Object.read_write_at]
    split
    · exact ⟨_, rfl⟩
    split
    · exact ⟨some price, rfl⟩
    split
    · exact ⟨_, rfl⟩
    · exact ⟨none, rfl⟩
  · exact fun _ _ v => ⟨v, rfl⟩
  · intro x _ j _ v read y hit
    unfold send at hit
    split at hit
    · by_cases h : k = "kind"
      · subst k
        rw [Object.read_write] at hit
        exact ⟨some _, (Option.some.inj hit).symm⟩
      · simp [Object.read_write_at, h] at hit
    · contradiction

theorem outside (flip : Bool) (price : Nat) (r : Row) (k : String)
    (a : k ≠ "kind") (b : k ≠ "price") (c : k ≠ "total") :
    (proposed flip price r).read k = none := by
  unfold proposed
  apply Selected.preserves (P := fun v => v = none)
  · simp [fields, Object.read_write_at, a, b, c]
  · simp [c]
  · intro x _ j _ v read y hit
    unfold send at hit
    split at hit <;> simp [Object.read_write_at, a] at hit

def protectedFields (flip protect : Bool) (price : Nat) (r : Row) : Fields Nat :=
  let supplied := if protect then (Object.empty.write "kind" (some (Value.number 0))).write
    "price" (some (.number price)) else Object.empty
  let held := First.select graph (fun _ => true) supplied
  (First.view held ⟨⟨proposed flip price r, Object.empty⟩, []⟩).core.fields

def advance (flip protect : Bool) (price : Nat) (r : Row) : Row :=
  let raw := protectedFields flip protect price r
  ⟨graph.read raw "kind", graph.read raw "total", (pick price r).map (·, price)⟩

-- All protected originals, including the absence of extra keys, can
-- be reconstructed from the row and the price of this settlement.
theorem roundtrip (flip protect : Bool) (price : Nat) (r : Row) :
    fields price (advance flip protect price r) = protectedFields flip protect price r := by
  let raw := protectedFields flip protect price r
  have number (k : String) :
      (graph.read raw k).map Value.number = raw.read k := by
    have existsNum : ∃ n : Option Nat, raw.read k = n.map Value.number := by
      unfold raw protectedFields
      rw [First.read_view, First.read_select]
      obtain ⟨n, hn⟩ := numeric flip price r k
      rw [hn]
      cases protect with
      | false => exact ⟨n, rfl⟩
      | true =>
        by_cases b : k = "price"
        · subst k; exact ⟨some price, rfl⟩
        by_cases a : k = "kind"
        · subst k; exact ⟨some 0, rfl⟩
        · exact ⟨n, by simp [Object.read_write_at, a, b]⟩
    obtain ⟨n, hn⟩ := existsNum
    unfold Derived.Schema.read
    rw [hn]
    cases n <;> rfl
  apply Object.ext
  intro k
  by_cases a : k = "kind"
  · subst k
    simp only [fields, Object.read_write_at, show "kind" ≠ "price" by decide,
      show "kind" ≠ "total" by decide, ite_false, ite_true]
    exact number "kind"
  by_cases b : k = "price"
  · subst k
    change some (.number price) = raw.read "price"
    unfold raw protectedFields
    rw [First.read_view, price_fixed]
    cases protect <;> rfl
  by_cases c : k = "total"
  · subst k
    rw [fields, Object.read_write]
    exact number "total"
  simp only [fields, Object.read_write_at, a, b, c, ite_false]
  unfold protectedFields
  rw [First.read_view, outside flip price r k a b c, First.read_select]
  cases protect <;> simp [Object.read_write_at, a, b]

def initial : Row := ⟨some 0, none, none⟩
def edited : Row := ⟨some 0, some 8, some (0, 7)⟩
def sent : Row := ⟨some 1, some 9, some (0, 8)⟩
def back : Row := ⟨some 0, some 10, some (1, 8)⟩
def finalRow : Row := ⟨some 1, some 10, some (1, 8)⟩
def heldRow : Row := ⟨some 0, some 9, some (0, 8)⟩

theorem start (flip : Bool) :
    advance flip true 7 initial = edited ∧ advance flip true 7 edited = edited ∧
      initial ≠ edited := by
  exact ⟨rfl, rfl, by decide⟩

theorem reaches :
    advance false false 8 edited = sent ∧ advance false false 8 sent = finalRow ∧
    advance false false 8 finalRow = finalRow ∧ sent ≠ edited ∧ finalRow ≠ sent :=
  ⟨rfl, rfl, rfl, by decide, by decide⟩

theorem cycle :
    advance true false 8 edited = sent ∧ advance true false 8 sent = back ∧
    advance true false 8 back = sent := ⟨rfl, rfl, rfl⟩

theorem protected_input :
    advance true true 8 initial = heldRow ∧ advance true true 8 heldRow = heldRow ∧
    heldRow ≠ initial := ⟨rfl, rfl, by decide⟩

-- The same branch supplies both declarations, and the only formula
-- argument is the injection source.
theorem histories (price : Nat) (r : Row) :
    let next := (pick price r).map (·, price)
    let read := graph.read (fields price r)
    (next.map fun p => (p.1, [some p.2])) =
      (pick price r).map (fun i => (i, (formula "total" i).readings read)) ∧
    (next.map fun p => (p.1, some p.2)) =
      (pick price r).map (fun i => (i, read "price")) := by
  intro next read
  unfold next
  cases pick price r <;> exact ⟨rfl, rfl⟩

-- The row already determines its structural choice from kind. In
-- this scene the two histories can also be recovered from one pair.
theorem fixed_iff (flip protect : Bool) (price : Nat) (r : Row)
    (ready : protect = true → r.kind = some 0) :
    advance flip protect price r = r ↔ (pick price r).map (·, price) = r.seen := by
  constructor
  · exact fun eq => congrArg Row.seen eq
  intro seen
  have same : proposed flip price r = fields price r := by
    unfold proposed
    apply Selected.quiet
    · intro k _
      by_cases h : k = "total"
      · subst k
        rw [← seen]
        exact (histories price r).1
      · simp [h]
    · intro k _
      by_cases h : k = "price"
      · subst k
        rw [← seen]
        exact (histories price r).2
      · simp [h]
  unfold advance protectedFields
  rw [same, seen]
  cases r with
  | mk k v last =>
    cases protect with
    | false => cases k <;> cases v <;> rfl
    | true =>
      have k0 : k = some 0 := ready rfl
      subst k
      cases v <;> rfl

def run : Nat → Row
  | 0 => edited
  | n + 1 => advance true false 8 (run n)

theorem oscillates : Diverges run ∧ ∀ n, run (1 + n + 2) = run (1 + n) := by
  let pair := fun b : Bool => if b then back else sent
  have different (a b : Bool) : pair a = pair b ↔ a = b := by
    cases a <;> cases b <;> decide
  have move (b : Bool) : advance true false 8 (pair b) = pair (!b) := by
    cases b
    · exact cycle.2.1
    · exact cycle.2.2
  have h := Checks.Recurrence.TwoChoices.classify run (advance true false 8) (fun _ => rfl)
    pair different Bool.not move 1 false cycle.1
  have d := h.2.2.2.1.mpr ⟨rfl, rfl⟩
  exact ⟨d, h.2.2.2.2 d⟩

theorem every_budget (budget : Nat) :
    let next := advance true false 8
    Wave.StepWave.Bounded.search next (fun x => decide (next x = x)) edited budget = none := by
  intro next
  exact (Wave.StepWave.Bounded.all_limits_iff next (fun x => decide (next x = x))
    run (fun _ => rfl) (fun n => decide_eq_true_iff)).mpr oscillates.1 budget

#print axioms fixed_iff
#print axioms every_budget
#print axioms roundtrip
#print axioms numeric
#print axioms outside
#print axioms price_fixed
#print axioms histories
#print axioms oscillates
#print axioms nested_tag
#print axioms start
#print axioms reaches
#print axioms cycle
#print axioms protected_input

-- The prefixes stop at the proved fixed points or the first return.
#eval IO.println <| Id.run do
  let num := fun x : Option Nat => (x.map toString).getD "undefined"
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let head := ["case", "wave", "kind", "price", "total", "seen", "proposed kind",
    "proposed total", "next kind", "fixed"]
  let mut table := [row head, row (head.map fun _ => "---")]
  for (label, flip, held, price, seed, count) in
      [("load", false, true, 7, initial, 2), ("A", false, false, 8, edited, 3),
       ("B", true, false, 8, edited, 4), ("C", true, true, 8, initial, 2)] do
    let mut s := seed
    for n in List.range count do
      let read := graph.read (proposed flip price s)
      let next := advance flip held price s
      let seen := s.seen.map fun p => toString p.1 ++ "(" ++ toString p.2 ++ ")"
      table := table ++ [row [label, toString n, num (tag price s), toString price,
        num s.total, seen.getD "-", num (read "kind"), num (read "total"),
        num next.kind, if next = s then "yes" else "no"]]
      s := next
  return String.intercalate "\n" table

end Checks.Scenes.TagWave
