import Checks.Recurrence.Replacement
import Checks.Scenes.DerivedJoin

namespace Checks.Scenes.FormulaChange

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence.Derived
open Checks.Recurrence.SourceTwice

-- Both histories start at the same input and settle before the manual edit.
-- Only the expression supplied to the existing graph differs.
theorem histories (offset : Nat) :
    let f := (Unary.asFormula (⟨"twice", fun x => x.map (· + offset)⟩ : Unary Nat (Option Nat)))
    let g := form f
    let start := initial (Object.empty.write "source" (some (.number 3)))
    let settled := run g start 2
    let edited := setValue settled "total" (.number 99)
    step g start ≠ start ∧ step g (step g start) ≠ step g start ∧
    step g settled = settled ∧ step g edited = edited ∧
    values f settled = (some 3, some 6, some (6 + offset)) ∧
    values f edited = (some 3, some 6, some 99) ∧
    edited.last.read "total" = some [some 6] := by
  intro f g start settled edited
  have fixed : step g settled = settled := settles f (by simp [f, Unary.asFormula]) start
  refine ⟨notFixed f _ rfl, notFixed f _ rfl, fixed, ?_, rfl, rfl, rfl⟩
  apply edit_unwatched g _ fixed
  intro k e atKey
  rcases targets f k e atKey with ⟨rfl, rfl⟩ | ⟨rfl, rfl⟩ <;>
    simp [f, Unary.asFormula, twice]

private theorem outside (f : Formula Nat) (s : State Nat) (k : String)
    (ht : k ≠ "total") (hw : k ≠ "twice") :
    let t := setValue (run (form f) s 2) "total" (.number 99)
    t.fields.read k = s.fields.read k ∧ t.last.read k = none := by
  have absent : (form f).formulas.read k = none := by
    simp [form, Object.read_write_at, ht, hw]
  have no (x : State Nat) : request (form f) x k = none := by
    simp [request, absent]
  constructor
  · simp only [setValue, Object.read_write_of_ne _ _ _ ht, run, read_step, no, Option.getD_none]
  · change (watch (form f) (step (form f) s).fields).read k = none
    rw [read_watch, absent]
    rfl

private theorem state_eq {s t : State Nat}
    (fields : ∀ k, s.fields.read k = t.fields.read k)
    (last : ∀ k, s.last.read k = t.last.read k) : s = t := by
  change State.mk s.fields s.last = t
  rw [Object.ext fields, Object.ext last]

theorem sameState :
    let plus := fun offset =>
      (⟨"twice", fun x => x.map (· + offset)⟩ : Unary Nat (Option Nat)).asFormula
    let start := initial (Object.empty.write "source" (some (.number 3)))
    let edit := fun n => setValue (run (form (plus n)) start 2) "total" (.number 99)
    edit 1 = edit 2 := by
  intro plus start edit
  apply state_eq
  · intro k
    by_cases total : k = "total"
    · subst k
      exact Eq.trans (b := some (.number 99)) rfl rfl
    by_cases tw : k = "twice"
    · subst k
      exact Eq.trans (b := some (.number 6)) rfl rfl
    exact (outside (plus 1) start k total tw).1.trans (outside (plus 2) start k total tw).1.symm
  · intro k
    by_cases total : k = "total"
    · subst k
      exact Eq.trans (b := some [some 6]) rfl rfl
    by_cases tw : k = "twice"
    · subst k
      exact Eq.trans (b := some [some 3]) rfl rfl
    exact (outside (plus 1) start k total tw).2.trans (outside (plus 2) start k total tw).2.symm

theorem indistinguishable :
    let plus := fun offset =>
      (⟨"twice", fun x => x.map (· + offset)⟩ : Unary Nat (Option Nat)).asFormula
    let start := initial (Object.empty.write "source" (some (.number 3)))
    let edit := fun n => setValue (run (form (plus n)) start 2) "total" (.number 99)
    let now := form (plus 2)
    edit 1 = edit 2 ∧
    (∀ call : Schema Nat → State Nat → Bool, call now (edit 1) = call now (edit 2)) ∧
    (plus 2).eval ((plus 2).readings (now.read (edit 1).fields)) = some 8 ∧
    request now (edit 1) "total" = none ∧ step now (edit 1) = edit 1 ∧
    request now {edit 1 with last := (edit 1).last.write "total" none} "total" = none := by
  intro plus start edit now
  have same : edit 1 = edit 2 := sameState
  have steady : step now (edit 2) = edit 2 := (histories 2).2.2.2.1
  exact ⟨same, fun call => congrArg (call now) same, rfl, rfl,
    (congrArg (fun s => step now s) same).trans (steady.trans same.symm), rfl⟩

-- In contrast a switch from [twice] to [source, twice] changes the tuple.
theorem differentArguments :
    let f := (⟨"twice", fun x => x.map (· + 1)⟩ : Unary Nat (Option Nat)).asFormula
    let start := initial (Object.empty.write "source" (some (.number 3)))
    let s := setValue (run (form f) start 2) "total" (.number 99)
    let g := DerivedJoin.graph
    let t := step g s
    request g s "total" = some (some (.number 9)) ∧
    t.fields.read "total" = some (.number 9) ∧
    t.last.read "total" = some [some 3, some 6] ∧ t ≠ s ∧ step g t = t := by
  intro f start s g t
  refine ⟨rfl, rfl, rfl, notFixed DerivedJoin.total _ rfl, ?_⟩
  rw [fixed_iff]
  change watch g t.fields = watch g s.fields
  apply (watch_eq_iff g _ _).mpr
  intro k e he j hj
  rcases targets DerivedJoin.total k e he with ⟨rfl, rfl⟩ | ⟨rfl, rfl⟩
  · simp [twice, Unary.asFormula] at hj
    subst j
    exact Eq.trans (b := some 3) rfl rfl
  · simp [DerivedJoin.total] at hj
    rcases hj with rfl | rfl
    · exact Eq.trans (b := some 3) rfl rfl
    · exact Eq.trans (b := some 6) rfl rfl

-- Compare calls to the generic answer operation on the same reachable
-- edit. Here the offset distinguishes the two selected expressions.
theorem requestsWithSelection :
    let plus := fun n =>
      (⟨"twice", fun x => x.map (· + n)⟩ : Unary Nat (Option Nat)).asFormula
    let start := initial (Object.empty.write "source" (some (.number 3)))
    let edit := setValue (run (form (plus 1)) start 2) "total" (.number 99)
    let g := form (plus 2)
    let args := (plus 2).readings (g.read edit.fields)
    let target := Wave.Schema.Field.read g.rule (edit.fields.read "total")
    let ask := fun prev => Wave.Recurrence.answer
      (fun z : Nat × List (Option Nat) => (plus 2).eval z.2) prev (2, args)
    let last := fun n => (edit.last.read "total").map (fun xs => (n, xs))
    let updated := setValue edit "total" (.number 8)
    ask (last 1) target = some (some 8) ∧ ask (last 2) target = none ∧
    ask none target = none ∧ ask none none = some (some 8) ∧
    ask (some (2, args)) (some (.number 8)) = none ∧ step g updated = updated := by
  intro plus start edit g args target ask last updated
  refine ⟨rfl, rfl, rfl, rfl, rfl, ?_⟩
  have steady : step g edit = edit := indistinguishable.2.2.2.2.1
  apply edit_unwatched g edit steady
  intro k e he
  rcases targets (plus 2) k e he with ⟨rfl, rfl⟩ | ⟨rfl, rfl⟩ <;> decide

-- Both declarations use the same formula and the same sibling. The labels
-- stand for the selected declarations, not their text or evaluation.
theorem changeDeclaration (previous current : String) :
    let f := (⟨"twice", fun x => x.map (· + 2)⟩ : Unary Nat (Option Nat)).asFormula
    let g := form f
    let start := initial (Object.empty.write "source" (some (.number 3)))
    let edit := setValue (run g start 2) "total" (.number 99)
    let args := f.readings (g.read edit.fields)
    let target := Wave.Schema.Field.read g.rule (edit.fields.read "total")
    let ask := fun prior => Wave.Recurrence.answer
      (fun z : String × List (Option Nat) => f.eval z.2) prior (current, args) target
    let updated := setValue edit "total" (.number 8)
    step g edit = edit ∧
    ask ((edit.last.read "total").map fun xs => (previous, xs)) =
      (if previous = current then none else some (some 8)) ∧
    ask none = none ∧
    values f updated = (some 3, some 6, some 8) ∧ step g updated = updated := by
  intro f g start edit args target ask updated
  have fixed : step g edit = edit := (histories 2).2.2.2.1
  have law := Checks.Recurrence.Replacement.at_fixed g edit "total" f previous current fixed rfl
  refine ⟨fixed, law.1, law.2 rfl, rfl, ?_⟩
  have after := requestsWithSelection.2.2.2.2.2
  dsimp only at after
  have same := sameState
  dsimp only at same
  rw [same] at after
  exact after

#print axioms changeDeclaration
#print axioms requestsWithSelection

#print axioms histories
#print axioms outside
#print axioms state_eq
#print axioms sameState
#print axioms indistinguishable
#print axioms differentArguments

-- A fixed prefix through the first fixed point proved above for each arm.
#eval IO.println <| Id.run do
  let plus := fun offset =>
    (⟨"twice", fun x => x.map (· + offset)⟩ : Unary Nat (Option Nat)).asFormula
  let start := initial (Object.empty.write "source" (some (.number 3)))
  let edit := fun n => setValue (run (form (plus n)) start 2) "total" (.number 99)
  let num := fun v : Option Nat => (v.map toString).getD "undefined"
  let write := fun f s k => match request (form f) s k with
    | none => "-"
    | some (some (.number x)) => toString x
    | some none => "undefined"
    | _ => "non-numeric"
  let cells := fun f s =>
    [num (read f s "total"), write f s "total", if aligned f s then "yes" else "no"]
  let shared := fun f s => [num (read f s "source"), num (read f s "twice"), write f s "twice"]
  let row := fun (cols : List String) => "| " ++ String.intercalate " | " cols ++ " |"
  let heads := ["input", "wave", "source", "twice", "write twice", "A total", "A write",
    "A fixed", "B total", "B write", "B fixed", "C total", "C write", "C fixed"]
  let together := fun label i a b =>
    row ([label, toString (i : Nat)] ++ shared (plus 2) a ++
      cells (plus 2) a ++ cells (plus 1) b ++ cells (plus 1) b)
  let init := fun i => together (if i = 0 then "initial" else "") i
    (run (form (plus 2)) start i) (run (form (plus 1)) start i)
  let c := step DerivedJoin.graph (edit 1)
  return String.intercalate "\n" [row heads, row (heads.map fun _ => "---"),
    init 0, init 1, init 2, together "total.setValue(99)" 0 (edit 2) (edit 1),
    row (["select", "0"] ++ shared (plus 2) (edit 2) ++ cells (plus 2) (edit 2) ++
      cells (plus 2) (edit 1) ++ cells DerivedJoin.total (edit 1)),
    row (["", "1"] ++ shared DerivedJoin.total c ++ List.replicate 6 "" ++ cells DerivedJoin.total c)]

-- Only the request boundary is compared here. The trace above continues
-- to be computed by Derived.step with its original argument-only history.
#eval IO.println <| Id.run do
  let f := (⟨"twice", fun x => x.map (· + 2)⟩ : Unary Nat (Option Nat)).asFormula
  let args := f.readings (fun _ => some 6)
  let showRequest := fun r : Option (Option Nat) =>
    match r with
    | none => "-"
    | some v => (v.map toString).getD "undefined"
  let row := fun label (old : Option Nat) (value : Option Nat) =>
    let target := value.map Value.number
    let plain := Wave.Recurrence.answer f.eval (old.map fun _ => args) args target
    let both := Wave.Recurrence.answer (fun z : Nat × List (Option Nat) => f.eval z.2)
      (old.map fun n => (n, args)) (2, args) target
    "| " ++ String.intercalate " | " [label, (value.map toString).getD "undefined",
      showRequest plain, showRequest both] ++ " |"
  return String.intercalate "\n" ["| observation | total | arguments | declaration + arguments |",
    "| --- | --- | --- | --- |", row "A: +2 to +2, same declaration" (some 2) (some 99),
    row "D: +2 to +2, new declaration" (some 3) (some 99),
    row "B: +1 to +2, new declaration" (some 1) (some 99), row "return" none (some 99),
    row "empty return" none none, row "after B or D" (some 2) (some 8)]

end Checks.Scenes.FormulaChange
