import Checks.Recurrence.Tree.Graph
import Checks.Recurrence.Tree.Protection.Settlement

namespace Wave.StepWave.Tree.Protection.Fragments

open Wave.Algebra Wave.Schema.Graph Wave.Schema.Graph.Evaluation
open Wave.StepWave.Integrated

variable {N X I J D : Type} {C : Channel N} [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (m : Model N X I J C) (t : Frame N X I J C) (k : String)

-- Either a new declaration or new arguments can change a record.
-- The stored target guards only a first formula, never a replacement.
theorem changed (i : I) (j : J)
    (beforeF : formula (evaluator m t.1.shape) t.1.shape k = some i)
    (beforeH : handler (evaluator m t.1.shape) t.1.shape k = some j)
    (afterF : let y := (Protection.step m t).1.shape
      (formula (evaluator m y) y k).isSome = true ∧ formula (evaluator m y) y k ≠ some i)
    (afterH : let y := (Protection.step m t).1.shape
      (handler (evaluator m y) y k).isSome = true ∧ handler (evaluator m y) y k ≠ some j) :
    let s := (Protection.step m t).1
    let f := evaluator m s.shape
    (evaluateDerived f (context m s) k).isSome = true ∧ (request f (context m s) k).isSome = true ∧
      Tree.grant m t.1 s.shape k = none ∧ s.held k = t.1.held k := by
  intro s f
  have was : active (m.frame t.1.shape) t.1.shape k = true := by
    unfold formula at beforeF
    split at beforeF
    · assumption
    · contradiction
  have now : active (m.frame s.shape) s.shape k = true := by
    have h : (formula f s.shape k).isSome = true := afterF.1
    unfold formula at h
    split at h
    · assumption
    · contradiction
  obtain ⟨u,hu⟩ := Option.isSome_iff_exists.mp (show (formula f s.shape k).isSome from afterF.1)
  obtain ⟨v,hv⟩ := Option.isSome_iff_exists.mp (show (handler f s.shape k).isSome from afterH.1)
  have df : i ≠ u := fun e => afterF.2 (e.symm ▸ hu)
  have dh : j ≠ v := fun e => afterH.2 (e.symm ▸ hv)
  have a : (context m s).lastF k = seenF (evaluator m t.1.shape) (context m t.1) k := rfl
  have b : (context m s).lastH k = seenH (evaluator m t.1.shape) (context m t.1) k := rfl
  have same : s.held k = carry m t.1 s.shape k := rfl
  change formula f (context m s).shape k = _ at hu
  change handler f (context m s).shape k = _ at hv
  change formula _ (context m t.1).shape k = _ at beforeF
  change handler _ (context m t.1).shape k = _ at beforeH
  simp [evaluateDerived, request, onChange, a, b, seenF, seenH, hu,hv,beforeF,beforeH,df,dh,Tree.grant,was,same,carry,now]

theorem selection (a : Graph N D I J C) (z : Frame N (Shape D) I J C) (i : I) (j : J) :
    let r := combine a.model z.1 z.2 (formulas a.model z.1 ++ injections a.model z.1)
    let f := evaluator a.model z.1.shape
    let values := read f z.1.shape (snapshot a.model z.1.shape r)
    let y := (Protection.step a.model z).1.shape
    let g := evaluator a.model y
    y = Evaluation.resolve a.input values ∧
    (formula g y k = some i ↔ k ∈ (a.plans y).keys ∧ winner a.input values a.formula (a.input.addr k) i) ∧
    (handler g y k = some j ↔ k ∈ (a.plans y).keys ∧ winner a.input values a.handler (a.input.addr k) j) := by
  intro r f values y g
  exact ⟨rfl, Evaluation.bindings a.input values (a.plans y) a.formula a.handler k i j⟩

#print axioms changed
#print axioms selection

end Wave.StepWave.Tree.Protection.Fragments
