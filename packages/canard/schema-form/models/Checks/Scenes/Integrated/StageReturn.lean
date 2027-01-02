import Checks.Scenes.StageReturn
import Checks.Recurrence.Integrated.Prefix
import Checks.Recurrence.Integrated.Comparison

open Wave.StepWave

namespace Checks.Scenes.StageReturn.Unified

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence.Settlement Checks.Recurrence

-- Use the original gates and the original callback, with the two
-- gates now receiving the same already interpreted snapshot.
def gate (f : String → Option (Value Nat)) (k : String) :=
  match g.gates.read k with
  | some test => test.eval (match f test.source with
      | some (.number n) => some n
      | _ => none)
  | none => true

def spec : Integrated.Spec Nat (Bool × Bool) Empty Unit where
  keys := ["stage", "count", "bonus"]
  initialRule _ := g.rule
  resolve f := (gate f "count", gate f "bonus")
  rule _ _ := g.rule
  live x k := if k == "count" then x.1 else if k == "bonus" then x.2 else true
  fallback _ := defaults.read
  formula _ _ := none
  expr _ i := nomatch i
  handler _ k := if k == "stage" then some () else none
  body _ _ v root :=
    let b := (g.handlers[0]'(by decide)).eval v root
    ["stage","count","bonus"].filterMap fun k => (b.read k).map fun w => (k,w)

variable (seed : Option Nat)

def input : Fields Nat := Object.empty.write "count" (seed.map Value.number)
def trace := Integrated.run spec (Integrated.initial spec (input seed))

abbrev Full := Integrated.State Nat (Bool × Bool) Empty Unit

def expand (r : Row) : Full :=
  let (a, b, c, u, v, p, q, w, last) := r
  let fields := ((Object.empty.write "stage" a).write "count" b).write "bonus" c
  let held := fun k => if k = "stage" then p.isSome else
    if k = "count" then q.isSome else if k = "bonus" then w.isSome else false
  ⟨fields, (u, v), held, fun _ => none,
    fun k => if k = "stage" then last.head?.map ((), ·) else none⟩

theorem liftRow (i : Nat) (r : Row)
    (aligned : ((expand r).held "count" = true → (expand r).shape.1 = true) ∧
               ((expand r).held "bonus" = true → (expand r).shape.2 = true))
    (eq : Integrated.snapshot spec (trace seed i) = Integrated.snapshot spec (expand r)) :
    trace seed i = expand r := by
  have valid := Integrated.valid_run spec _ (Integrated.initial_valid _ (input seed)) i
  apply (Integrated.same_iff _ _ _ valid ?_ ?_).mpr eq
  · constructor
    · intro k h
      by_cases a : k = "stage"
      · subst k
        contradiction
      by_cases b : k = "count"
      · subst k
        exact Bool.eq_false_iff.mpr fun yes => Bool.false_ne_true (h.symm.trans (aligned.1 yes))
      by_cases c : k = "bonus"
      · subst k
        exact Bool.eq_false_iff.mpr fun yes => Bool.false_ne_true (h.symm.trans (aligned.2 yes))
      simp [expand, a, b, c]
    · intro k h
      simp [spec] at h
      simp [expand, h.1]
  · intro k h
    rw [Integrated.untouched _ _ _ h, Integrated.initial_at]
    simp [spec] at h
    simp [Integrated.active, spec, expand, input, Object.read_write_at, h.1, h.2.1, h.2.2,
      Lifecycle.start]

theorem start : trace seed 0 = expand (snapshot (run seed 0)) := by
  apply liftRow
  · cases seed <;> constructor <;> intro h <;> first | rfl | contradiction
  · cases seed <;> rfl

theorem at1 : trace seed 1 = expand (snapshot (run seed 1)) := by
  apply liftRow
  · rw [first]
    cases seed <;> constructor <;> intro h <;> first | rfl | contradiction
  · change Integrated.snapshot spec (Integrated.wave spec (trace seed 0)) = _
    rw [start, first]
    cases seed <;> rfl

theorem at2 : trace seed 2 = expand (snapshot (run seed 2)) := by
  apply liftRow
  · rw [second]
    cases seed <;> constructor <;> intro h <;> first | rfl | contradiction
  · change Integrated.snapshot spec (Integrated.wave spec (trace seed 1)) = _
    rw [at1, first, second]
    cases seed <;> rfl

theorem at3 : trace seed 3 = expand (snapshot (run seed 3)) := by
  apply liftRow
  · rw [third]
    cases seed <;> constructor <;> intro h <;> first | rfl | contradiction
  · change Integrated.snapshot spec (Integrated.wave spec (trace seed 2)) = _
    rw [at2, second, third]
    cases seed <;> rfl

theorem at4 : trace seed 4 = expand (snapshot (run seed 4)) := by
  apply liftRow
  · rw [fourth]
    cases seed <;> constructor <;> intro h <;> first | rfl | contradiction
  · change Integrated.snapshot spec (Integrated.wave spec (trace seed 3)) = _
    rw [at3, third, fourth]
    cases seed <;> rfl

theorem at5 : trace seed 5 = expand (snapshot (run seed 5)) := by
  apply liftRow
  · rw [fifth]
    cases seed <;> constructor <;> intro h <;> first | rfl | contradiction
  · change Integrated.snapshot spec (Integrated.wave spec (trace seed 4)) = _
    rw [at4, fourth, fifth]
    cases seed <;> rfl

theorem firstFixed :
    (∀ i, i < 5 → trace seed (i+1) ≠ trace seed i) ∧ trace seed 6 = trace seed 5 := by
  have valid := Integrated.valid_run spec _ (Integrated.initial_valid _ (input seed))
  constructor
  · intro i h eq
    have yes : Integrated.stable spec (trace seed i) = true :=
      (Integrated.test _ _ (valid i)).mpr eq
    match i with
    | 0 => rw [start] at yes; contradiction
    | 1 => rw [at1, first] at yes; cases seed <;> contradiction
    | 2 => rw [at2, second] at yes; cases seed <;> contradiction
    | 3 => rw [at3, third] at yes; cases seed <;> contradiction
    | 4 => rw [at4, fourth] at yes; cases seed <;> contradiction
    | _+5 => omega
  · apply (Integrated.test _ _ (valid 5)).mp
    change Integrated.stable spec (trace seed 5) = true
    rw [at5, fifth]
    rfl

theorem agreement (n : Nat) :
    trace seed n = expand (snapshot (run seed n)) := by
  match n with
  | 0 => exact start seed
  | 1 => exact at1 seed
  | 2 => exact at2 seed
  | 3 => exact at3 seed
  | 4 => exact at4 seed
  | m+5 =>
    rw [Nat.add_comm, stays (trace seed) (fun x => Integrated.wave spec x) (fun _ => rfl)
      (n := 5) (firstFixed seed).2 m, stays (run seed) next (fun _ => rfl)
      (n := 5) (StageReturn.firstFixed seed).2 m]
    exact at5 seed

theorem values :
    Integrated.number spec (trace seed 5) "count" = (seed <|> some 6) ∧
    Integrated.number spec (trace seed 5) "bonus" = some 5 := by
  rw [at5, fifth]
  cases seed <;> exact ⟨rfl, rfl⟩

#print axioms liftRow
#print axioms start
#print axioms at1
#print axioms at2
#print axioms at3
#print axioms at4
#print axioms at5
#print axioms firstFixed
#print axioms agreement
#print axioms values

#eval IO.println <| Id.run do
  let num := fun x : Option Nat => (x.map toString).getD "undefined"
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let head := ["seed", "wave", "old count/bonus", "integrated count/bonus",
    "old held", "integrated held", "integrated fixed"]
  let mut table := [row head, row (head.map fun _ => "---")]
  let flags := fun f : String → Bool =>
    (if f "count" then "C" else "-") ++ (if f "bonus" then "B" else "-")
  for seed in [some 7, none] do
    for i in [:6] do
      let a := cached seed i
      let b := Integrated.cachedRun spec (Integrated.initial spec (input seed)) i
      let read := Integrated.number spec b
      table := table ++ [row [num seed, toString i,
        num (cell a "count") ++ "/" ++ num (cell a "bonus"),
        num (read "count") ++ "/" ++ num (read "bonus"),
        flags a.2.has, flags b.held, toString (Integrated.stable spec b)]]
  return String.intercalate "\n" table

end Checks.Scenes.StageReturn.Unified
