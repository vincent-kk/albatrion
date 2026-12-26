import Checks.Recurrence.AfterWrite.Overlap
import Checks.Recurrence.AfterWrite.Choice
import Checks.Schema.Field

namespace Checks.Scenes.Overlap

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence

-- The first fragment supplies only derived, the second only default.
-- Compare selecting before calculation with evaluating both declarations
-- and choosing the last issued request on the same reachable edit.
theorem hidden_change :
    let rule := Checks.Schema.Field.numeric
    let choose := fun promo extra : Nat =>
      let parts : List (Option Nat × Option Bool) :=
        [(none, if promo = 1 then some true else none),
         (if extra = 1 then some 9 else none, none)]
      parts.foldl (fun acc p => (p.1 <|> acc.1, p.2 <|> acc.2)) (some 5, some false)
    let calcValue := fun p : Bool × Nat => some (p.2 + if p.1 then 2 else 1)
    let observe := fun promo extra price : Nat =>
      let top := (choose promo extra).2.getD false
      (top, if top then 6 else price)
    let fallback := fun promo extra => (choose promo extra).1.map Value.number
    let first := Lifecycle.start rule true (fallback 1 1) none
    let selected := observe 1 1 3
    let input := some (Value.number (Number := Nat) 99)
    let edit := Lifecycle.update rule true true (fallback 1 1) first input
    let initial := Field.read rule first
    let manual := Field.read rule edit
    let high := answer calcValue (some selected) (observe 1 1 10) manual
    let low := answer calcValue (some (false, 3)) (false, 10) manual
    initial = some (.number 9) ∧
    answer calcValue none selected initial = none ∧
    answer calcValue none (false, 3) initial = none ∧
    manual = some (.number 99) ∧
    answer calcValue (some selected) selected manual = none ∧
    answer calcValue (some (false, 3)) (false, 3) manual = none ∧
    high = none ∧ (high <|> low) = some (some 11) ∧
    Lifecycle.update rule true true (fallback 1 0) edit edit = edit ∧
    answer calcValue (some selected) (observe 1 0 10) manual = none ∧
    answer calcValue (some selected) (observe 0 0 10) manual = some (some 11) ∧
    answer calcValue (some (observe 0 0 10)) (observe 1 0 10) (some (.number 11)) =
      some (some 8) ∧
    Lifecycle.update rule true true (fallback 1 1) none none = none ∧
    answer calcValue (some (observe 1 0 10)) (observe 1 1 10) none = none ∧
    answer calcValue (some (observe 1 1 10)) (observe 0 1 10) none = some (some 11) := by
  repeat' first | rfl | constructor

#print axioms hidden_change

-- Each external input fixes the selection and the arguments. The bound
-- of one transition follows from Choice.external. Print that prefix.
#eval IO.println <| Id.run do
  let rule := Checks.Schema.Field.numeric
  let choose := fun promo extra : Nat =>
    let parts : List (Option Nat × Option Bool) :=
      [(none, if promo = 1 then some true else none),
       (if extra = 1 then some 9 else none, none)]
    parts.foldl (fun acc p => (p.1 <|> acc.1, p.2 <|> acc.2)) (some 5, some false)
  let calcValue := fun p : Bool × Nat => some (p.2 + if p.1 then 2 else 1)
  let observe := fun promo extra price : Nat =>
    let top := (choose promo extra).2.getD false
    (top, if top then 6 else price)
  let row := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let head := ["input", "wave", "price", "promo", "extra", "default", "last",
    "derived", "total", "write", "fixed"]
  let num := fun x : Option Nat => (x.map toString).getD "undefined"
  let label := fun x : Bool × Nat =>
    (if x.1 then "promo" else "base") ++ "(" ++ toString x.2 ++ ")"
  let inputs : List (String × Nat × Nat × Nat × Option (Option Nat)) :=
    [("initial", 3, 1, 1, none), ("total ← 99", 3, 1, 1, some (some 99)),
     ("price ← 10", 10, 1, 1, none), ("extra ← 0", 10, 1, 0, none),
     ("promo ← 0", 10, 0, 0, none), ("promo ← 1", 10, 1, 0, none),
     ("total ← undefined", 10, 1, 0, some none), ("extra ← 1", 10, 1, 1, none),
     ("promo ← 0", 10, 0, 1, none)]
  let mut raw : Option (Value Nat) := none
  let mut last : Option (Bool × Nat) := none
  let mut rows := [row head, row (head.map fun _ => "---")]
  for (name, price, promo, extra, edit) in inputs do
    let fallback := (choose promo extra).1
    let now := observe promo extra price
    let proposal := (edit.map (fun v => v.map Value.number)).getD raw
    raw := Lifecycle.update rule (name != "initial") true (fallback.map Value.number) raw proposal
    for wave in [0, 1] do
      let req := answer calcValue last now (Field.read rule raw)
      let fixed := last == some now
      rows := rows ++ [row [if wave = 0 then name else "", toString wave, toString price,
        toString promo, toString extra, num fallback, (last.map label).getD "-", label now,
        num (numericReading rule raw), (req.map num).getD "-", if fixed then "yes" else "no"]]
      if fixed || wave == 1 then break
      raw := (req.map (fun v => v.map Value.number)).getD raw
      last := some now
  let edited := some (Value.number (Number := Nat) 99)
  let high := answer calcValue (some (observe 1 1 3)) (observe 1 1 10) edited
  let low := answer calcValue (some (false, 3)) (false, 10) edited
  let result := fun req : Option (Option Nat) => num (req.getD (some 99))
  return String.intercalate "\n" (rows ++ ["",
    row ["input", "select declaration first", "select last request"],
    row ["---", "---", "---"], row ["price ← 10", result high, result (high <|> low)]])

end Checks.Scenes.Overlap
