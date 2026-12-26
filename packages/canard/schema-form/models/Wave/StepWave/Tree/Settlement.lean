import Wave.StepWave.Tree.Basic

namespace Wave.StepWave.Tree

open Wave.Algebra Wave.Schema Wave.Recurrence
open Wave.StepWave.Integrated

variable {N X I J : Type} {C : Channel N}
    (m : Model N X I J C) (s : State N X I J C)

def aligned : Prop :=
  ∀ k, active (m.frame s.shape) s.shape k = false → s.held k = false

theorem no_grant (k : String) : grant m s s.shape k = none := by
  unfold grant
  cases active (m.frame s.shape) s.shape k <;> rfl

theorem no_entry : enter m s s.shape = [] := by
  simp [enter, no_grant]

theorem unchanged (ok : aligned m s) : carry m s s.shape = s.held := by
  funext k
  cases h : active (m.frame s.shape) s.shape k with
  | true => simp [carry, h]
  | false => simp [carry, h, no_grant, ok k h]

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

theorem silent
    (f : seenF (evaluator m s.shape) (context m s) = s.lastF)
    (h : seenH (evaluator m s.shape) (context m s) = s.lastH) :
    formulas m s = [] ∧ injections m s = [] := by
  let g := evaluator m s.shape
  let t := context m s
  have a (k : String) : ask g t k = none := by
    have eq : t.lastF = seenF g t := f.symm
    rw [ask, evaluateDerived, eq, onChange_same]; rfl
  have b (k : String) : request g t k = none := by
    have eq : t.lastH = seenH g t := h.symm
    rw [request, eq, onChange_same]
  unfold g t at a b
  have empty : issued m s = fun _ => [] := by
    funext k
    simp [issued,b,pending]
  have noneSent : (m.sources s.shape).flatMap (issued m s) = [] := by
    simp [empty]
  simp [formulas,injections,noneSent,a,routed]

-- No compatibility between a parent request and a child request,
-- monotonicity, acyclicity or convergence hypothesis is used here.
theorem fixed_using (ok : aligned m s) (combine : List (Change N) → Raw N)
    (empty : combine [] = s.root) :
    complete m s (combine (formulas m s ++ injections m s)) = s ↔
    resolve m s.shape s.root = s.shape ∧
    seenF (evaluator m s.shape) (context m s) = s.lastF ∧
    seenH (evaluator m s.shape) (context m s) = s.lastH := by
  constructor
  · intro eq
    have a : seenF (evaluator m s.shape) (context m s) = s.lastF := congrArg State.lastF eq
    have b : seenH (evaluator m s.shape) (context m s) = s.lastH := congrArg State.lastH eq
    have y := congrArg State.shape eq
    obtain ⟨f, h⟩ := silent m s a b
    rw [f, h, List.nil_append, empty] at y
    exact ⟨y, a, b⟩
  · rintro ⟨y, a, b⟩
    obtain ⟨f, h⟩ := silent m s a b
    rw [f, h, List.nil_append, empty]
    simp only [complete, completeAt, y, no_entry, unchanged m s ok, a, b]
    rfl

theorem compare_observations (ks : List String)
    (covered : ∀ k, k ∉ ks → s.lastF k = none ∧ s.lastH k = none)
    (same : Bool) (correct : same = true ↔ resolve m s.shape s.root = s.shape) :
    let f := evaluator m s.shape
    let t := context m s
    (same && (f.keys ++ ks).all fun k =>
      decide (seenF f t k = s.lastF k ∧ seenH f t k = s.lastH k)) = true ↔
      resolve m s.shape s.root = s.shape ∧
      seenF f t = s.lastF ∧ seenH f t = s.lastH := by
  intro f t
  rw [Bool.and_eq_true, correct]
  apply and_congr_right
  intro _
  simp only [List.all_eq_true, decide_eq_true_eq]
  constructor
  · intro hits
    have each (k : String) : seenF f t k = s.lastF k ∧ seenH f t k = s.lastH k := by
      by_cases mem : k ∈ f.keys ++ ks
      · exact hits k mem
      simp only [List.mem_append, not_or] at mem
      obtain ⟨a,b⟩ := outside f t k mem.1
      obtain ⟨c,d⟩ := covered k mem.2
      exact ⟨a.trans c.symm, b.trans d.symm⟩
    exact ⟨funext fun k => (each k).1, funext fun k => (each k).2⟩
  · rintro ⟨a,b⟩ k _
    exact ⟨congrFun a k, congrFun b k⟩

#print axioms no_grant
#print axioms no_entry
#print axioms unchanged
#print axioms silent
#print axioms fixed_using
#print axioms compare_observations

end Wave.StepWave.Tree
