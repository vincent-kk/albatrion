import Checks.Recurrence.TwoChoices
import Checks.Recurrence.Fragments.Request
import Checks.Recurrence.FiniteTail

namespace Checks.Recurrence.AfterWrite.Choice

open Wave.Algebra Wave.Recurrence Wave.Recurrence.Settlement

variable {N : Type}

section
variable {I : Type} [DecidableEq I] (pick : Option N → I) (value : I → Option N)

section
variable {A : Type} [DecidableEq A] (eval : I × A → Option N)
  (args : I → A) (b : I) (target : Option N)

-- Dropping the old arguments changes the request exactly when the
-- declaration continues but its inputs have changed, even on a deletion.
theorem dropping_iff (prior : Option (I × A)) :
    answer eval prior (b, args b) (target.map Value.number) ≠
      answer (fun i => eval (i, args i)) (prior.map Prod.fst) b (target.map Value.number) ↔
    ∃ a, prior = some (b, a) ∧ a ≠ args b := by
  rcases prior with _ | ⟨i, a⟩
  · simp [answer]
  · by_cases same : i = b
    · subst i
      by_cases unchanged : a = args b <;> simp [answer, unchanged]
    · simp [answer, same]

-- With fixed inputs per declaration the complete observation can be
-- recovered from the previous choice. This also covers empty tuples.
theorem fixed_arguments (prior : Option I) :
    let record := fun i => (i, args i)
    let old := prior.map record
    answer eval old (record b) (target.map Value.number) =
      answer (eval ∘ record) prior b (target.map Value.number) ∧
    old.map Prod.fst = prior ∧ (old = some (record b) ↔ prior = some b) := by
  rcases prior with _ | i
  · simp [answer, Function.comp]
  · by_cases h : i = b <;> simp [answer, h, Function.comp]

end

-- The current choice is determined by the fields. Even when the requested
-- value is already present, a change of declaration changes the observation.
theorem fixed_iff (s : Option N × Option I) :
    let advance := fun s : Option N × Option I =>
      let b := pick s.1
      let request := answer value s.2 b (s.1.map Value.number)
      (request.getD s.1, some b)
    advance s = s ↔ s.2 = some (pick s.1) := by
  intro advance
  constructor
  · intro eq
    exact (congrArg Prod.snd eq).symm
  · intro same
    apply Prod.ext <;> simp [advance, answer, same]

-- With an external selector held fixed throughout settlement, even a
-- manual edit needs at most one transition. Returning is a fresh change.
theorem external {A : Type} [DecidableEq A] (eval : A → Option N) (b c : A)
    (s : Option N × Option A) :
    let applyChoice := fun i (t : Option N × Option A) =>
      let request := answer eval t.2 i (t.1.map Value.number)
      (request.getD t.1, some i)
    let next := applyChoice b s
    applyChoice b next = next ∧
    (s.2 = some b → next = s) ∧
    (c ≠ b → s.2 = some c → next = (eval b, some b)) ∧
    (c ≠ b → applyChoice c next = (eval c, some c)) := by
  intro applyChoice next
  refine ⟨?_, ?_, ?_, ?_⟩
  · simp [next, applyChoice, answer]
  · intro same
    apply Prod.ext <;> simp [next, applyChoice, answer, same]
  · intro diff same
    simp [next, applyChoice, answer, same, diff]
  · intro diff
    simp [next, applyChoice, answer, Ne.symm diff]

-- The same schema may settle on a populated input. The first observation
-- records the declaration but does not replace the readable value.
theorem populated (x : N) :
    let advance := fun s : Option N × Option I =>
      let b := pick s.1
      let request := answer value s.2 b (s.1.map Value.number)
      (request.getD s.1, some b)
    let s := (some x, (none : Option I))
    advance s ≠ s ∧ advance s = (some x, some (pick (some x))) ∧
    advance (advance s) = advance s := by
  simp [answer]

#print axioms populated

-- The first transition either leaves the field fixed for the next wave
-- or stores a value together with the declaration that requested it.
-- Each such pair maps to another such pair, even on an explicit clear.
theorem finite_choices (initial : Option N × Option I) (pool : List I)
    (covers : ∀ x, pick x ∈ pool) :
    let advance := fun s : Option N × Option I =>
      let b := pick s.1
      let request := answer value s.2 b (s.1.map Value.number)
      (request.getD s.1, some b)
    let states := fun n : Nat => Nat.rec (motive := fun _ => Option N × Option I)
      initial (fun _ => advance) n
    states (pool.length + 1) = states pool.length ∨
    (Diverges states ∧ ∃ start period, 0 < start ∧ 1 < period ∧
      start + period ≤ pool.length + 1 ∧
      ∀ n, states (start + n + period) = states (start + n)) := by
  intro advance states
  let pair := fun i => (value i, some i)
  have step : ∀ n, states (n + 1) = advance (states n) := fun _ => rfl
  have move (i : I) : advance (pair i) = pair (pick (value i)) := by
    by_cases h : i = pick (value i)
    · change advance (pair i) = pair (pick (value i))
      rw [← h]
      exact (fixed_iff pick value (pair i)).mpr (congrArg some h)
    · simp [advance, pair, answer, h]
  have first : states 2 = states 1 ∨ states 1 = pair (pick initial.1) := by
    cases request : answer value initial.2 (pick initial.1) (initial.1.map Value.number) with
    | none =>
      left
      apply (fixed_iff pick value (states 1)).mpr
      change some (pick initial.1) = some (pick ((answer value initial.2 (pick initial.1)
        (initial.1.map Value.number)).getD initial.1))
      rw [request]
      rfl
    | some x =>
      right
      have eq : x = value (pick initial.1) := by
        unfold answer at request
        split at request
        · contradiction
        · split at request
          · exact (Option.some.inj request).symm
          · contradiction
      change ((answer value initial.2 (pick initial.1) (initial.1.map Value.number)).getD
        initial.1, some (pick initial.1)) = _
      rw [request, eq]
      rfl
  rcases first with fixed | start
  · have pos : 1 ≤ pool.length := List.length_pos_of_mem (covers none)
    obtain ⟨k, eq⟩ := Nat.exists_eq_add_of_le pos
    left
    rw [eq, step, stays states advance step (n := 1) fixed k]
    exact fixed
  · have inside (n : Nat) : states (n + 1) ∈ pool.map pair := by
      induction n with
      | zero => exact List.mem_map.mpr ⟨_, covers initial.1, start.symm⟩
      | succ n ih =>
        obtain ⟨i, _, h⟩ := List.mem_map.mp ih
        rw [step (n+1), ← h, move]
        exact List.mem_map.mpr ⟨_, covers _, rfl⟩
    simpa only [List.length_map] using FiniteTail.bound states advance step (pool.map pair) inside

#print axioms finite_choices

end

variable (pick : Option N → Bool) (value : Bool → Option N)

-- From an empty target the first call creates one of two possible pairs.
-- The selector's two answers at the written values determine the entire tail.
theorem from_empty :
    let advance := fun s : Option N × Option Bool =>
      let b := pick s.1
      let request := answer value s.2 b (s.1.map Value.number)
      (request.getD s.1, some b)
    let states := fun n : Nat => Nat.rec (motive := fun _ => Option N × Option Bool)
      (none, none) (fun _ => advance) n
    let follow := fun b => pick (value b)
    let first := pick none
    states 1 ≠ states 0 ∧
    (states 2 = states 1 ↔ follow first = first) ∧
    (states 3 = states 2 ↔ follow (follow first) = follow first) ∧
    (states 3 = states 2 ↔ ¬(follow false = true ∧ follow true = false)) ∧
    (Diverges states ↔ follow false = true ∧ follow true = false) ∧
    (Diverges states → ∀ n, states (1 + n + 2) = states (1 + n)) := by
  intro advance states follow first
  let pair := fun b => (value b, some b)
  have step : ∀ n, states (n + 1) = advance (states n) := fun _ => rfl
  have start : states 1 = pair first := rfl
  have move (b : Bool) : advance (pair b) = pair (follow b) := by
    change ((answer value (some b) (follow b)
      ((value b).map Value.number)).getD (value b), some (follow b)) = _
    cases b <;> cases h : follow _ <;> simp [answer, pair]
  have same (a b : Bool) : pair a = pair b ↔ a = b :=
    ⟨fun eq => Option.some.inj (congrArg Prod.snd eq), fun eq => congrArg pair eq⟩
  exact ⟨fun eq => (Option.some_ne_none first) (congrArg Prod.snd eq),
    TwoChoices.classify states advance step pair same follow move 1 first start⟩

#print axioms from_empty
#print axioms fixed_arguments
#print axioms dropping_iff
#print axioms fixed_iff
#print axioms external

end Checks.Recurrence.AfterWrite.Choice
