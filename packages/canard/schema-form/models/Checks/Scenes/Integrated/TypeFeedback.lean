import Checks.Scenes.TypeFeedback
import Checks.Recurrence.Integrated.Observation

open Wave.StepWave

namespace Checks.Scenes.TypeFeedback.Unified

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence.Settlement Checks.Recurrence

def spec (t : Bool) : Integrated.Spec Nat Bool Empty Empty where
  keys := ["x"]
  initialRule _ := Checks.Schema.Field.numeric.select base
  resolve f := match f "x" with
    | some (.number n) => n == 1
    | _ => false
  rule b _ := TypeFeedback.rule t b
  live _ _ := true
  fallback _ _ := none
  formula _ _ := none
  expr _ i := nomatch i
  handler _ _ := none
  body _ i := nomatch i

abbrev Full := Integrated.State Nat Bool Empty Empty
def project (s : Full) : State := (s.raw.read "x", s.shape)

theorem start (t : Bool) (input : Fields Nat) :
    project (Integrated.initial (spec t) input) = initial t (input.read "x") := by
  have h : (Integrated.initial (spec t) input).shape =
      test (Checks.Schema.Field.numeric.select base) (input.read "x") := by
    rw [test, child]
    rfl
  unfold project
  rw [Integrated.initial_at, h]
  rfl

theorem replace (t : Bool) (s : Full) (input : Fields Nat) :
    project (Integrated.edit (spec t) s input) = write t (project s) (input.read "x") := by
  apply Prod.ext
  · change (Integrated.external _ _ _ _ _ _ _).raw.read "x" = _
    rw [Integrated.external_at _ _ _ _ _ _ _ _ (by simp [spec])]
    rfl
  · simp only [write, test, child, project]
    rfl

theorem step (t : Bool) (s : Full) :
    project (Integrated.wave (spec t) s) = wave t (project s) := by
  have same : Integrated.proposal (spec t) s = s.raw := rfl
  unfold Integrated.wave project
  rw [same, Integrated.continuing _ _ _ _ rfl, AfterWrite.Mask.self]
  simp only [wave, write, test, child, Integrated.finish, AfterWrite.Mask.self]
  rfl

theorem all_steps (t : Bool) (s : Full) (n : Nat) :
    project (Integrated.run (spec t) s n) = run t (project s) n := by
  induction n with
  | zero => rfl
  | succ n ih => rw [Integrated.run, step, ih, run]

theorem observations (t : Bool) (a b : Full) :
    Integrated.observation (spec t) a = Integrated.observation (spec t) b ↔
      a.shape = b.shape := by
  have f (s : Full) : Integrated.seenF (spec t) s = fun _ => none := by
    funext k
    unfold Integrated.seenF Integrated.formula
    split <;> rfl
  have h (s : Full) : Integrated.seenH (spec t) s = fun _ => none := by
    funext k
    unfold Integrated.seenH Integrated.handler
    split <;> rfl
  simp [Integrated.observation, f, h]

-- The result holds even with arbitrary initial protection.
theorem classification (t : Bool) (s : Full) :
    Diverges (fun n => Integrated.run (spec t) s n) ↔
      t = true ∧ Field.read Checks.Schema.Field.numeric (s.raw.read "x") = some (.number 1) := by
  rw [Integrated.divergence, ← divergence_iff t _ s.shape]
  unfold Diverges
  apply forall_congr'
  intro n
  apply not_congr
  rw [observations]
  change ((project (Integrated.run (spec t) s (n+1))).2 =
    (project (Integrated.run (spec t) s n)).2) ↔ run t (project s) (n+1) = run t (project s) n
  rw [all_steps, all_steps]
  exact ⟨fun h => Prod.ext rfl h, congrArg Prod.snd⟩

#print axioms start
#print axioms replace
#print axioms step
#print axioms all_steps
#print axioms observations
#print axioms classification

private def display : Raw → String
  | some (.number n) => toString n
  | some (.string s) => reprStr s
  | _ => "undefined"

#eval IO.println <| Id.run do
  let init := fun t v => Integrated.initial (spec t) (Object.empty.write "x" (some v))
  let prev := init false (.number 1)
  let input := some (Value.string (Number := Nat) "1")
  let cases := [("A", true, initial true input, init true (.string "1"), 4),
    ("B", true, initial true (some (.string "2")), init true (.string "2"), 1),
    ("C", false, initial false input, init false (.string "1"), 1),
    ("D before", false, initial false (some (.number 1)), prev, 1),
    ("D", false, write false (initial false (some (.number 1))) input,
      Integrated.edit (spec false) prev (prev.raw.write "x" input), 1)]
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let head := ["case", "wave", "old read", "integrated read", "old fixed", "integrated fixed"]
  let mut lines := [row head, row (head.map fun _ => "---")]
  for (label, t, a, b, limit) in cases do
    for n in [:limit] do
      let x := run t a n
      let y := Integrated.run (spec t) b n
      lines := lines ++ [row [label, toString n, display (reading (rule t x.2) x.1),
        display (Integrated.read (spec t) y.shape y.raw "x"), toString (x.2 == (wave t x).2),
        toString (Integrated.stable (spec t) y)]]
  return String.intercalate "\n" lines

end Checks.Scenes.TypeFeedback.Unified
