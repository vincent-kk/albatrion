import Checks.Recurrence.TwoChoices
import Checks.Schema.Declarations.Conditional
import Checks.Schema.Declarations.Effective
import Checks.Schema.Field
import Wave.Schema.Branch.Laws

namespace Checks.Scenes.TypeFeedback

open Wave.Algebra Wave.Schema Wave.Recurrence.Settlement
open Wave.Schema.Declarations Wave.Schema.Declarations.Conditional

abbrev Raw := Option (Value Nat)
abbrev State := Raw × Bool

-- The Boolean is the result of the last if-test. The host always
-- declares x. The chosen arm only narrows its allowed kinds.
def base : List Value.Kind := [.number, .string]

def rule (textThen test : Bool) : Interpretation Nat :=
  let text := Part.sites [[Value.Kind.string]]
  let number := Part.sites [[Value.Kind.number]]
  let tree : Part Unit (List Value.Kind) :=
    .both (.sites [base]) (if textThen then .choose () text number else .choose () number text)
  joint Checks.Schema.Field.numeric (fun ds k => decide (k ∈ ds))
    (select (fun _ => test) tree)

def reading (r : Interpretation Nat) (raw : Raw) : Raw :=
  (Branch.bindings (Object.empty.write "x" raw) (fun _ => r.apply)).read "x"

theorem child (r : Interpretation Nat) (raw : Raw) :
    reading r raw = Field.read r raw := by
  rw [reading, Branch.read_bindings, Object.read_write_at]
  simp [Field.read]

-- Missing x fails the required check. A string "1" fails const 1.
def test (r : Interpretation Nat) (raw : Raw) : Bool :=
  match reading r raw with
  | some (.number n) => n == 1
  | _ => false

def initial (textThen : Bool) (raw : Raw) : State :=
  let b := test (Checks.Schema.Field.numeric.select base) raw
  (Lifecycle.start (rule textThen b) true none raw, b)

def write (textThen : Bool) (s : State) (raw : Raw) : State :=
  let b := test (rule textThen s.2) raw
  (Lifecycle.update (rule textThen b) true true none s.1 raw, b)

def wave (textThen : Bool) (s : State) := write textThen s s.1

def run (textThen : Bool) (s : State) : Nat → State
  | 0 => s
  | n+1 => wave textThen (run textThen s n)

theorem stored (t : Bool) (raw : Raw) (n : Nat) :
    (run t (initial t raw) n).1 = raw := by
  induction n with
  | zero => exact Lifecycle.start_no_default _ raw true
  | succ n ih => exact ih

theorem fixed_iff (t : Bool) (s : State) :
    (s.2 == (wave t s).2) = true ↔ wave t s = s := by
  rw [beq_iff_eq]
  exact ⟨fun h => Prod.ext rfl h.symm, fun h => congrArg Prod.snd h.symm⟩

theorem classify (t : Bool) (s : State) :
    (Diverges (run t s) ↔ test (rule t false) s.1 = true ∧ test (rule t true) s.1 = false) ∧
    (Diverges (run t s) → ∀ n, run t s (n+2) = run t s n) ∧
    (¬ Diverges (run t s) → run t s 2 = run t s 1) := by
  have h := Checks.Recurrence.TwoChoices.classify (run t s) (wave t) (fun _ => rfl)
    (fun b => (s.1, b)) (by simp) (fun b => test (rule t b) s.1) (fun _ => rfl) 0 s.2 rfl
  exact ⟨h.2.2.2.1, fun d n => by simpa using h.2.2.2.2 d n,
    fun nd => h.2.2.1.mpr (mt h.2.2.2.1.mpr nd)⟩

-- The test can succeed only in the number arm. This argument
-- covers unreadable and absent originals as well as inferred numbers.
theorem number_test (r : Interpretation Nat) (raw : Raw) :
    test r raw = true ↔ Field.read r raw = some (.number 1) := by
  rw [test, child]
  cases Field.read r raw with
  | none => simp
  | some v => cases v <;> simp

theorem text_fails (raw : Raw) : test (rule true true) raw = false := by
  apply Bool.eq_false_iff.mpr
  intro h
  have yes := Field.read_allowed _ _ ((number_test _ _).mp h)
  exact Bool.false_ne_true yes

theorem number_rule : rule true false = Checks.Schema.Field.numeric := by
  have a : (rule true false).allows = Checks.Schema.Field.numeric.allows := by
    funext k
    cases k <;> rfl
  exact congrArg (fun f => {Checks.Schema.Field.numeric with allows := f}) a

theorem divergence_iff (t : Bool) (raw : Raw) (b : Bool) :
    Diverges (run t (raw, b)) ↔
      t = true ∧ Field.read Checks.Schema.Field.numeric raw = some (.number 1) := by
  rw [(classify t (raw, b)).1]
  cases t with
  | true =>
    simp only [number_rule, text_fails, and_true, true_and, number_test]
  | false =>
    change (test (rule true true) raw = true ∧ _) ↔ _
    simp [text_fails]

theorem unique (t b : Bool) (raw : Raw)
    (other : Field.read Checks.Schema.Field.numeric raw ≠ some (.number 1)) :
    wave t (raw, b) = (raw, false) ∧ wave t (raw, false) = (raw, false) := by
  have no : test (rule true false) raw = false := by
    rw [number_rule]
    exact Bool.eq_false_iff.mpr (mt (number_test _ _).mp other)
  have all (x : Bool) : wave t (raw, x) = (raw, false) := by
    refine Prod.ext rfl ?_
    cases t <;> cases x <;> first | exact no | exact text_fails raw
  exact ⟨all b, all false⟩

-- Both arms can be reached after a single write from actual settled
-- inputs. The two states use the same final original.
theorem two_fixed_iff (t : Bool) (raw : Raw) :
    (wave t (raw, false) = (raw, false) ∧ wave t (raw, true) = (raw, true)) ↔
      t = false ∧ Field.read Checks.Schema.Field.numeric raw = some (.number 1) := by
  rw [← fixed_iff, ← fixed_iff]
  change ((false == test (rule t false) raw) = true ∧
    (true == test (rule t true) raw) = true) ↔ _
  cases t with
  | true => simp [text_fails]
  | false =>
    change ((false == test (rule true true) raw) = true ∧
      (true == test (rule true false) raw) = true) ↔ _
    simp [text_fails, number_rule, number_test]

theorem reachable (raw : Raw) (one : Field.read Checks.Schema.Field.numeric raw = some (.number 1)) :
    let a := initial false (some (.string "1"))
    let b := initial false (some (.number 1))
    wave false a = a ∧ wave false b = b ∧
      write false a raw = (raw, false) ∧ write false b raw = (raw, true) ∧
      wave false (raw, false) = (raw, false) ∧ wave false (raw, true) = (raw, true) := by
  intro a b
  have yes : test (rule true false) raw = true := by rw [number_rule, number_test]; exact one
  exact ⟨rfl, rfl, Prod.ext rfl (text_fails raw), Prod.ext rfl yes,
    (two_fixed_iff false raw).mpr ⟨rfl, one⟩⟩

theorem oscillates :
    let a := initial true (some (.string "1"))
    a.2 = false ∧ reading (rule true a.2) a.1 = some (.number 1) ∧
    reading (rule true (wave true a).2) (wave true a).1 = some (.string "1") ∧
    Diverges (run true a) ∧ ∀ n, run true a (n+2) = run true a n := by
  intro a
  have d := (classify true a).1.mpr ⟨rfl, rfl⟩
  exact ⟨rfl, rfl, rfl, d, (classify true a).2.1 d⟩

theorem settles :
    let b := initial true (some (.string "2"))
    reading (rule true b.2) b.1 = some (.number 2) ∧ wave true b = b :=
  ⟨rfl, rfl⟩

-- Two reachable fixed points on identical storage. In the second run
-- the incoming string is first read through the previous number arm.
theorem history :
    let raw := some (Value.string (Number := Nat) "1")
    let c := initial false raw
    let before := initial false (some (.number 1))
    let d := write false before raw
    wave false before = before ∧ wave false c = c ∧ wave false d = d ∧
    c.1 = d.1 ∧ c.2 ≠ d.2 ∧
    reading (rule false c.2) c.1 = some (.string "1") ∧
    reading (rule false d.2) d.1 = some (.number 1) :=
  ⟨rfl, rfl, rfl, rfl, by decide, rfl, rfl⟩

#print axioms number_test
#print axioms text_fails
#print axioms number_rule
#print axioms divergence_iff
#print axioms two_fixed_iff
#print axioms unique
#print axioms reachable
#print axioms child
#print axioms stored
#print axioms fixed_iff
#print axioms classify
#print axioms oscillates
#print axioms settles
#print axioms history

private def showRaw : Raw → String
  | some (.number n) => toString n
  | some (.string s) => reprStr s
  | _ => "undefined"

#eval IO.println <| Id.run do
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let cases := [("A", true, initial true (some (.string "1")), 4),
    ("B", true, initial true (some (.string "2")), 1),
    ("C", false, initial false (some (.string "1")), 1),
    ("D before", false, initial false (some (.number 1)), 1),
    ("D", false, write false (initial false (some (.number 1))) (some (.string "1")), 1)]
  let head := ["case", "wave", "stored x", "arm", "read x", "next test", "fixed"]
  let mut table := [row head, row (head.map fun _ => "---")]
  for (label, t, s, count) in cases do
    for n in [:count] do
      let a := run t s n
      let next := wave t a
      table := table ++ [row [label, toString n, showRaw a.1, if a.2 then "then" else "else",
        showRaw (reading (rule t a.2) a.1), toString next.2, toString (a.2 == next.2)]]
  return String.intercalate "\n" table

end Checks.Scenes.TypeFeedback
