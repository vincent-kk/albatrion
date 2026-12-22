import Checks.Recurrence.AfterWrite.Snapshots
import Checks.Schema.Field

namespace Checks.Scenes.StageReturn

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity
open Checks.Recurrence.AfterWrite

private def stage := "stage"
private def count := "count"
private def bonus := "bonus"
private def stopAt := 4
private def fallback := 5
private def offer := 8

private def inject : Inject.Handler Nat :=
  ⟨stage, fun value _ =>
    let next := value.getD 0 + 1
    if next > stopAt then Object.empty
    else ((Object.empty.write stage (some (some (.number next)))).write
      count (some (some (.number (2 * next))))).write bonus (some (some (.number offer)))⟩

private def countGate : Unary Nat Bool :=
  ⟨stage, fun v => decide (v.getD 0 > 0) && decide (v ≠ some 3)⟩

private def bonusGate : Unary Nat Bool := ⟨stage, fun v => decide (v.getD 0 ≥ 2)⟩

def g : Schema Nat :=
  ⟨Checks.Schema.Field.numeric,
    (Object.empty.write count (some countGate)).write bonus (some bonusGate),
    Object.empty, [inject]⟩

def defaults : Fields Nat := Object.empty.write bonus (some (.number fallback))

#guard (include_str "StageReturn.js") == String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    " ++ stage ++ ": {",
  "      type: 'number',",
  "      controls: {",
  "        inject: value => {",
  "          const next = (value ?? 0) + 1",
  "          if (next > " ++ toString stopAt ++ ") return",
  "          return { '../" ++ stage ++ "': next, '../" ++ count ++
    "': 2 * next, '../" ++ bonus ++ "': " ++ toString offer ++ " }",
  "        }",
  "      }",
  "    },",
  "    " ++ count ++ ": { type: 'number', controls: { active: '../" ++ countGate.source ++
    " > 0 && ../" ++ countGate.source ++ " !== 3' } },",
  "    " ++ bonus ++ ": { type: 'number', default: " ++ toString fallback ++
    ", controls: { active: '../" ++ bonusGate.source ++ " >= 2' } }",
  "  }",
  "}", ""]

abbrev X := State g × Fields Nat

def start (seed : Option Nat) : X :=
  (initial g (Object.empty.write count (seed.map Input.number)), Object.empty)

abbrev next := Transition.wave (g := g) defaults
def raw (x : X) (k : String) := x.1.data.core.fields.read k
def cell (x : X) := (current g x.1).derived.read x.1.data.core.fields
def on (x : X) := active g.gates x.1.flags
def prev (x : X) := x.1.data.previous
def request (x : X) (k : String) :=
  (Inject.Ordered.batches (current g x.1) x.1.data).head?.bind (·.read k)

-- Each row is a projection of the common wave. No scene-specific transitions.
variable (seed : Option Nat)
def run : Nat → X
  | 0 => start seed
  | i + 1 => next (run i)

-- Cache the relevant projections for reduction. Replacing them by their own
-- readings leaves the entire pair unchanged, including any unlisted key.
abbrev V := Option (Value Nat)
abbrev Row := V × V × V × Bool × Bool × V × V × V × List (Option Nat)
def snapshot (x : X) : Row :=
  (raw x stage, raw x count, raw x bonus, on x count, on x bonus,
    x.2.read stage, x.2.read count, x.2.read bonus, prev x)

private def cache (x : X) (r : Row) : X :=
  let (a, b, c, u, v, p, q, w, last) := r
  let fields := ((x.1.data.core.fields.write stage a).write count b).write bonus c
  let held := ((x.2.write stage p).write count q).write bonus w
  let flags : Flags g.gates := fun k _ => if k = count then u else v
  (⟨⟨{x.1.data.core with fields}, last⟩, flags⟩, held)

private theorem keys (k : String) (h : g.gates.has k = true) : k = count ∨ k = bonus := by
  by_cases c : k = count
  · exact Or.inl c
  by_cases b : k = bonus
  · exact Or.inr b
  have bound : g.gates.read k = some (g.gates.value k h) := by simp [Object.read, h]
  simp [g, Object.read_write_at, c, b] at bound

private theorem cache_eq (x : X) : cache x (snapshot x) = x := by
  have flags : (fun k (_ : g.gates.has k = true) =>
      if k = count then on x count else on x bonus) = x.1.flags := by
    funext k h
    rcases keys k h with rfl | rfl
    · exact active_at g.gates x.1.flags count h
    · exact active_at g.gates x.1.flags bonus h
  simp only [cache, snapshot, raw, prev, Object.write_read, flags]

private def num (n : Nat) : V := some (.number n)
private def init := seed.map Value.number

theorem first : snapshot (run seed 1) =
    (num 1, init seed <|> num 2, none, true, false, none, init seed, none, [none]) := by
  cases seed <;> rfl

theorem second : snapshot (run seed 2) =
    (num 2, init seed <|> num 4, num 5, true, true, none, init seed, num 5, [some 1]) := by
  rw [run, ← cache_eq (run seed 1), first]
  cases seed <;> rfl

theorem third : snapshot (run seed 3) =
    (num 3, num (seed.getD 6), num 5, false, true, none, none, num 5, [some 2]) := by
  rw [run, ← cache_eq (run seed 2), second]
  cases seed <;> rfl

private theorem restore (x : X) (n : Nat) :
    snapshot (next (cache x (num 3, num n, num 5, false, true, none, none, num 5, [some 2]))) =
      (num 4, num n, num 5, true, true, none, num n, num 5, [some 3]) := by
  let s := cache x (num 3, num n, num 5, false, true, none, none, num 5, [some 2])
  have back : on (next s) count = true := rfl
  have off : on s count = false := rfl
  have keep := Transition.preserved defaults s count (.number n) (n := n) rfl rfl
    (fun on => by rw [show active g.gates s.1.flags count = false from off] at on; contradiction)
  have rawCount : raw (next s) count = num n := keep.1
  have held : (next s).2.read count = num n := keep.2 back
  change snapshot (next s) = _
  unfold snapshot
  rw [rawCount, held, back]
  rfl

theorem fourth : snapshot (run seed 4) =
    (num 4, num (seed.getD 6), num 5, true, true, none, num (seed.getD 6), num 5, [some 3]) := by
  rw [run, ← cache_eq (run seed 3), third]
  exact restore _ _

theorem fifth : snapshot (run seed 5) =
    (num 4, num (seed.getD 6), num 5, true, true, none, num (seed.getD 6), num 5, [some 4]) := by
  rw [run, ← cache_eq (run seed 4), fourth]
  rfl

theorem overlaps :
    request (start seed) bonus = some (num 8) ∧ raw (run seed 1) bonus = none ∧
    (run seed 2).2.read count = init seed ∧ (run seed 2).2.read bonus = num 5 := by
  refine ⟨rfl, ?_, ?_⟩
  · rw [← cache_eq (run seed 1), first]
    rfl
  · rw [← cache_eq (run seed 2), second]
    cases seed <;> exact ⟨rfl, rfl⟩

theorem roundTrip :
    request (run seed 2) count = some (num 6) ∧ cell (run seed 3) count = none ∧
    raw (run seed 3) count = (init seed <|> num 6) ∧ (run seed 3).2.read count = none ∧
    request (run seed 3) count = some (num 8) ∧
    (run seed 4).2.read count = (init seed <|> num 6) ∧
    cell (run seed 4) count = (seed <|> some 6) := by
  rw [← cache_eq (run seed 2), second, ← cache_eq (run seed 3), third,
    ← cache_eq (run seed 4), fourth]
  cases seed <;> exact ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

theorem settledValues :
    cell (run seed 5) count = (seed <|> some 6) ∧ cell (run seed 5) bonus = some 5 := by
  rw [← cache_eq (run seed 5), fifth]
  cases seed <;> exact ⟨rfl, rfl⟩

-- Even when stage stays at four, its first observation has yet to be recorded.
private theorem previous :
    prev (run seed 0) = [] ∧ prev (run seed 1) = [none] ∧
    prev (run seed 2) = [some 1] ∧ prev (run seed 3) = [some 2] ∧
    prev (run seed 4) = [some 3] ∧ prev (run seed 5) = [some 4] := by
  rw [← cache_eq (run seed 1), first, ← cache_eq (run seed 2), second,
      ← cache_eq (run seed 3), third, ← cache_eq (run seed 4), fourth,
      ← cache_eq (run seed 5), fifth]
  exact ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

-- The flags and observed stage agree at 4 and 5, although the recorded
-- stage is still different. The common criterion settles the later state.
private theorem seen (x : X) (n p : Nat)
    (row : snapshot x =
      (num 4, num n, num 5, true, true, none, num n, num 5, [some p])) :
    let c := current g x.1
    let data := First.view x.2 x.1.data
    (x.1.flags, Derived.watch c.derived data.core.fields, Inject.Ordered.observations c data) =
      ((fun _ _ => true), Object.empty, [some 4]) := by
  rw [← cache_eq x, row]
  refine Prod.ext ?_ (Prod.ext ?_ rfl)
  · funext k h
    change (if k = count then true else true) = true
    split <;> rfl
  · apply Object.ext
    intro k
    exact Eq.trans (b := none) rfl rfl

private theorem stable : run seed 6 = run seed 5 :=
  (Snapshots.settlement_by_observation defaults (run seed) (fun _ => rfl)).1 4
    ((seen _ _ _ (fifth seed)).trans (seen _ _ _ (fourth seed)).symm)

theorem release : step g (run seed 5).1 = (run seed 5).1 :=
  (Transition.after_wave defaults (run seed 4)).mp (stable seed)

theorem firstFixed :
    (∀ i, i < 5 → run seed (i + 1) ≠ run seed i) ∧ run seed 6 = run seed 5 := by
  constructor
  · intro i early eq
    have same := congrArg prev eq
    obtain ⟨a, b, c, d, e, f⟩ := previous seed
    match i with
    | 0 | 1 | 2 | 3 | 4 => simp only [a, b, c, d, e, f, Nat.reduceAdd] at same; contradiction
    | _ + 5 => omega
  · exact stable seed

#print axioms cache_eq
#print axioms first
#print axioms second
#print axioms third
#print axioms fourth
#print axioms fifth
#print axioms overlaps
#print axioms roundTrip
#print axioms settledValues
#print axioms seen
#print axioms stable
#print axioms release
#print axioms firstFixed

-- Change only the hidden bonus. Keep the first count and its protection.
private def earlyBonus (x : X) (v : V) : X :=
  ({x.1 with data.core.fields := x.1.data.core.fields.write bonus v}, x.2)

private def premature :=
  earlyBonus (run seed 1) ((step g (start seed).1).data.core.fields.read bonus)

theorem skipFreeze :
    raw (premature seed) bonus = num 8 ∧ cell (next (premature seed)) bonus = some 8 ∧
    cell (run seed 2) bonus = some 5 := by
  have stored : raw (premature seed) bonus = num 8 := rfl
  have off : active g.gates (premature seed).1.flags bonus = false := by
    unfold premature
    rw [← cache_eq (run seed 1), first]
    rfl
  have back : on (next (premature seed)) bonus = true := by
    unfold premature
    rw [← cache_eq (run seed 1), first]
    rfl
  have keep := Transition.preserved defaults (premature seed) bonus (.number 8) (n := 8)
    rfl stored (fun h => by rw [off] at h; contradiction)
  refine ⟨stored, ?_, ?_⟩
  · change observedNumber g.rule (on (next (premature seed)) bonus)
      ((next (premature seed)).1.data.core.fields.read bonus) = _
    rw [back, keep.1]
    rfl
  · rw [← cache_eq (run seed 2), second]
    rfl

theorem dropProtection :
    let x := run seed 2
    let unprotected := next (x.1, Object.empty)
    raw unprotected count = num 6 ∧ raw unprotected bonus = num 8 ∧
    raw (run seed 3) count = num (seed.getD 6) ∧ raw (run seed 3) bonus = num 5 := by
  dsimp only
  rw [← cache_eq (run seed 2), second, ← cache_eq (run seed 3), third]
  cases seed <;> exact ⟨rfl, rfl, rfl, rfl⟩

#print axioms skipFreeze
#print axioms dropProtection

def cached : Nat → X
  | 0 => start seed
  | i + 1 =>
    let y := next (cached i)
    cache y (snapshot y)

theorem cached_eq (i : Nat) : cached seed i = run seed i := by
  induction i with
  | zero => rfl
  | succ i ih => rw [cached, cache_eq, ih, run]

#print axioms cached_eq

private def display (x : Option Nat) := (x.map toString).getD "undefined"
private def showRaw (v : V) := display (numericReading g.rule v)
private def line (cells : List String) := "| " ++ String.intercalate " | " cells ++ " |"

private def row (i : Nat) :=
  let x := cached seed i
  let last := (x.1.data.previous.head?.map display).getD "-"
  let called := Inject.fires ⟨(current g x.1).derived, inject⟩
    ⟨x.1.data.core, x.1.data.previous.head?⟩
  let write := fun k => ((request x k).map showRaw).getD "-"
  let held := fun k => if x.2.has k then showRaw (x.2.read k) else "-"
  line [if i = 0 then display seed else "", toString i, display (cell x stage), last,
    toString called, showRaw (raw x count), display (cell x count), held count,
    display (cell x bonus), held bonus, write stage, write count, write bonus]

#eval IO.println (
  let header := ["initial", "wave", "stage", "last", "called", "stored count", "count",
    "held count", "bonus", "held bonus", "→ stage", "→ count", "→ bonus"]
  String.intercalate "\n" ([line header, line (header.map fun _ => "---")] ++
    (List.range 6).map (row (some 7)) ++ (List.range 6).map (row none)))

private def compareRow :=
  let early := premature seed
  let x := cached seed 2
  let dropped := next (x.1, Object.empty)
  let kept := cached seed 3
  line [display seed, display (cell (next early) bonus), display (cell x bonus),
    showRaw (raw dropped count), showRaw (raw kept count),
    showRaw (raw dropped bonus), showRaw (raw kept bonus)]

#eval IO.println (String.intercalate "\n" [
  "| initial | S2 bonus if S0 write kept | S2 bonus | S3 count if released | S3 count stored | S3 bonus if released | S3 bonus |",
  "| --- | --- | --- | --- | --- | --- | --- |", compareRow (some 7), compareRow none])

end Checks.Scenes.StageReturn
