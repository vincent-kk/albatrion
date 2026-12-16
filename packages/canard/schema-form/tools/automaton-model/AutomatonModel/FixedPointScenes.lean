import AutomatonModel.Engine.Publication
import AutomatonModel.Hard

namespace AutomatonModel.FixedPointScenes
open Engine Hard

private def xObject : Declaration :=
  field "x" .object [] (some ([.context "open"], fun values => isOn (values.headD none)))

private def qChild : Declaration :=
  { pattern := [.name "x", .name "q"], kind := .number }

private def markerForm : Form := form [
  xObject, field "x" .string, qChild,
  field "marker" .string [] (some ([.value 1 ["x", "q"]], fun values => (values.headD none).isSome))]

private def totalForm : Form := form [
  xObject, field "x" .string, qChild,
  field "total" .number [derived [.value 1 ["x", "q"]] (fun values => 2 * int (values.headD none))]]

private def supplied : Input :=
  .load (.obj [("x", .obj [("q", num 5)]), ("marker", str "shown")])

private def opened (F : Form) : Result :=
  step F (play F [supplied]) (.context "open" (.bool true))

example : markerForm.WellFormed := by decide
example : totalForm.WellFormed := by decide

#guard (opened markerForm).outcome == .finished
#guard show_ markerForm (opened markerForm).state == some []
#guard (settle markerForm ((opened markerForm).state.startWork false)).toOption.any
  (fun recalculated => recalculated.log.isEmpty && recalculated.asked.isEmpty &&
    recalculated.state.live == (opened markerForm).state.live &&
    recalculated.state.cells == (opened markerForm).state.cells)

#guard (opened totalForm).outcome == .finished
#guard show_ totalForm (opened totalForm).state == some [("/total", n 0)]
#guard totalForm.subscriptionsCurrent (opened totalForm).state
#guard (settle totalForm ((opened totalForm).state.startWork false)).toOption.any
  (fun recalculated => recalculated.log.isEmpty && recalculated.asked.isEmpty &&
    recalculated.state.cells == (opened totalForm).state.cells)

private def writesChild : Form := form [
  xObject, field "x" .string,
  { qChild with rules := [derived [] (fun _ => 9)] },
  field "total" .number [derived [.value 1 ["x", "q"]] (fun values => 2 * int (values.headD none))]]

#guard show_ writesChild (opened writesChild).state == some [("/x/q", n 9), ("/total", n 18)]
#guard (settle writesChild ((opened writesChild).state.startWork false)).toOption.any
  (fun recalculated => recalculated.log.isEmpty && recalculated.asked.isEmpty &&
    recalculated.state.cells == (opened writesChild).state.cells)

private def selfStored : Form := form [
  field "on" .boolean,
  field "x" .number [] (some ([by_ "on", .stored 0 []], fun values =>
    .selected (isOn (values.headD none) || values[1]? == some (some (n 7)))))]

private def hidden : State := play selfStored [
  .load (.obj [("on", bool true), ("x", num 7)]),
  .write .root (.obj [("on", bool false), ("x", num 0)])]

/- The input sets x to 0 while x is shown. The hidden source remains inaccessible to its condition. -/
#guard (hidden.cell (at_ "x")).map Cell.content == some (.scalar (some (n 0)))
#guard show_ selfStored hidden == some [("/on", .bool false)]
#guard (settle selfStored (hidden.startWork false)).toOption.any fun w =>
  w.state.cells == hidden.cells && w.state.live == hidden.live && w.asked.isEmpty

end AutomatonModel.FixedPointScenes
