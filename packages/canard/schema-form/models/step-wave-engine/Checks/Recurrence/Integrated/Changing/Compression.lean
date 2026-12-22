import Checks.Recurrence.Integrated.Changing.Search
import Checks.Recurrence.AfterWrite.SelectedCompatibility

open Checks.Recurrence

namespace Wave.StepWave.Integrated.Changing

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Checks.Recurrence.AfterWrite

variable {N X I J : Type} {C : Channel N} (g : X → Plan N X I J C) (s : Memory N X I J C)

-- Within this settlement the content of an observation with no
-- current declaration cannot influence a request. Its presence can
-- still prevent an exact fixed point.
def trim :=
  {s with
    lastF := fun k => if (formula (g s.shape) s.shape k).isSome then s.lastF k else none
    lastH := fun k => if (handler (g s.shape) s.shape k).isSome then s.lastH k else none}

theorem trimmed (aligned : ∀ k, active (g s.shape) s.shape k = false → s.held k = false) :
    valid (g s.shape) (trim g s) := by
  refine ⟨aligned, ?_⟩
  intro k out
  simp [trim, formula, handler, active, out]

theorem idempotent : trim g (trim g s) = trim g s := by
  simp [trim]
  constructor <;> funext k <;> split <;> simp_all

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

theorem proposal_trim :
    proposal (g s.shape) (trim g s) = proposal (g s.shape) s := by
  let f := g s.shape
  have a : ask f (trim g s) = ask f s := by
    funext k
    cases h : formula (g s.shape) s.shape k with
    | none => simp [ask, evaluateDerived, onChange, seenF, trim, f, h]
    | some i =>
      have prior : (trim g s).lastF k = s.lastF k := by simp [trim, h]
      simp only [ask, evaluateDerived, prior]
      rfl
  have b : request f (trim g s) = request f s := by
    funext k
    cases h : handler (g s.shape) s.shape k with
    | none => simp [request, onChange, seenH, trim, f, h]
    | some i =>
      have prior : (trim g s).lastH k = s.lastH k := by simp [trim, h]
      simp only [request, prior]
      rfl
  change proposal f (trim g s) = proposal f s
  rw [proposal, proposal, base, base, a, b]
  rfl

theorem step_trim : step g (trim g s) = step g s := by
  change complete g (trim g s) (proposal (g s.shape) (trim g s)) = _
  rw [proposal_trim]
  rfl

theorem trim_fixed (fixed : step g s = s) : trim g s = s := by
  have eq := (Changing.fixed _ _).mp fixed
  have f : s.lastF = seenF (g s.shape) s := congrArg Memory.lastF eq.symm
  have h : s.lastH = seenH (g s.shape) s := congrArg Memory.lastH eq.symm
  have a : (trim g s).lastF = s.lastF := by
    funext k
    simp only [trim, f, seenF]
    cases formula (g s.shape) s.shape k <;> rfl
  have b : (trim g s).lastH = s.lastH := by
    funext k
    simp only [trim, h, seenH]
    cases handler (g s.shape) s.shape k <;> rfl
  change Memory.mk s.raw s.shape s.held (trim g s).lastF (trim g s).lastH = _
  rw [a, b]

-- One bit says whether any discarded observation was present.
-- Compute it at handoff while the old positions are available.
def clean (ks : List String) :=
  ks.all fun k => decide ((trim g s).lastF k = s.lastF k ∧ (trim g s).lastH k = s.lastH k)

theorem clean_iff (ks : List String) (ok : covered g s ks) :
    clean g s ks = true ↔ trim g s = s := by
  simp only [clean, List.all_eq_true, decide_eq_true_eq]
  constructor
  · intro all
    have each (k : String) :
        (trim g s).lastF k = s.lastF k ∧ (trim g s).lastH k = s.lastH k := by
      by_cases mem : k ∈ ks
      · exact all k mem
      obtain ⟨f, h⟩ := ok.2 k mem
      simp [trim, f, h]
    have a := funext fun k => (each k).1
    have b := funext fun k => (each k).2
    change Memory.mk s.raw s.shape s.held (trim g s).lastF (trim g s).lastH = _
    rw [a, b]
  · intro eq k _
    rw [eq]
    exact ⟨rfl, rfl⟩

variable [DecidableEq X]

theorem compact_test (ks : List String) (ok : covered g s ks) :
    (clean g s ks && stable (g s.shape) (trim g s)) = true ↔ step g s = s := by
  rw [Bool.and_eq_true, clean_iff _ _ ks ok, Integrated.test _ _ (trimmed _ _ ok.1)]
  constructor
  · rintro ⟨eq, fixed⟩
    rw [eq] at fixed
    exact (Changing.fixed _ _).mpr fixed
  · intro fixed
    have same := trim_fixed _ _ fixed
    exact ⟨same, by rw [same]; exact (Changing.fixed _ _).mp fixed⟩

-- No old key list is carried to the next search iteration.
def compactSearch (p : Memory N X I J C × Bool) (budget : Nat) :=
  (Bounded.search (fun pair =>
    let next := step g pair.1
    (trim g next, clean g next (g pair.1.shape).keys))
    (fun pair => pair.2 && stable (g pair.1.shape) pair.1) p budget).map Prod.fst

theorem compact_eq (ks : List String) (ok : covered g s ks) (budget : Nat) :
    compactSearch g (trim g s, clean g s ks) budget = searchFrom g s ks budget := by
  induction budget generalizing s ks with
  | zero =>
    rw [compactSearch, searchFrom, Bounded.search, Bounded.search]
    dsimp only
    rw [show (trim g s).shape = s.shape from rfl]
    by_cases h : step g s = s
    · have exactTest := (compact_test _ _ _ ok).mpr h
      rw [ite_eq_left exactTest, ite_eq_left ((exact_check _ _ _ ok).mpr h)]
      exact congrArg some (trim_fixed g s h)
    · rw [ite_eq_right (mt (compact_test _ _ _ ok).mp h),
        ite_eq_right (mt (exact_check _ _ _ ok).mp h)]
      rfl
  | succ b ih =>
    rw [compactSearch, searchFrom, Bounded.search, Bounded.search]
    dsimp only
    rw [show (trim g s).shape = s.shape from rfl]
    by_cases h : step g s = s
    · rw [ite_eq_left ((compact_test _ _ _ ok).mpr h), ite_eq_left ((exact_check _ _ _ ok).mpr h)]
      exact congrArg some (trim_fixed g s h)
    · rw [ite_eq_right (mt (compact_test _ _ _ ok).mp h),
        ite_eq_right (mt (exact_check _ _ _ ok).mp h)]
      change compactSearch g (trim g (step g (trim g s)),
        clean g (step g (trim g s)) (g s.shape).keys) b =
        searchFrom g (step g s) (g s.shape).keys b
      rw [step_trim]
      exact ih _ _ (next_covered _ _)

#print axioms compact_eq
#print axioms clean_iff
#print axioms compact_test
#print axioms trimmed
#print axioms idempotent
#print axioms proposal_trim
#print axioms step_trim
#print axioms trim_fixed

end Wave.StepWave.Integrated.Changing
