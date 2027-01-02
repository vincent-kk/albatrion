import Checks.Recurrence.Fragments.Inject.Laws
import Wave.Recurrence.Settlement.Laws
import Wave.StepWave.Bounded
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.Damped

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Wave.Recurrence.Inject

private def center := "center"
private def x := "x"
private def y := "y"
private def copy : Unary Nat (Option Nat) := ⟨y, id⟩

-- Reflect half the distance across c, rounding the distance down.
-- Natural subtraction clamps a result below zero to zero.
private def reflect (c v : Nat) :=
  if v ≤ c then c + (c - v) / 2 else c - (v - c) / 2

private def graph : Schema Nat where
  derived := { rule := Checks.Schema.Field.numeric
               formulas := Object.empty.write x (some copy.asFormula) }
  handler := ⟨x, fun value root =>
    match value, root center with
    | some v, some c => Object.empty.write y (some (some (.number (reflect c v))))
    | _, _ => Object.empty⟩

#guard (include_str "Damped.js") == String.intercalate "\n" [
  "const schema = {",
  "  type: 'object',",
  "  properties: {",
  "    " ++ center ++ ": { type: 'number' },",
  "    " ++ graph.handler.source ++ ": {",
  "      type: 'number',",
  "      controls: {",
  "        derived: '../" ++ copy.source ++ "',",
  "        inject: (value, ctx) => {",
  "          const c = ctx.rootValue." ++ center,
  "          if (value === undefined || c === undefined) return",
  "          return { '../" ++ y ++ "': Math.max(0, c + Math.trunc((c - value) / 2)) }",
  "        }",
  "      }",
  "    },",
  "    " ++ y ++ ": { type: 'number' }",
  "  }",
  "}", ""]

private def load (c a b : Nat) := initial
  (((Object.empty.write center (some (Input.number c))).write x (some (.number a))).write
    y (some (.number b)))

-- Current x and y are a and b. The handler last saw p and the formula saw q.
private def pair (c p q a b : Nat) : State Nat :=
  ⟨⟨(load c a b).core.fields, Derived.watch graph.derived (load c p q).core.fields⟩, some (some p)⟩

private def change (s : State Nat) (key : String) (n : Nat) :=
  {s with core := Derived.setValue s.core key (.number n)}

private def base (u : Nat) := step graph (load u u u)
private def tune (u c : Nat) := change (base u) center c
private def edit (u c v : Nat) := change (tune u c) y v

theorem fixedPair (c p q a b : Nat) :
    step graph (pair c p q a b) = pair c p q a b ↔ p = a ∧ q = b := by
  rw [fixed_iff, Derived.fixed_iff]
  constructor
  · rintro ⟨last, prev⟩
    have h := congrArg (fun o => o.read x) last
    change some [some b] = some [some q] at h
    change some (some p) = some (some a) at prev
    simp at h prev
    exact ⟨prev, h.symm⟩
  · rintro ⟨rfl, rfl⟩
    exact ⟨rfl, rfl⟩

private theorem ext (s : State Nat) (c p q a b : Nat)
    (fields : ∀ j, s.core.fields.read j = (load c a b).core.fields.read j)
    (last : s.core.last = Derived.watch graph.derived (load c p q).core.fields)
    (prev : s.previous = some (some p)) : s = pair c p q a b := by
  obtain ⟨⟨_, _⟩, _⟩ := s
  simp only [pair, State.mk.injEq, Derived.State.mk.injEq]
  exact ⟨⟨Object.ext fields, last⟩, prev⟩

private theorem outside (c a b : Nat) {j : String}
    (hc : j ≠ center) (hx : j ≠ x) (hy : j ≠ y) :
    (load c a b).core.fields.read j = none := by
  simp [load, initial, Derived.initial, Input.read_overwrite_object,
    Object.read_write_at, hc, hx, hy]

theorem initialized (u : Nat) :
    base u = pair u u u u u ∧ base u ≠ load u u u ∧ step graph (base u) = base u := by
  have eq : base u = pair u u u u u := by
    refine ext _ _ _ _ _ _ ?_ rfl rfl
    intro j
    rw [base, step, Object.read_overlay, Derived.read_step]
    have quiet : Derived.request graph.derived (load u u u).core j = none := by
      by_cases h : j = x
      · subst j; rfl
      simp [Derived.request, graph, Object.read_write_at, h]
    rw [quiet]
    change ((Object.empty.write y (some (some (.number (reflect u u))))).read j).getD
      ((load u u u).core.fields.read j) = _
    by_cases h : j = y
    · subst j
      simp only [Object.read_write, Option.getD_some]
      rw [show reflect u u = u by simp [reflect]]
      rfl
    simp [Object.read_write_at, h]
  refine ⟨eq, ?_, ?_⟩
  · intro h
    have prev := congrArg State.previous h
    change some (some u) = (none : Option (Option Nat)) at prev
    cases prev
  · rw [eq, fixedPair]
    exact ⟨rfl, rfl⟩

theorem rootOnly (u c : Nat) :
    tune u c = pair c u u u u ∧ fires graph (tune u c) = false ∧
    step graph (tune u c) = tune u c := by
  have eq : tune u c = pair c u u u u := by
    rw [tune, (initialized u).1]
    refine ext _ _ _ _ _ _ ?_ ?_ rfl
    · intro j
      by_cases hc : j = center
      · subst j; rfl
      by_cases hx : j = x
      · subst j; rfl
      by_cases hy : j = y
      · subst j; rfl
      simp only [change, Derived.setValue, pair, Object.read_write_of_ne _ _ _ hc,
        outside _ _ _ hc hx hy]
    · apply Object.ext
      intro j
      apply Derived.same_subscription
      intro expr h key mem
      by_cases hj : j = x
      · subst j
        simp [graph] at h
        subst expr
        simp [Unary.asFormula, copy] at mem
        subst key
        rfl
      simp [graph, Object.read_write_at, hj] at h
  refine ⟨eq, ?_, ?_⟩
  · rw [eq]
    change decide (some (some u) ≠ some (some u)) = false
    simp
  · rw [eq, fixedPair]
    exact ⟨rfl, rfl⟩

theorem reached (u c v : Nat) : edit u c v = pair c u u u v := by
  rw [edit, (rootOnly u c).1]
  refine ext _ _ _ _ _ _ ?_ rfl rfl
  intro j
  by_cases hc : j = center
  · subst j; rfl
  by_cases hx : j = x
  · subst j; rfl
  by_cases hy : j = y
  · subst j; rfl
  simp only [change, Derived.setValue, pair, Object.read_write_of_ne _ _ _ hy,
    outside _ _ _ hc hx hy]

#print axioms initialized
#print axioms rootOnly
#print axioms reached

theorem pairStep (c p q a b : Nat) :
    step graph (pair c p q a b) =
      pair c a b (if q = b then a else b) (if p = a then b else reflect c a) := by
  refine ext _ _ _ _ _ _ ?_ rfl rfl
  intro j
  rw [step, Object.read_overlay, Derived.read_step]
  have batch : writes graph (pair c p q a b) =
      if p = a then Object.empty else Object.empty.write y (some (some (.number (reflect c a)))) := by
    by_cases h : p = a
    · rw [ite_eq_left h, skip_unchanged _ _ (by subst p; rfl)]
    · rw [ite_eq_right h, fire_changed _ _
        (show some (some p) ≠ some (some a) by simp [h])]
      rfl
  rw [batch]
  by_cases hx : j = x
  · subst j
    have absent : (if p = a then Object.empty else
        Object.empty.write y (some (some (Value.number (reflect c a))))).read x = none := by
      split <;> rfl
    rw [absent, Option.getD_none]
    change ((answer copy.asFormula.eval (some [some q]) [some b]
      (some (.number a))).map (Option.map Value.number)).getD (some (.number a)) =
        some (.number (if q = b then a else b))
    by_cases h : q = b <;> simp [answer, h] <;> rfl
  have absent : Derived.request graph.derived (pair c p q a b).core j = none := by
    simp [Derived.request, graph, Object.read_write_at, hx]
  rw [absent, Option.getD_none]
  by_cases hy : j = y
  · subst j; split <;> rfl
  by_cases hc : j = center
  · subst j; split <;> rfl
  split <;> simp [pair, Object.read_write_at, hy, outside _ _ _ hc hx hy]

theorem roundTrip (u c v : Nat) (changed : u ≠ v) :
    step graph (pair c u u u v) = pair c u v v v ∧
    step graph (pair c u v v v) = pair c v v v (reflect c v) := by
  constructor <;> rw [pairStep] <;> simp [changed]

#print axioms fixedPair
#print axioms pairStep
#print axioms roundTrip

private def distance (c v : Nat) := (c - v) + (v - c)

theorem shrinks (c v : Nat) :
    reflect c v ≤ 2 * c ∧ (reflect c v = v ↔ v = c) ∧
    distance c (reflect c v) ≤ distance c v / 2 ∧
    (v ≤ 2 * c → distance c (reflect c v) = distance c v / 2) := by
  unfold reflect distance
  split <;> omega

-- A changed input first reaches x. The next injection reads the new x.
private theorem twoSteps (u c v n : Nat) (changed : u ≠ v) :
    run graph (pair c u u u v) (2 + n) =
      run graph (pair c v v v (reflect c v)) n := by
  induction n with
  | zero =>
    change step graph (step graph (pair c u u u v)) = _
    rw [(roundTrip u c v changed).1, (roundTrip u c v changed).2, run]
  | succ n ih =>
    rw [← Nat.add_assoc, run, ih, run]

private theorem still (u c n : Nat) :
    run graph (pair c u u u u) n = pair c u u u u := by
  induction n with
  | zero => rfl
  | succ n ih => rw [run, ih, fixedPair]; exact ⟨rfl, rfl⟩

/-- After a genuine edit, each two waves halve the distance. An extra
    round records the final observation. The interval avoids clipping. -/
theorem atRound (u c v n : Nat) (changed : u ≠ v) (inside : v ≤ 2 * c) :
    let t := run graph (pair c u u u v) (2 * (n + 1))
    step graph t = t ↔ distance c v < 2 ^ n := by
  induction n generalizing u v with
  | zero =>
    dsimp only
    rw [show 2 * (0 + 1) = 2 + 0 from rfl, twoSteps u c v _ changed, run, fixedPair]
    rw [and_iff_right rfl, eq_comm, (shrinks c v).2.1]
    unfold distance
    simp only [Nat.pow_zero]
    omega
  | succ n ih =>
    dsimp only
    rw [show 2 * (n + 1 + 1) = 2 + 2 * (n + 1) by omega, twoSteps u c v _ changed,
      Nat.pow_succ]
    obtain ⟨bound, same, _, half⟩ := shrinks c v
    by_cases eq : reflect c v = v
    · have h := same.mp eq
      rw [eq, still, fixedPair]
      unfold distance
      have pos := Nat.two_pow_pos n
      omega
    · have h := ih v (reflect c v) (Ne.symm eq) bound
      dsimp only at h
      rw [h, half inside]
      omega

/-- Clipping can shorten the run. After one round we are inside the interval. -/
theorem converges (u c v : Nat) : Settlement.Settles (run graph (edit u c v)) := by
  rw [reached]
  by_cases eq : u = v
  · subst v
    exact ⟨0, (fixedPair c u u u u).mpr ⟨rfl, rfl⟩⟩
  obtain ⟨bound, _, _, _⟩ := shrinks c v
  let n := distance c (reflect c v)
  refine ⟨2 + 2 * (n + 1), ?_⟩
  rw [run, twoSteps u c v _ eq]
  by_cases done : v = reflect c v
  · rw [← done, still, fixedPair]
    exact ⟨rfl, rfl⟩
  · exact (atRound v c _ n done bound).mpr Nat.lt_two_pow_self

#print axioms shrinks
#print axioms atRound
#print axioms converges

-- Reuse readings for the trace. The transition and the history are unchanged.
private def advance (s : State Nat) :=
  let t := step graph s
  let fields := [center, x, y].foldl (fun o key => o.write key (o.read key)) t.core.fields
  {t with core := {t.core with fields}}

private theorem advance_eq (s : State Nat) : advance s = step graph s := by
  simp [advance]

private def trace (s : State Nat) : Nat → State Nat
  | 0 => s
  | n + 1 => advance (trace s n)

theorem trace_eq (s : State Nat) (n : Nat) : trace s n = run graph s n := by
  induction n with
  | zero => rfl
  | succ n ih => rw [trace, advance_eq, ih, run]

#print axioms trace_eq

private def fixed (s : State Nat) :=
  decide (s.previous = some (reading graph s) ∧ s.core.last.read x = some [rootValue graph s y])

private def check (u c v budget : Nat) :=
  Wave.StepWave.Bounded.search advance fixed (edit u c v) budget

private theorem reachable (u c v n : Nat) :
    ∃ p q a b, run graph (edit u c v) n = pair c p q a b := by
  induction n with
  | zero => exact ⟨u, u, u, v, reached u c v⟩
  | succ n ih =>
    obtain ⟨p, q, a, b, eq⟩ := ih
    rw [run, eq, pairStep]
    exact ⟨_, _, _, _, rfl⟩

theorem exhausted (u c v limit : Nat) :
    check u c v limit = none ↔
      ∀ i ≤ limit, run graph (edit u c v) (i + 1) ≠ run graph (edit u c v) i := by
  have test (n : Nat) :
      fixed (run graph (edit u c v) n) = true ↔
        run graph (edit u c v) (n + 1) = run graph (edit u c v) n := by
    obtain ⟨p, q, a, b, eq⟩ := reachable u c v n
    rw [run, eq, fixedPair, fixed, decide_eq_true_eq]
    change (some (some p) = some (some a) ∧ some [some q] = some [some b]) ↔ _
    simp
  have h := Wave.StepWave.Bounded.exhausted_iff advance fixed (run graph (edit u c v))
    (fun i => advance_eq (run graph (edit u c v) i)) test 0 limit
  simp only [Nat.zero_add] at h
  exact h

/-- Every fixed finite budget misses a settling edit of this one schema. -/
theorem noUniformBudget (limit : Nat) :
    let c := 2 ^ limit
    check c c 0 limit = none ∧ Settlement.Settles (run graph (edit c c 0)) := by
  let c := 2 ^ limit
  have pos : 0 < c := Nat.two_pow_pos limit
  refine ⟨(exhausted c c 0 limit).mpr ?_, converges c c 0⟩
  intro i early same
  let s := run graph (edit c c 0)
  have later (j : Nat) (h : i ≤ j) : s (j + 1) = s j := by
    obtain ⟨k, rfl⟩ := Nat.exists_eq_add_of_le h
    have stable := Settlement.stays s (fun t => step graph t) (fun _ => rfl) same k
    change step graph (s (i + k)) = s (i + k)
    rw [stable]
    exact same
  have late := later (2 * (limit + 1)) (by omega)
  unfold s at late
  rw [run, reached] at late
  have impossible := (atRound c c 0 limit (by omega) (by omega)).mp late
  simp [distance, c] at impossible

-- Check the exact boundary with the executable guard.
#guard (check 4 8 16 9).isNone
#guard (check 4 8 16 10).isSome

theorem firstFixed :
    (∀ i ≤ 9, run graph (edit 4 8 16) (i + 1) ≠ run graph (edit 4 8 16) i) ∧
    step graph (run graph (edit 4 8 16) 10) = run graph (edit 4 8 16) 10 := by
  refine ⟨(exhausted 4 8 16 9).mp ?_, ?_⟩
  · rfl
  · rw [reached]
    exact (atRound 4 8 16 4 (by decide) (by decide)).mpr (by decide)

#print axioms exhausted
#print axioms noUniformBudget
#print axioms firstFixed

private def num (v : Option Nat) := (v.map toString).getD "undefined"

private def row (label : String) (n : Nat) (s : State Nat) :=
  let read := fun k => num (rootValue graph s k)
  let lastX := (s.previous.map num).getD "-"
  let lastY := ((s.core.last.read x).map fun args => num args.head?.join).getD "-"
  let showWrite := fun (v : Option (Option (Value Nat))) =>
    (v.map fun raw => num (numericReading graph.derived.rule raw)).getD "-"
  "| " ++ String.intercalate " | " [label, toString n, read center, read x, read y, lastX, lastY,
    showWrite (Derived.request graph.derived s.core x), showWrite ((writes graph s).read y)] ++ " |"

#eval IO.println (String.intercalate "\n" (
  ["| input | wave | center | x | y | last x | last y | derived x | inject y |",
   "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
   row "initial" 0 (load 4 4 4), row "" 1 (base 4), row "center.setValue(8)" 0 (tune 4 8)] ++
  (List.range 11).map fun n =>
    row (if n = 0 then "y.setValue(16)" else "") n (trace (edit 4 8 16) n)))

end Checks.Scenes.Damped
