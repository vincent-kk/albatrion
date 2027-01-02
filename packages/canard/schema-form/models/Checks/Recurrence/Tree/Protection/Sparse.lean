import Checks.Recurrence.Tree.Protection.Settlement

namespace Wave.StepWave.Tree.Protection.Sparse

open Wave.Algebra
open Wave.StepWave.Integrated (Channel Plan Memory formula handler observed seenF seenH ask request)
variable {N X I J : Type} {C : Channel N}

-- A sufficient test for a key outside the affected set, across
-- different structures. Equal site identifiers must use the same sources.
theorem local_agreement (a b : Plan N X I J C) (s u : Memory N X I J C) (k : String)
    (decl : formula a s.shape k = formula b u.shape k)
    (body : handler a s.shape k = handler b u.shape k)
    (deps : ∀ i, formula a s.shape k = some i →
      (a.expr k i).sources = (b.expr k i).sources ∧
      ∀ q ∈ (a.expr k i).sources, observed a s q = observed b u q)
    (own : ∀ j, handler a s.shape k = some j → observed a s k = observed b u k) :
    seenF a s k = seenF b u k ∧ seenH a s k = seenH b u k := by
  unfold seenF seenH
  rw [← decl,← body]
  constructor
  · cases h : formula a s.shape k with
    | none => rfl
    | some i =>
      obtain ⟨same,atKeys⟩ := deps i h
      have args : (a.expr k i).readings (observed a s) = (b.expr k i).readings (observed b u) := by
        unfold Wave.Schema.Controls.Formula.readings
        rw [← same]
        exact List.map_eq_map_iff.mpr atKeys
      simp only [Option.map_some,args]
  · cases h : handler a s.shape k with
    | none => rfl
    | some j => simp only [Option.map_some,own j h]

-- After a transition, the previous records are exactly the old observations.
-- A changed source set may overapproximate the actual reading differences.
theorem outside [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (m : Model N X I J C) (t : Frame N X I J C) (dirty : String → Bool)
    (changed : let u := (step m t).1
      ∀ q, dirty q = false →
        observed (evaluator m u.shape) (context m u) q =
        observed (evaluator m t.1.shape) (context m t.1) q)
    (k : String) :
    let u := (step m t).1
    let f := evaluator m u.shape
    let g := evaluator m t.1.shape
    formula f u.shape k = formula g t.1.shape k →
    handler f u.shape k = handler g t.1.shape k →
    (∀ i, formula f u.shape k = some i →
      (f.expr k i).sources = (g.expr k i).sources ∧
      ∀ q ∈ (f.expr k i).sources, dirty q = false) →
    (∀ j, handler f u.shape k = some j → dirty k = false) →
    seenF f (context m u) k = u.lastF k ∧ seenH f (context m u) k = u.lastH k := by
  intro u f g a b d h
  exact local_agreement f g (context m u) (context m t.1) k a b
    (fun i hi => ⟨(d i hi).1,fun q mem => changed q ((d i hi).2 q mem)⟩)
    (fun j hj => changed k (h j hj))

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (m : Model N X I J C) (t : Frame N X I J C) (visit : String → Bool)

-- Retain the reference ordering, even for multiple writes to a parent.
def writes (keys sources : List String) : List (Change N) :=
  let s := t.1
  let f := evaluator m s.shape
  let c := context m s
  let fs := keys.filterMap fun k =>
    (ask f c k).map (fun v => (m.addr s.shape k, some (C.put v)))
  fs ++ routed m s.shape (applyAll s.root fs) (sources.flatMap (issued m s))

def advance :=
  let s := t.1
  let f := evaluator m s.shape
  let c := context m s
  let ws := writes m t (f.keys.filter visit) ((m.sources s.shape).filter visit)
  let result := finish m s t.2 (combine m s t.2 ws)
  ({result.1 with
    lastF := fun k => if visit k then seenF f c k else s.lastF k
    lastH := fun k => if visit k then seenH f c k else s.lastH k}, result.2)

variable (safe : ∀ k, visit k = false →
    seenF (evaluator m t.1.shape) (context m t.1) k = t.1.lastF k ∧
    seenH (evaluator m t.1.shape) (context m t.1) k = t.1.lastH k)

include safe

theorem skip (k : String) (out : visit k = false) :
    ask (evaluator m t.1.shape) (context m t.1) k = none ∧
    request (evaluator m t.1.shape) (context m t.1) k = none := by
  obtain ⟨a,b⟩ := safe k out
  unfold ask Integrated.evaluateDerived request Integrated.onChange
  rw [a,b]
  change ((t.1.lastF k).bind _).join = _ ∧ (t.1.lastH k).bind _ = _
  cases h : t.1.lastF k <;> cases g : t.1.lastH k <;> simp [context,h,g]

theorem ordered (keys sources : List String) :
    writes m t (keys.filter visit) (sources.filter visit) = writes m t keys sources := by
  have fs : ∀ ks : List String, (ks.filter visit).filterMap (fun k =>
        (ask (evaluator m t.1.shape) (context m t.1) k).map
          (fun v => (m.addr t.1.shape k, some (C.put v)))) =
      ks.filterMap (fun k => (ask (evaluator m t.1.shape) (context m t.1) k).map
          (fun v => (m.addr t.1.shape k, some (C.put v)))) := by
    intro ks
    induction ks with
    | nil => rfl
    | cons k ks ih =>
      cases h : visit k with
      | false => simp [h,(skip _ _ _ safe k h).1,ih]
      | true => simp [h,List.filterMap_cons,ih]
  have hs : (sources.filter visit).flatMap (issued m t.1) = sources.flatMap (issued m t.1) := by
    induction sources with
    | nil => rfl
    | cons k ks ih =>
      cases h : visit k with
      | false =>
        have quiet : issued m t.1 k = [] := by simp [issued,pending,(skip _ _ _ safe k h).2]
        simp [h,quiet,ih]
      | true => simp [h,ih]
  simp only [writes,fs,hs]

theorem exact_wave : advance m t visit = step m t := by
  have a : (fun k => if visit k then seenF (evaluator m t.1.shape) (context m t.1) k
      else t.1.lastF k) = seenF (evaluator m t.1.shape) (context m t.1) := by
    funext k
    cases h : visit k with
    | true => rfl
    | false => exact (safe k h).1.symm
  have b : (fun k => if visit k then seenH (evaluator m t.1.shape) (context m t.1) k
      else t.1.lastH k) = seenH (evaluator m t.1.shape) (context m t.1) := by
    funext k
    cases h : visit k with
    | true => rfl
    | false => exact (safe k h).2.symm
  simp only [advance,ordered _ _ _ safe,a,b]
  rfl

-- A removed declaration can have a previous record even when there
-- is no key to execute. The stopping test must cover these keys too.
theorem test (ok : aligned m t.1) (ks : List String)
    (past : ∀ k, k ∉ ks → t.1.lastF k = none ∧ t.1.lastH k = none)
    (same : Bool) (correct : same = true ↔ resolve m t.1.shape t.1.root = t.1.shape) :
    let f := evaluator m t.1.shape
    let c := context m t.1
    (same && ((f.keys ++ ks).filter visit).all fun k =>
      decide (seenF f c k = t.1.lastF k ∧ seenH f c k = t.1.lastH k)) = true ↔
      advance m t visit = t := by
  intro f c
  rw [exact_wave _ _ _ safe]
  refine Iff.trans ?_ (Protection.test m t ok ks past same correct)
  simp only [Bool.and_eq_true,List.all_eq_true,List.mem_filter,decide_eq_true_eq]
  apply and_congr_right
  intro _
  constructor
  · intro check k mem
    cases h : visit k with
    | true => exact check k ⟨mem,h⟩
    | false => exact safe k h
  · exact fun all k mem => all k mem.1

omit safe in
theorem all_waves (run : Nat → Frame N X I J C) (schedule : Nat → String → Bool)
    (start : run 0 = t)
    (transition : ∀ i, run (i+1) = advance m (run i) (schedule i))
    (outside : ∀ i k, schedule i k = false →
      let s := (run i).1
      seenF (evaluator m s.shape) (context m s) k = s.lastF k ∧
      seenH (evaluator m s.shape) (context m s) k = s.lastH k) :
    run = trace m t := by
  funext i
  induction i with
  | zero => exact start
  | succ i ih => rw [transition,exact_wave _ _ _ (outside i),ih,trace]

#print axioms outside
#print axioms test
#print axioms all_waves
#print axioms local_agreement
#print axioms skip
#print axioms ordered
#print axioms exact_wave

end Wave.StepWave.Tree.Protection.Sparse
