import AutomatonModel.Engine.FixedProofs
import AutomatonModel.Engine.LayerProofs

namespace AutomatonModel.Engine
open Shape (Slot)

/-- The aligned numbers and date cursor are the only parts of the old store used during root placement. -/
theorem load_placement_erases_history (F : Form) (s t : State) (value : Tree)
    (contexts : s.context = t.context) (clocks : s.clock = t.clock) (cursor : s.nextItem = t.nextItem)
    (alignment : s.members = t.members) :
    s.begin F .root value = t.begin F .root value := by
  simp only [State.begin, State.cleanStart, beq_self_eq_true, ite_true, contexts, clocks, cursor, alignment]

private theorem State.load_not_refused (s : State) (value : Tree) (acyclic : value.containsCycle = false) :
    s.refuses (.load value) = false := by
  simp [State.refuses, State.refusal, Input.isLoad, acyclic]

private theorem State.restore_root_not_refused (s : State) (opened : s.isOpen = true) :
    s.refuses (.restore .root) = false := by
  simp [State.refuses, State.refusal, Input.isLoad, opened]

private theorem State.loadPlacement (s : State) (F : Form) (value : Tree)
    (acyclic : value.containsCycle = false) :
    s.placeInput F (.load value) = s.begin F .root value := by
  simp [State.placeInput, s.load_not_refused value acyclic, State.isEqualContext]

private theorem State.rootRestorePlacement (s : State) (F : Form) (opened : s.isOpen = true) :
    s.placeInput F (.restore .root) = s.begin F .root (s.originalAt .root).toTree := by
  simp [State.placeInput, s.restore_root_not_refused opened, State.isEqualContext]

theorem load_workspace_erases_history (F : Form) (s t : State) (value : Tree)
    (acyclic : value.containsCycle = false)
    (contexts : s.context = t.context) (clocks : s.clock = t.clock) (cursor : s.nextItem = t.nextItem)
    (alignment : s.members = t.members) :
    s.inputWork F (.load value) = t.inputWork F (.load value) := by
  unfold State.inputWork
  rw [s.loadPlacement F value acyclic, t.loadPlacement F value acyclic,
    load_placement_erases_history F s t value contexts clocks cursor alignment]
  simp only [State.preparePlacement, Input.isLoad, Input.startScope, Option.isSome_some, Bool.true_or, ite_true] <;> rfl

theorem finished_load_erases_history (F : Form) (s t : State) (value : Tree)
    (acyclic : value.containsCycle = false) (finished : (step F s (.load value)).isFinished = true)
    (contexts : s.context = t.context) (clocks : s.clock = t.clock) (cursor : s.nextItem = t.nextItem)
    (alignment : s.members = t.members) :
    step F s (.load value) = step F t (.load value) := by
  have work := load_workspace_erases_history F s t value acyclic contexts clocks cursor alignment
  unfold step
  rw [s.load_not_refused value acyclic, t.load_not_refused value acyclic]
  simp only [Bool.false_eq_true, ite_false, ← work]
  cases done : settle F (s.inputWork F (.load value)) with
  | error => simp [step, Result.isFinished, s.load_not_refused value acyclic, done] at finished
  | ok _ => rfl

theorem reset_workspace_eq_original_load (F : Form) (s : State) (opened : s.isOpen = true) :
    s.inputWork F (.reset none) = s.inputWork F (.load (s.originalAt .root).toTree) := by
  unfold Input.reset State.inputWork
  rw [show ((none : Option Tree).map Input.load).getD (.restore .root) = .restore .root from rfl]
  rw [s.rootRestorePlacement F opened,
    s.loadPlacement F _ (Data.tree_acyclic (s.originalAt .root))]
  rfl

/-- Reset and load share a calculation. Failed results still carry the distinct original commands. -/
theorem reset_eq_original_load (F : Form) (s : State) (opened : s.isOpen = true) :
    (step F s (.reset none)).state = (step F s (.load (s.originalAt .root).toTree)).state ∧
    (step F s (.reset none)).outcome = (step F s (.load (s.originalAt .root).toTree)).outcome := by
  have ordinary : s.refuses (.reset none) = false := s.restore_root_not_refused opened
  have load := s.load_not_refused (s.originalAt .root).toTree (Data.tree_acyclic _)
  simp only [step, ordinary, load, Bool.false_eq_true, ite_false, reset_workspace_eq_original_load F s opened]
  cases settle F (s.inputWork F (.load (s.originalAt .root).toTree)) <;> exact ⟨rfl, rfl⟩

theorem reset_root_is_reset (F : Form) (s : State) :
    step F s (.resetPart .root) = step F s (.reset none) := rfl

theorem input_under_terminal_refused (F : Form) (s : State) (slot : Slot) (value : Tree)
    (inside : (lineage slot).tail.any s.holdsTerminal = true) (open_ : s.isOpen = true) :
    (step F s (.write slot value)).state = s ∧
    (step F s (.write slot value)).refusal = some (.detached slot) := by
  have detached : s.isDetached slot = true := by simp [State.isDetached, inside]
  simp [step, State.refuses, s.detached_write_refusal slot value open_ detached]

theorem Work.supplied_start_protected (w : Work) (places : List Place) (p : Place)
    (starting : (w.isLoad || w.initialScope.any p.slot.isWithin) = true)
    (supplied : w.baseline.seeds.contains p.slot = true)
    (same : w.source places p.slot = w.baseline.cell p.slot)
    (here : places.find? (·.slot == p.slot) = some p)
    (accepted : w.state.acceptsSource p w.overlay = true) :
    w.protects places p.slot = true := by
  simp only [Work.protects, Work.keepsInitial, starting, supplied, same, Bool.true_and,
    beq_self_eq_true, Bool.true_or, here, Option.any_some, accepted]

theorem Work.no_automatic_answer (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (cause : Nat) (owner : WriteOwner) (off : w.automatic = false) :
    w.writeAnswer places slot value cause owner = w := by
  simp [Work.writeAnswer, Work.answerParts, off]

private theorem Work.rememberFormula_no_write (w : Work) (p : Place) (id : Nat × Nat)
    (seen : List Reading) (ranked : Bool) :
    (w.rememberFormula p id seen ranked).automatic = w.automatic ∧
      (w.rememberFormula p id seen ranked).log = w.log := by
  unfold Work.rememberFormula
  dsimp only
  split <;> split <;> exact ⟨rfl, rfl⟩

private theorem FormulaRegister.install_off (r : FormulaRegister) (w : Work) (off : w.automatic = false) :
    (r.install w).automatic = false ∧ (r.install w).log = w.log := by
  cases effect : r.effect with
  | deferred => exact ⟨by simp [FormulaRegister.install, effect, off], by simp [FormulaRegister.install, effect]⟩
  | observe seen =>
    have keeps := w.rememberFormula_no_write r.place (r.key.declaration, r.key.rule.getD 0) seen r.ranked
    simp only [FormulaRegister.install, effect, keeps.1, keeps.2, off, and_self]
  | answer q answer =>
    let remembered := (w.report (.formula q)).rememberFormula r.place q.val.id.2 q.val.seen r.ranked
    have keeps : remembered.automatic = false ∧ remembered.log = w.log := by
      have same := (w.report (.formula q)).rememberFormula_no_write r.place q.val.id.2 q.val.seen r.ranked
      exact ⟨same.1.trans off, same.2⟩
    simp only [FormulaRegister.install, effect, Work.applyFormula]
    change (match answer with
      | .set (some value) => remembered.finishFormula
          (remembered.writeAnswer r.owners r.target value w.state.clock (.formula q.val.id))
      | _ => remembered).automatic = false ∧ _
    cases answer with
    | keep => exact keeps
    | set answer =>
      cases answer with
      | none => exact keeps
      | some value =>
        let updated := remembered.writeAnswer r.owners r.target value w.state.clock (.formula q.val.id)
        have quiet : updated = remembered := Work.no_automatic_answer _ _ _ _ _ _ keeps.1
        change (remembered.finishFormula updated).automatic = false ∧
          (remembered.finishFormula updated).log = w.log
        rw [quiet]
        simpa [Work.finishFormula] using keeps

private theorem SolveFrame.render_off (f : SolveFrame) (off : f.held.automatic = false) :
    f.render.automatic = false ∧ f.render.log = f.held.log := by
  have fold (remaining : List FormulaRegister) (base : Work) (disabled : base.automatic = false) :
      (remaining.foldl FormulaRegister.install base).automatic = false ∧
      (remaining.foldl FormulaRegister.install base).log = base.log := by
    induction remaining generalizing base with
    | nil => exact ⟨disabled, rfl⟩
    | cons head tail ih =>
      have headOK := head.install_off base disabled
      have tailOK := ih _ headOK.1
      exact ⟨tailOK.1, tailOK.2.trans headOK.2⟩
  exact fold f.formulas { f.held with state := { f.held.state with gates := f.gates } } off

private theorem solve_off (F : Form) (w next : Work) (off : w.automatic = false)
    (done : solve F w = .ok next) : next.automatic = false ∧ next.log = w.log := by
  unfold solve at done
  cases found : solveLayout F (solveBudget F w) (SolveFrame.forOperation F w) with
  | error => simp [found, Except.map] at done
  | ok solved =>
    simp only [found, Except.map, Except.ok.injEq] at done
    subst next
    obtain ⟨final, held, rfl, _⟩ := solveLayout_result _ _ _ _ found
    have sameMode : final.held.automatic = false := by rw [held]; exact off
    have rendered := final.render_off sameMode
    have sameLog : final.held.log = w.log := by rw [held]; rfl
    exact ⟨rendered.1, rendered.2.trans sameLog⟩

theorem settle_off_does_not_write (F : Form) (w next : Work) (off : w.automatic = false)
    (done : settle F w = .ok next) : next.log = w.log := by
  have layers (fuel : Nat) (before after : Work) (disabled : before.automatic = false)
      (settled : settleWithin F fuel before = .ok after) : after.log = before.log := by
    induction fuel generalizing before after with
    | zero => simp [settleWithin] at settled
    | succ fuel ih =>
      unfold settleWithin at settled
      cases solved : solve F before with
      | error => simp [solved, bind, Except.bind] at settled
      | ok start =>
        have proof := solve_off F before start disabled solved
        have noDefault : nextDefault F start (start.project F) = .ok (start, none) := by
          simp [nextDefault, proof.1, pure, Except.pure]
        simp only [solved, noDefault, bind, Except.bind] at settled
        split at settled
        · let middle := { start with previousSolve := some (SolvedView.mk start.state start.overlay),
                                      freshDefault := none }
          exact (ih middle after proof.1 settled).trans proof.2
        · cases fired : collectLayer F (start.project F) start with
          | error => simp [fired] at settled
          | ok pair =>
            obtain ⟨observed, entries⟩ := pair
            obtain ⟨stillOff, logs, rfl⟩ := collectLayer_disabled F start observed _ entries proof.1 fired
            have noDepartures : applyDepartures F observed (start.project F) =
                .ok { observed with departed := [] } := by simp [applyDepartures, stillOff]
            simp [fired, applyInjections, noDepartures, pure, Except.pure] at settled
            cases settled
            exact logs.trans proof.2
  exact layers _ w next off done

theorem automatic_off_does_not_write (F : Form) (s : State) (input : Input)
    (off : input.usesAutomatic (!F.disableAutomaticWrites) = false) :
    (step F s input).log = [] := by
  unfold step
  split
  · rfl
  · split
    · rfl
    · rename_i next done
      exact settle_off_does_not_write F _ next off done


/-- An enabled operation with an unchanged context input observes the same fixed point. -/
theorem enabling_automatic_is_quiet (F : Form) (inputs : List Input) (key : String) (value : Data)
    (opened : (play F inputs).isOpen = true)
    (equal : ((play F inputs).context.lookup key).any (·.forExpression == value.forExpression) = true) :
    let s := play F inputs
    let result := step F s (.automatic true (.context key value))
    result.outcome = .finished ∧ result.log = [] ∧ result.asked = [] ∧ result.state = s := by
  let s := play F inputs
  let input := Input.automatic true (.context key value)
  let captures := s.live.map fun p => (p.slot, (s.cell p.slot).map (adoptCell s.live p.slot))
  have isOpen : s.isOpen = true := opened
  have sameContext : (s.context.lookup key).any (·.forExpression == value.forExpression) = true := equal
  have allowed : s.refuses input = false := by
    simp [input, State.refuses, State.refusal, Input.isLoad, isOpen]
  have plain : s.refuses (.context key value) = false := by
    simp [State.refuses, State.refusal, Input.isLoad, isOpen]
  have placed : s.placeInput F input = { state := s } := by
    simp only [input, State.placeInput, allowed, plain, sameContext, State.isEqualContext,
      Bool.false_or, Bool.false_eq_true, ite_false, ite_true]
  have same : s.inputWork F input = { s.startWork false with pauseCells := captures } := by
    unfold State.inputWork State.preparePlacement
    simp [placed, input, Input.isLoad, Input.startScope, Input.usesAutomatic, Input.insertedScope,
      Work.captureInput, State.startWork, captures]
  have bounded := same ▸ s.inputWork_sources F input (play_valid F inputs {} State.initial_valid)
  obtain ⟨w, done, log, asked, _, _, _, _, _, _, _, _, identical⟩ :=
    settle_idle_with_snapshots F s (State.reachable_settled F inputs opened) captures bounded
  have identical := identical opened (reachable_open_cache_aligned F inputs opened)
  change let result := step F s input
    result.outcome = .finished ∧ result.log = [] ∧ result.asked = [] ∧ result.state = s
  have ready : settle F (s.inputWork F input) = .ok w := by rw [same]; exact done
  simp only [step, allowed, Bool.false_eq_true, ite_false, ready]
  exact ⟨True.intro, log, asked, identical⟩


private theorem State.rememberOriginal_root (s : State) (tree : Tree) :
    (s.rememberOriginal .root tree).originalAt .root = tree.data := by
  simp [State.rememberOriginal, State.originalAt]

private theorem State.rememberOriginal_part (s : State) (target : Slot) (tree : Tree) (part : target ≠ .root) :
    (s.rememberOriginal target tree).originalAt .root = s.originalAt .root := by
  let items : List (Slot × Data) := (tree.rawRecords s target).filterMap fun r => match r.slot with
    | .item _ _ => some (r.slot, r.value)
    | _ => none
  have none : items.lookup .root = none := by
    apply List.lookup_eq_none_iff.mpr
    intro item listed
    obtain ⟨raw, _, chosen⟩ := List.mem_filterMap.mp listed
    split at chosen <;> cases chosen <;> simp_all
  unfold State.rememberOriginal State.originalAt
  simp only [beq_iff_eq, part, ite_false]
  change ((items ++ s.originals.filter (!·.1.isWithin target)).lookup .root).getD .absent = _
  rw [List.lookup_append, none, lookup_filter (fun slot => !slot.isWithin target) s.originals .root]
  simp [Slot.isWithin, part]

private theorem State.compact_keeps_original (s : State) (F : Form) :
    (s.compactTerminalTemplates F).originalAt .root = s.originalAt .root := by
  unfold State.compactTerminalTemplates
  split <;> rfl

private theorem State.refresh_keeps_original (s : State) (part : Slot) (value : Data) :
    (s.refreshContainerPayloads part value).originalAt .root = s.originalAt .root := by
  have frame := congrArg (fun state : State => state.originalAt .root)
    (s.refreshContainerPayloads_frame part value)
  exact frame

theorem State.begin_root_original (s : State) (F : Form) (value : Tree) :
    (s.begin F .root value).state.originalAt .root = value.normalized.data := by
  unfold State.begin
  simp only [beq_self_eq_true, ite_true, State.compact_keeps_original]
  exact State.rememberOriginal_root _ _

theorem State.begin_part_original (s : State) (F : Form) (target : Slot) (value : Tree)
    (part : target ≠ .root) : (s.begin F target value).state.originalAt .root = s.originalAt .root := by
  unfold State.begin
  simp only [beq_iff_eq, part, ite_false, State.refresh_keeps_original]
  have kept := State.rememberOriginal_part
    ((s.cleanStart target).installInitial target value.normalized s.members (s.clock + 1) 0).state
    target value.normalized part
  refine kept.trans ?_
  unfold State.installInitial State.cleanStart
  simp only [beq_iff_eq, part, ite_false]
  have frame (start : State) (claims : List (Slot × Content)) (cause wave : Nat) :
      (start.install claims cause wave).originalAt .root = start.originalAt .root := by
    induction claims generalizing start with
    | nil => rfl
    | cons head rest ih =>
      obtain ⟨slot, content⟩ := head
      rw [State.install, List.foldl_cons, ← State.install, ih]
      change (start.claim slot content cause wave).originalAt .root = start.originalAt .root
      unfold State.claim
      split
      · rfl
      · split <;> rfl
  exact frame _ _ _ _

theorem Work.publish_original_root (w : Work) (places : List Place) :
    (w.publish places).originalAt .root = w.baseline.originalAt .root := by
  unfold Work.publish State.originalAt
  let source := { w.publicationStore places with originals := w.state.originals }
  change ((source.publishedOriginals (w.baseline.originals.lookup .root)).lookup .root).getD .absent = _
  rw [State.publishedOriginals_lookup]

theorem settle_original_root (F : Form) (w next : Work) (valid : w.state.Valid)
    (done : settle F w = .ok next) :
    next.state.originalAt .root = w.baseline.originalAt .root := by
  obtain ⟨last, advances⟩ := settle_last_layer F w next valid done
  rw [last.committed]
  exact (last.endpoint.publish_original_root _).trans (congrArg (fun s : State => s.originalAt .root) advances.baseline)

theorem loading_records_the_original (F : Form) (s : State) (tree : Tree)
    (valid : s.Valid) (finished : (step F s (.load tree)).outcome = .finished) :
    (step F s (.load tree)).state.originalAt .root = tree.normalized.data := by
  have acyclic : tree.containsCycle = false := by
    cases cyclic : tree.containsCycle with
    | false => rfl
    | true => simp [step, State.refuses, State.refusal, Input.isLoad, cyclic] at finished
  have allowed := s.load_not_refused tree acyclic
  cases done : settle F (s.inputWork F (.load tree)) with
  | error => simp [step, allowed, done] at finished
  | ok next =>
    have placed : (s.inputWork F (.load tree)).state.Valid := s.workPlacement_valid F _ valid
    have original := settle_original_root F _ next placed done
    rw [State.inputWork_baseline] at original
    simp only [Input.startScope, Option.isSome_some, ite_true, State.place, s.loadPlacement F tree acyclic,
      State.begin_root_original] at original
    simpa [step, allowed, done] using original

private theorem State.baseline_original_not_full_start (s : State) (F : Form) (input : Input)
    (ordinary : input.isLoad = false) :
    (s.inputWork F input).baseline.originalAt .root = s.originalAt .root := by
  rw [State.inputWork_baseline]
  induction input with
  | load => contradiction
  | restore part =>
    have nonroot : part ≠ .root := by
      intro h
      subst part
      contradiction
    simp only [Input.startScope, Option.isSome_some, ite_true, State.place]
    unfold State.placeInput
    split
    · rfl
    · exact s.begin_part_original F part _ nonroot
  | automatic enabled input ih =>
    simp only [Input.startScope]
    have same := ih ordinary
    unfold State.place at same ⊢
    by_cases starting : input.startScope.isSome = true
    · simp only [starting, ite_true] at same ⊢
      unfold State.placeInput
      split
      · rfl
      · exact same
    · simp [starting]
  | write | insert | remove | context | edit => rfl

theorem ordinary_input_keeps_root_original (F : Form) (s : State) (input : Input)
    (valid : s.Valid) (ordinary : input.isLoad = false) :
    (step F s input).state.originalAt .root = s.originalAt .root := by
  unfold step
  split
  · rfl
  · split
    · rfl
    · rename_i next done
      have ready : (s.inputWork F input).state.Valid := s.workPlacement_valid F input valid
      exact (settle_original_root F _ next ready done).trans (s.baseline_original_not_full_start F input ordinary)

theorem play_preserves_root_original (F : Form) (inputs : List Input) (s : State) (valid : s.Valid)
    (ordinary : ∀ input ∈ inputs, input.isLoad = false) :
    (play F inputs s).originalAt .root = s.originalAt .root := by
  induction inputs generalizing s with
  | nil => rfl
  | cons input rest ih =>
    have before := ordinary_input_keeps_root_original F s input valid (ordinary _ List.mem_cons_self)
    exact (ih _ (step_valid F s input valid) (fun i h => ordinary i (List.mem_cons_of_mem _ h))).trans before

theorem reset_replays_last_start (F : Form) (s : State) (value : Tree) (edits : List Input)
    (valid : s.Valid) (started : (step F s (.reset (some value))).outcome = .finished)
    (ordinary : ∀ input ∈ edits, input.isLoad = false) :
    let later := play F edits (step F s (.reset (some value))).state
    let restored := step F later (.reset none)
    let reloaded := step F later (.load value.normalized.data.toTree)
    restored.state = reloaded.state ∧ restored.outcome = reloaded.outcome := by
  let start := (step F s (.load value)).state
  let later := play F edits start
  have begin_ := loading_records_the_original F s value valid started
  have late := (play_preserves_root_original F edits start (step_valid F s (.load value) valid) ordinary).trans begin_
  have wasOpen := finished_opens F s (.load value) started
  have isOpen : later.isOpen = true := play_keeps_open F start edits wasOpen
  change (step F later (.reset none)).state = (step F later (.load value.normalized.data.toTree)).state ∧
    (step F later (.reset none)).outcome = (step F later (.load value.normalized.data.toTree)).outcome
  rw [← late]
  exact reset_eq_original_load F later isOpen


/-- A load's accepted whole value at a terminal cannot be replaced by a default, formula or injection. -/
theorem Work.accepted_initial_value_has_priority (w : Work) (places : List Place) (p : Place)
    (value : Data) (cause : Nat) (owner : WriteOwner)
    (scope : (w.isLoad || w.initialScope.any p.slot.isWithin) = true)
    (supplied : w.baseline.seeds.contains p.slot = true)
    (same : w.source places p.slot = w.baseline.cell p.slot)
    (found : places.find? (·.slot == p.slot) = some p)
    (accepted : w.state.acceptsSource p w.overlay = true)
    (terminal : p.output.terminal = true)
    (reaction : owner.respectsLoadProtection = true) :
    w.writeAnswer places p.slot value cause owner = w := by
  have protects := w.supplied_start_protected places p scope supplied same found accepted
  have starts : w.isStartingAt p.slot = true := by simp [Work.isStartingAt, scope]
  cases automatic : w.automatic
  · exact w.no_automatic_answer places p.slot value cause owner automatic
  · cases value <;>
      simp [Work.writeAnswer, Work.answerParts, automatic, reaction, starts,
        Data.initialParts, protects, found, terminal]


end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.load_placement_erases_history' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.load_placement_erases_history
/-- info: 'AutomatonModel.Engine.reset_eq_original_load' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.reset_eq_original_load
/-- info: 'AutomatonModel.Engine.Work.no_automatic_answer' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Work.no_automatic_answer

/-- info: 'AutomatonModel.Engine.finished_load_erases_history' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.finished_load_erases_history

/-- info: 'AutomatonModel.Engine.reset_replays_last_start' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.reset_replays_last_start

/-- info: 'AutomatonModel.Engine.automatic_off_does_not_write' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.automatic_off_does_not_write

/-- info: 'AutomatonModel.Engine.enabling_automatic_is_quiet' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.enabling_automatic_is_quiet

/--
info: 'AutomatonModel.Engine.Work.accepted_initial_value_has_priority' depends on axioms: [propext,
 Classical.choice,
 Quot.sound]
-/
#guard_msgs in #print axioms AutomatonModel.Engine.Work.accepted_initial_value_has_priority
