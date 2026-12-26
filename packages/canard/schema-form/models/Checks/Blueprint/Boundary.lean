import Checks.Scenes.Integrated.Retry

namespace Checks.Blueprint

open Wave.StepWave Wave.StepWave.Form Wave.StepWave.Form.Fragments

-- Selection only. Keep every sibling in order when the adapter supplies
-- an empty contribution at the conditional position.
theorem omitted {G D : Type} (test : G → Bool) (check : D → Bool)
    (before after : List (Part G D)) :
    (compile test check (.allOf (before ++ .allOf [] :: after))).sites =
      (compile test check (.allOf (before ++ after))).sites := by
  have h : (chain test check (before ++ .allOf [] :: after)).flatMap Effective.sites =
      (chain test check (before ++ after)).flatMap Effective.sites := by
    induction before with
    | nil => simp [chain,compile]
    | cons p ps ih => simp only [List.cons_append,chain,List.flatMap_cons,ih]
  exact h

-- A negative verdict cannot stand for an unavailable validator.
theorem negative {G D : Type} (test : G → Bool) (check : D → Bool)
    (g : G) (no : test g = false) (yes : Part G D) (d : D) :
    (compile test check (.cond g yes (.site d))).sites = [d] ∧
    (compile test check (.allOf [])).sites = [] := by
  simp [compile,chain,no]

-- Preserve relative order and multiplicity, including explicit deletions.
theorem inOrder {N X I J : Type} {C : Integrated.Channel N}
    (m : Tree.Model N X I J C) (x : X) (k : String) (es : Wave.Recurrence.Inject.Entries N) :
    Tree.dispatch m x k es =
      (es.filter (fun e => m.permits x k e.1)).map (fun e => (m.addr x e.1,e.2)) := by
  unfold Tree.dispatch
  induction es with
  | nil => rfl
  | cons e es ih =>
    cases e with
    | mk j v => cases h : m.permits x k j <;> simp [h,ih]

theorem permitted {N X I J : Type} {C : Integrated.Channel N}
    [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (m : Tree.Model N X I J C) (s : Tree.State N X I J C) (w : Tree.Change N)
    (sent : w ∈ Tree.injections m s) :
    ∃ k ∈ (m.frame s.shape).keys, ∃ j, m.permits s.shape k j = true ∧ m.addr s.shape j = w.1 := by
  obtain ⟨e,mem,j,ok,rfl⟩ := Tree.admitted m _ _ _ _ sent
  obtain ⟨k,_,batch⟩ := List.mem_flatMap.mp mem
  have live : k ∈ (m.frame s.shape).keys := by
    apply Classical.byContradiction
    intro out
    simp [Tree.issued,Tree.pending,Integrated.request,Integrated.onChange,
      Integrated.seenH,Integrated.handler,Integrated.active,Tree.evaluator,Tree.context,out] at batch
  obtain ⟨_,_,rfl⟩ := List.mem_map.mp batch
  exact ⟨k,live,j,ok,rfl⟩

open Checks.Scenes.GraphForm Checks.Scenes.Retry

-- Inspect the unprotected request between waves 1 and 2 of Retry C's merge.
-- The expression runs once, skips the write and records the missing input.
theorem retryRequest :
    (restart 5 2).map (fun saved =>
      let a := program 5
      let start := NestedEdit.submit cmd a saved.current
      let next := a.wave start
      let model := a.attached next.2
      let state := next.1.1
      let finish := a.wave next
      let eval := fun (t : State) =>
        let m := a.attached t.2
        Integrated.evaluateDerived (Tree.evaluator m t.1.1.shape) (Tree.context m t.1.1) "twice"
      decide (value start "y" = some 3) && !Engine.live a next (addr "y") &&
        decide (value next "twice" = some 6) && decide (eval next = some none) &&
        (Integrated.ask (Tree.evaluator model state.shape) (Tree.context model state) "twice").isNone &&
        decide (value finish "twice" = some 6) &&
        decide (finish.1.1.lastF "twice" = some ((), [none])) && (eval finish).isNone) =
      some true := by decide +kernel

#print axioms omitted
#print axioms negative
#print axioms inOrder
#print axioms permitted
#print axioms retryRequest

end Checks.Blueprint
