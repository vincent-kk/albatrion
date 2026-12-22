import Checks.Recurrence.AfterWrite.Dependent
import Checks.Scenes.DerivedChain

namespace Checks.Scenes.ChoiceChain

open Wave.Algebra Wave.Recurrence Wave.Recurrence.Derived Checks.Scenes.DerivedChain
open Checks.Recurrence.AfterWrite

-- This field is separate from the three fields of DerivedChain.
-- No earlier formula reads it. The condition may change while the
-- subscribed argument stays at 2.
theorem exact_bound (threshold : Nat) :
    let base := run chain load
    let read := fun s : State Nat => chain.read s.fields
    let observe := fun s => (decide (read s "total" = some threshold), read s "source")
    let evaluate := fun p : Bool × Option Nat => p.2.map (· + if p.1 then 2 else 1)
    let field := fun n : Nat =>
      Nat.rec (motive := fun _ => Option Nat × Option (Bool × Option Nat))
        (none, none) (fun i s =>
          let now := observe (base i)
          ((answer evaluate s.2 now (s.1.map Value.number)).getD s.1, some now)) n
    let full := fun n => (base n, field n)
    full 1 ≠ full 0 ∧ full 2 ≠ full 1 ∧
    (full 3 = full 2 ↔ threshold ≠ 5) ∧ full 4 = full 3 ∧
    (field 2).1 = some 3 ∧ (field 3).1 = some (if threshold = 5 then 4 else 3) := by
  intro base read observe evaluate field full
  have early := needsTwo load (by simp)
  have late := Dependent.after_base base observe evaluate field (fun _ => rfl)
    (fun s => step chain s) (fun _ => rfl) (n := 2) (settles load)
  refine ⟨fun h => early.1 (congrArg Prod.fst h), fun h => early.2 (congrArg Prod.fst h),
    ?_, late, ?_, ?_⟩
  · apply (Dependent.fixed_iff base observe evaluate field (fun _ => rfl) 2).trans
    rw [and_iff_right (show base 3 = base 2 from settles load)]
    change some (decide (none = some threshold), some 2) =
      some (decide (some 5 = some threshold), some 2) ↔ _
    simp [eq_comm]
  · rfl
  · change (answer evaluate (some (false, some 2)) (decide (some 5 = some threshold), some 2)
      (some (.number 3))).getD (some 3) = _
    by_cases eq : threshold = 5
    · subst threshold
      rfl
    · simp [answer, eq, Ne.symm eq]

#print axioms exact_bound

-- Two finite prefixes. DerivedChain.needsTwo and settles prove the base
-- first fixes at 2. Dependent.fixed_iff then checks the last observation.
#eval IO.println <| Id.run do
  let arm := fun (threshold n : Nat) =>
    let base := run chain load
    let read := fun s : State Nat => chain.read s.fields
    let observe := fun s => (decide (read s "total" = some threshold), read s "source")
    let evaluate := fun p : Bool × Option Nat => p.2.map (· + if p.1 then 2 else 1)
    let field := fun n : Nat =>
      Nat.rec (motive := fun _ => Option Nat × Option (Bool × Option Nat))
        (none, none) (fun i s =>
          let now := observe (base i)
          ((answer evaluate s.2 now (s.1.map Value.number)).getD s.1, some now)) n
    let showValue := fun v : Option Nat => (v.map toString).getD "undefined"
    let write := fun r : Option (Option Nat) => (r.map showValue).getD "-"
    let upstream := fun key => write ((request chain (base n) key).map
      (Wave.Schema.Controls.numericReading chain.rule))
    let label := fun b : Bool => if b then "then" else "else"
    let now := observe (base n)
    let prior := (field n).2
    let shared := [toString n, showValue now.2, showValue (read (base n) "twice"),
      upstream "twice", showValue (read (base n) "total"), upstream "total"]
    let side := [showValue (field n).1, (prior.map (fun p => label p.1)).getD "-",
      label now.1, write (answer evaluate prior now ((field n).1.map Value.number)),
      if n ≥ 2 ∧ prior = some now then "yes" else "no"]
    (shared, side)
  let row := fun cells => "| " ++ String.intercalate " | " cells ++ " |"
  let side := fun name => ["fee", "last", "choice", "write", "fixed"].map (fun c => name ++ " " ++ c)
  let head := ["wave", "source", "twice", "write twice", "total", "write total"] ++
    side "A" ++ side "B"
  return String.intercalate "\n" ([row head, row (head.map fun _ => "---")] ++
    (List.range 4).map fun n =>
      let (shared, a) := arm 5 n
      row (shared ++ a ++ (if n ≤ 2 then (arm 7 n).2 else List.replicate 5 "")))

end Checks.Scenes.ChoiceChain
