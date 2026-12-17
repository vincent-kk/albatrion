import AutomatonModel.Engine.ProjectionProofs
import AutomatonModel.Engine.SolveProofs

namespace AutomatonModel.Engine
open Shape (Slot)

theorem find_filter_matching {α : Type} (items : List α) (want keep : α → Bool) (kept : Bool)
    (agrees : ∀ x ∈ items, want x = true → keep x = kept) :
    (items.filter keep).find? want = if kept then items.find? want else none := by
  induction items with
  | nil => cases kept <;> rfl
  | cons x rest ih =>
    have tail := ih (fun y hy => agrees y (List.mem_cons_of_mem _ hy))
    cases found : want x with
    | false =>
      cases k : keep x <;>
        simp only [List.filter_cons, List.find?_cons, found, k, Bool.false_eq_true, ite_true, ite_false, tail]
    | true =>
      have selected := agrees x List.mem_cons_self found
      cases kept <;>
        simp only [List.filter_cons, List.find?_cons, found, selected, Bool.false_eq_true, ite_true, ite_false, tail]

private theorem Work.published_memo_lookup (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (p : Place) (present : p ∈ w.project F)
    (id : Nat × Nat) (before working replacements : List Memo) :
    (w.publishedMemos (w.project F) before working replacements).find? (·.matches p id) =
      if (w.state.replacementScope p.lineage).isEmpty then working.find? (·.matches p id)
      else replacements.find? (·.matches p id) := by
  let want := fun m : Memo => m.matches p id
  have pos (m : Memo) (h : want m = true) :
      (w.project F).find? (·.slot == m.slot) = some p ∧ m.kind = p.kind := by
    simp only [want, Memo.matches, Bool.and_eq_true, beq_iff_eq] at h
    rw [h.1.1.1, findPlace_of_mem unique present]
    exact ⟨rfl, h.1.2⟩
  have oldLookup := find_filter_matching working want
    (fun m => ((w.project F).find? (·.slot == m.slot)).any
      (fun q => (w.state.replacementScope q.lineage).isEmpty))
    ((w.state.replacementScope p.lineage).isEmpty) (by
      intro m _ h
      rw [(pos m h).1]
      rfl)
  have newLookup := find_filter_matching replacements want
    (fun m => ((w.project F).find? (·.slot == m.slot)).any
      (fun q => q.kind == m.kind && !(w.state.replacementScope q.lineage).isEmpty))
    (!(w.state.replacementScope p.lineage).isEmpty) (by
      intro m _ h
      rw [(pos m h).1, (pos m h).2]
      simp)
  have frozenLookup := find_filter_matching before want
    (fun m => !((w.project F).find? (·.slot == m.slot)).isSome && !w.ended (w.project F) m.slot)
    false (by
      intro m _ h
      rw [(pos m h).1]
      rfl)
  unfold Work.publishedMemos
  dsimp only
  simp only [List.find?_append]
  rw [oldLookup, newLookup, frozenLookup]
  cases (w.state.replacementScope p.lineage).isEmpty <;> simp [Option.or]
  case false =>
    cases replacements.find? want <;> rfl
  case true =>
    cases working.find? want <;> rfl

theorem Work.published_formula_lookup (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (p : Place) (present : p ∈ w.project F)
    (id : Nat × Nat) :
    (w.publish (w.project F)).priorFormulaSubscription p id = w.priorFormula p id := by
  unfold State.priorFormulaSubscription Work.publish State.endUnlisted Work.priorFormula
  dsimp only
  have member := (w.publication_shape F unique).2 p present
  have kept : ∀ m ∈ w.publishedMemos (w.project F) w.heldFormulas w.state.memos w.scopedMemos,
      m.matches p id = true →
      (w.publicationStore (w.project F)).hasMembership m.slot = true := by
    intro m _ matches_p
    simp only [Memo.matches, Bool.and_eq_true, beq_iff_eq] at matches_p
    rw [matches_p.1.1.1]
    exact member
  change ((w.publishedMemos (w.project F) w.heldFormulas w.state.memos w.scopedMemos).filter
    (fun m => (w.publicationStore (w.project F)).hasMembership m.slot)).find? (·.matches p id) = _
  rw [find_filter_matching _ _ _ true kept]
  exact w.published_memo_lookup F unique p present id _ _ _

theorem Work.published_reaction_lookup (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (p : Place) (present : p ∈ w.project F)
    (id : Nat × Nat) :
    ((w.publish (w.project F)).reactions.find? (·.matches p id)) = w.oldReaction p id := by
  unfold Work.publish State.endUnlisted Work.oldReaction
  dsimp only
  have member := (w.publication_shape F unique).2 p present
  have kept : ∀ m ∈ w.publishedMemos (w.project F) w.heldReactions w.state.reactions w.scopedReactions,
      m.matches p id = true →
      (w.publicationStore (w.project F)).hasMembership m.slot = true := by
    intro m _ matches_p
    simp only [Memo.matches, Bool.and_eq_true, beq_iff_eq] at matches_p
    rw [matches_p.1.1.1]
    exact member
  change ((w.publishedMemos (w.project F) w.heldReactions w.state.reactions w.scopedReactions).filter
    (fun m => (w.publicationStore (w.project F)).hasMembership m.slot)).find? (·.matches p id) = _
  rw [find_filter_matching _ _ _ true kept]
  have observed := w.published_memo_lookup F unique p present id w.heldReactions w.state.reactions w.scopedReactions
  change (w.publishedMemos (w.project F) w.heldReactions w.state.reactions w.scopedReactions).find?
      (·.matches p id) = (if (w.state.replacementScope p.lineage).isEmpty then w.state.reactions
      else w.scopedReactions).find? (·.matches p id)
  rw [observed]
  split <;> rfl

theorem Work.published_gate_lookup (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (e : Equation)
    (bound : e ∈ (F.equations w.state w.overlay).toList) :
    (w.publish (w.project F)).lookupGate e.key = w.state.lookupGate e.key := by
  unfold Work.publish State.endUnlisted State.lookupGate
  dsimp only
  have member := w.equation_published_member F unique e bound
  have kept : ∀ g ∈ w.state.gates, (g.slot == e.key.slot && g.declaration == e.key.declaration) = true →
      (w.publicationStore (w.project F)).hasMembership g.slot = true := by
    intro g _ found
    rw [beq_iff_eq.mp (Bool.and_eq_true_iff.mp found).1]
    exact member
  change (w.state.gates.filter (fun g => (w.publicationStore (w.project F)).hasMembership g.slot)).find?
    (fun g => g.slot == e.key.slot && g.declaration == e.key.declaration) = _
  rw [find_filter_matching _ _ _ true kept]
  rfl

theorem solve_observations_current (F : Form) (w solved : Work)
    (h : solve F w = .ok solved) (deferred : solved.deferred.isEmpty = true) :
    solved.observationsCurrent F := by
  have ready := solve_current F w solved h
  unfold Work.observationsCurrent
  rw [Array.all_eq_true] at ready ⊢
  intro e listed
  have current := ready e listed
  unfold Equation.isCurrent at current
  have empty := List.isEmpty_iff.mp deferred
  simp only [empty, List.contains_nil, Bool.false_and] at current
  cases occurrence : (F.equations solved.state solved.overlay)[e].formulaPlace (solved.project F) with
  | none => simpa [occurrence, Option.any] using current
  | some caller =>
    rw [occurrence] at current
    simp only [Option.any, Bool.or_false] at current
    exact (Bool.and_eq_true_iff.mp current).1

theorem Work.publication_equation_consumed (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (e : Equation)
    (bound : e ∈ (F.equations w.state w.overlay).toList) :
    e.consumed ((w.publish (w.project F)).startWork false) (w.project F) = e.consumed w (w.project F) := by
  let output := w.publish (w.project F)
  have read : ∀ slot ref, output.read (w.project F) slot ref = w.read (w.project F) slot ref :=
    w.publication_read F unique
  have gate := w.published_gate_lookup F unique e bound
  cases body : e.body with
  | gate test =>
    simp only [Equation.consumed, body]
    cases e.key.rule <;>
      change (if !e.gateAdmitted (w.project F) then (output.lookupGate e.key).all (! ·.enabled)
        else (output.lookupGate e.key).any (·.seen == e.reads.map (output.read (w.project F) e.key.slot))) = _
    all_goals
      change output.lookupGate e.key = _ at gate
      simp only [gate, read]
  | formula run =>
    cases rule : e.key.rule with
    | none => simp [Equation.consumed, body, rule]
    | some index =>
      simp only [Equation.consumed, body, rule]
      cases attached : e.attached (w.project F) with
      | none => rfl
      | some p =>
        have found := attached
        unfold Equation.attached at found
        have present := List.mem_of_find?_eq_some found
        have memo := w.published_formula_lookup F unique p present (e.key.declaration, index)
        have scope := w.published_no_replacement F unique p present
        change output.replacementScope p.lineage = [] at scope
        have prior : (output.startWork false).priorFormula p (e.key.declaration, index) =
            w.priorFormula p (e.key.declaration, index) := by
          unfold Work.priorFormula
          change (if (output.replacementScope p.lineage).isEmpty then _ else _) = _
          rw [scope]
          exact memo
        change ((output.startWork false).priorFormula p _).any
          (·.seen == e.reads.map (output.read (w.project F) p.slot)) = _
        rw [prior]
        simp only [read]

end AutomatonModel.Engine
