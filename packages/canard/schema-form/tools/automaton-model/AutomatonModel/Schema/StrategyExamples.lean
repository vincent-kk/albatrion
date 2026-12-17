import AutomatonModel.Schema.StrategyScenes
import AutomatonModel.Engine.StrategyProofs
import AutomatonModel.Engine.PauseProofs

namespace AutomatonModel.Schema.StrategyExamples
open Engine Hard Shape

private def checked : Form :=
  { declarations := [
    { pattern := [], kind := .object, origin := some {
        rank := ⟨[], 0⟩, terminal := some true, declaredKinds := some [.object] } },
    { pattern := [.name "n"], kind := .number } ] }

private def loaded := Input.load (.obj [("n", num 2)])
private def child := Slot.prop .root "n"
private def s := play checked [loaded]
private def containerLayout : Place :=
  ⟨.root, [], .object, [.object], [0], [],
    { authored := true, terminal := true, objectRoute := true, objectKeys := ["n"] }⟩

private theorem settled : s.Settled checked :=
  State.reachable_settled checked [loaded] (by decide +kernel)

private def childGate : Equation :=
  { key := ⟨child, 1, none⟩, kind := .number, reads := [], body := .gate (fun _ => .threw) }

example : childGate.gateAdmitted s.live = false :=
  terminal_blocks_descendant_gates checked s settled containerLayout
    (by decide +kernel) rfl childGate rfl (by decide +kernel)

example : convert [.number] (.num 1) = some (.num 1) :=
  convert_restores_reading [.number] (.bool true) (.num 1) rfl

private def before := play (form [field "n" .number]) [loaded]

example : ((before.startWork false).publish [containerLayout]).memoryAt child = ⟨none, [], false, [], []⟩ :=
  Work.terminal_retires_descendant (before.startWork false) [containerLayout] containerLayout child
    List.mem_cons_self rfl (by decide +kernel) rfl

end AutomatonModel.Schema.StrategyExamples
