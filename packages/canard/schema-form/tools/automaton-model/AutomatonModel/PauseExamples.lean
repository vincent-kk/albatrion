import AutomatonModel.Engine.SplitPauseProofs
import AutomatonModel.Hard
namespace AutomatonModel.PauseExamples
open Engine Hard Shape

private def pauseForm : Form := form [
  field "on" .boolean,
  field "p" .number [] (some ([by_ "on"], fun values => isOn (values.headD none)))]

private def loaded : Input := .load (.obj [("on", bool true), ("p", num 1)])
private def initial : State := play pauseForm [loaded]
private def merged : Input := .write .root (.obj [("on", bool false), ("p", num 8)])
private def writing : Input := .write (at_ "p") (num 8)
private def hideInput : Input := .write (at_ "on") (bool false)
private def intermediate : State := (step pauseForm initial writing).state
private def one : State := (step pauseForm initial merged).state
private def two : State := (step pauseForm intermediate hideInput).state
private def numberPlace : Place :=
  ⟨at_ "p", [.name "p"], .number, [.number], [2], [⟨.root, [], .object, false⟩], { terminal := true }⟩

private theorem retainsTypes (before after : State) (slot : Slot)
    (kept : before.lifetimes.all (fun old => !slot.isWithin old.slot ||
      after.lifetimes.any (fun current => current.slot == old.slot && current.kind == old.kind)) = true)
    (strategy : after.live.all (fun p => !(slot != p.slot && slot.isWithin p.slot) ||
      p.wholeContainer == before.holdsTerminal p.slot) = true) :
    before.typesRetained after slot := by
  refine ⟨?_, ?_⟩
  · intro old prior scope
    have check := List.all_eq_true.mp kept old prior
    rw [scope] at check
    simp only [Bool.not_true, Bool.false_or] at check
    obtain ⟨current, live, agrees⟩ := List.any_eq_true.mp check
    have parts := Bool.and_eq_true_iff.mp agrees
    exact ⟨current, live, beq_iff_eq.mp parts.1, beq_iff_eq.mp parts.2⟩
  · intro p listed strict within
    have same := List.all_eq_true.mp strategy p listed
    simpa [strict, within] using same

private theorem initialSettled : initial.Settled pauseForm :=
  State.reachable_settled pauseForm [loaded] (by decide +kernel)

example :
    (one.cell (at_ "p")).map (fun c => (c.content, c.kind)) =
      (two.cell (at_ "p")).map (fun c => (c.content, c.kind)) := by
  apply split_is_same pauseForm initial merged writing hideInput (at_ "p") initialSettled
    (by decide +kernel) numberPlace numberPlace (by decide +kernel) rfl (by decide +kernel) rfl
    (by decide +kernel) (by decide +kernel) (by decide +kernel) (by decide +kernel)
    (retainsTypes initial one (at_ "p") (by decide +kernel) (by decide +kernel))
    (retainsTypes intermediate two (at_ "p") (by decide +kernel) (by decide +kernel))
    (by decide +kernel) (by decide +kernel) (by decide +kernel)
    (by decide +kernel) (by decide +kernel) (by decide +kernel) (by decide +kernel) (by decide +kernel)
    (by decide +kernel)
  · intro c mem
    have empty : (step pauseForm initial merged).log = [] := by decide +kernel
    simp [empty] at mem
  · intro c mem
    have empty : (step pauseForm initial writing).log = [] := by decide +kernel
    simp [empty] at mem
  · intro c mem
    have empty : (step pauseForm intermediate hideInput).log = [] := by decide +kernel
    change c ∈ (step pauseForm intermediate hideInput).log at mem
    rw [empty] at mem
    cases mem

example :
    ∃ (work : Work) (last : SettlementEnd pauseForm work) (later : List (Slot × Option Cell)),
      settle pauseForm (initial.inputWork pauseForm merged) = .ok work ∧
      last.endpoint.pauseCells = later ++ (initial.inputWork pauseForm merged).pauseCells ∧
      one.memoryAt (at_ "p") =
        ⟨(later.lookup (at_ "p")).getD
          (((initial.place pauseForm merged).cell (at_ "p")).map (adoptCell initial.live (at_ "p"))),
          initial.lifetimes.filter (·.slot == at_ "p"), initial.seeds.contains (at_ "p"),
          last.endpoint.heldFormulas.filter (·.slot == at_ "p"), last.endpoint.heldReactions.filter (·.slot == at_ "p")⟩ :=
  stops_as_it_was pauseForm initial merged (at_ "p") initialSettled (by decide +kernel)
    (by decide +kernel) (by decide +kernel) (by decide +kernel) (retainsTypes initial one (at_ "p") (by decide +kernel) (by decide +kernel)) (by decide +kernel)

end AutomatonModel.PauseExamples
