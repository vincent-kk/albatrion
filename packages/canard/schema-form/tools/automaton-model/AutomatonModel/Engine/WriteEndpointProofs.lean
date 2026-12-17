import AutomatonModel.Engine.PlacementLaws
import AutomatonModel.Engine.FixedProofs

namespace AutomatonModel.Engine
open Shape (Slot)

/-- An equal accepted whole write has no effects on the source, its dates, the layout or its output. -/
theorem equal_write_is_identity (F : Form) (inputs : List Input) (target : Slot) (tree : Tree)
    (opened : (play F inputs).isOpen = true)
    (admitted : (play F inputs).refuses (.write target tree) = false)
    (equal : (play F inputs).sameWholeSource F target tree = true) :
    let s := play F inputs
    let result := step F s (.write target tree)
    result.outcome = .finished ∧ result.log = [] ∧ result.asked = [] ∧ result.state = s := by
  let s := play F inputs
  let input := Input.write target tree
  let snapshots := s.live.map fun p => (p.slot, (s.cell p.slot).map (adoptCell s.live p.slot))
  have placement := equal_write_places_nothing F s target tree equal
  have same : s.inputWork F input = { s.startWork false with
      pauseCells := snapshots
      automatic := !F.disableAutomaticWrites } := by
    unfold State.inputWork State.preparePlacement input
    simp only [placement, Input.isLoad, beq_self_eq_true, Bool.or_true, Bool.true_or, ite_true]
    simp [placement, Input.startScope, Input.insertedScope, Input.usesAutomatic, Work.captureInput, State.startWork, snapshots]
  have initial := s.inputWork_sources F input (play_valid F inputs {} State.initial_valid)
  have bounded := same ▸ initial
  obtain ⟨w, done, log, asked, _, _, _, _, _, _, _, _, identical⟩ :=
    settle_idle_with_snapshots F s (State.reachable_settled F inputs opened) snapshots bounded (!F.disableAutomaticWrites)
  have accepted : s.refuses input = false := admitted
  have restored := identical opened (reachable_open_cache_aligned F inputs opened)
  change let result := step F s input
    result.outcome = .finished ∧ result.log = [] ∧ result.asked = [] ∧ result.state = s
  simp only [step, accepted, Bool.false_eq_true, ite_false, same, done]
  exact ⟨True.intro, log, asked, restored⟩

/-- Once an endpoint's output agrees with its stored source, placing that output again has no effect. -/
theorem write_back_fixed_when_sources_agree (F : Form) (inputs : List Input)
    (opened : (play F inputs).isOpen = true)
    (same : (play F inputs).sameWholeSource F .root (play F inputs).out.toTree = true) :
    let s := play F inputs
    let result := step F s (.write .root s.out.toTree)
    result.outcome = .finished ∧ result.log = [] ∧ result.asked = [] ∧ result.state = s := by
  let s := play F inputs
  have placed : s.refuses (.write .root s.out.toTree) = false :=
    s.root_write_allowed s.out.toTree opened s.out.tree_acyclic
  exact equal_write_is_identity F inputs .root s.out.toTree opened placed same

theorem refused_names_input (F : Form) (s : State) (input : Input) (reason : Refusal)
    (h : s.refusal input = some reason) :
    (step F s input).outcome = .refused ∧ (step F s input).state = s ∧
      (step F s input).refusal = some reason ∧ (step F s input).rejectedInput = some input := by
  simp [step, State.refuses, h]

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.equal_write_is_identity' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.equal_write_is_identity

/-- info: 'AutomatonModel.Engine.write_back_fixed_when_sources_agree' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.write_back_fixed_when_sources_agree
/-- info: 'AutomatonModel.Engine.refused_names_input' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.refused_names_input
