import Checks.Recurrence.AfterWrite.Choice
import Wave.Schema.Declarations

namespace Checks.Scenes.ThreeChoices

open Wave.Algebra Wave.Recurrence Wave.Recurrence.Settlement

-- Reversing the two fragments only changes selection at 2. The third
-- comparison keeps the original order and additionally matches R at 3.
theorem order_and_bound :
    let choose := fun (rev keep : Bool) (x : Option Nat) =>
      let left := if x == some 1 || x == some 2 then some "L" else none
      let right := if x == some 2 || (keep && x == some 3) then some "R" else none
      let parts := if rev then [right, left] else [left, right]
      parts.foldl (fun acc p => p.getD acc) "base"
    let value := fun i : String => some (if i = "base" then 1 else if i = "L" then 2 else 3 : Nat)
    let next := fun rev keep (s : Option Nat × Option String) =>
      let i := choose rev keep s.1
      ((answer value s.2 i (s.1.map Value.number)).getD s.1, some i)
    let run := fun rev keep (n : Nat) => Nat.rec (motive := fun _ => Option Nat × Option String)
      (none, none) (fun _ => next rev keep) n
    let a := run false false
    let b := run true false
    let c := run false true
    Diverges a ∧ (∀ n, a (1 + n + 3) = a (1 + n)) ∧
    a 1 ≠ a 2 ∧ a 2 ≠ a 3 ∧ a 3 ≠ a 1 ∧
    b 1 ≠ b 0 ∧ b 2 ≠ b 1 ∧ b 3 = b 2 ∧ b 2 = (some 2, some "L") ∧
    c 1 ≠ c 0 ∧ c 2 ≠ c 1 ∧ c 3 ≠ c 2 ∧ c 4 = c 3 ∧ c 3 = (some 3, some "R") := by
  intro choose value next run a b c
  have repeats (n : Nat) : a (1 + n + 3) = a (1 + n) := by
    induction n with
    | zero => rfl
    | succ n ih =>
      rw [← Nat.add_assoc 1 n 1, Nat.add_right_comm _ 1 3]
      exact congrArg (next false false) ih
  refine ⟨oscillation a (next false false) (fun _ => rfl)
    (start := 1) (period := 3) (by decide) repeats ?_, repeats, ?_⟩
  · change (some 2, some "L") ≠ (some 1, some "base")
    decide
  · dsimp only [a, b, c, run, next, choose, value]
    decide

#print axioms order_and_bound

-- Print a finite prefix for A and stop B and C at their first fixed point.
#eval IO.println <| Id.run do
  let choose := fun (rev keep : Bool) (x : Option Nat) =>
    let left := if x == some 1 || x == some 2 then some "L" else none
    let right := if x == some 2 || (keep && x == some 3) then some "R" else none
    let parts := if rev then [right, left] else [left, right]
    parts.foldl (fun acc p => p.getD acc) "base"
  let value := fun i : String => some (if i = "base" then 1 else if i = "L" then 2 else 3 : Nat)
  let next := fun rev keep (s : Option Nat × Option String) =>
    let i := choose rev keep s.1
    ((answer value s.2 i (s.1.map Value.number)).getD s.1, some i)
  let run := fun rev keep (n : Nat) => Nat.rec (motive := fun _ => Option Nat × Option String)
    (none, none) (fun _ => next rev keep) n
  let cells := fun rev keep n =>
    let s := run rev keep n
    let now := choose rev keep s.1
    let req := answer value s.2 now (s.1.map Value.number)
    [(s.1.map toString).getD "undefined", s.2.getD "-", now,
     (req.join.map toString).getD "-", if next rev keep s == s then "yes" else "no"]
  let row := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let arm := fun name => ["total", "last", "choice", "write", "fixed"].map (fun c => name ++ " " ++ c)
  let head := ["wave"] ++ arm "A" ++ arm "B" ++ arm "C"
  return String.intercalate "\n" ([row head, row (head.map fun _ => "---")] ++
    (List.range 5).map fun n => row ([toString n] ++ cells false false n ++
      (if n ≤ 2 then cells true false n else List.replicate 5 "") ++
      (if n ≤ 3 then cells false true n else List.replicate 5 "")))

end Checks.Scenes.ThreeChoices
