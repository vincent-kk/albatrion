import AutomatonModel.Hard
import AutomatonModel.Laws

namespace AutomatonModel.RollbackScenes
open Engine Hard

private def rollsBack (F : Form) (s : State) (i : Input) (cause : FailureCause) : Bool :=
  let r := step F s i
  r.outcome == .failed && r.state == s && r.log.isEmpty && r.asked.isEmpty &&
    r.failure == some cause && r.rejectedInput.isSome

private def gated : Form := form [
  field "x" .number [] (some ([.context "bad"], fun r =>
    if isOn (r.headD none) then .threw else .selected true))]

private def gateEntry : State := play gated [.load (.obj [("x", num 4)])]
private def badContext : Input := .context "bad" (.bool true)

#guard rollsBack gated gateEntry badContext (.expressionThrew ⟨at_ "x", 1, none⟩)
#guard match (step gated gateEntry badContext).rejectedInput with
  | some (.context "bad" (.bool true)) => true
  | _ => false

private def formulaEntry : State := play throwing (throwThenRecover.take 1)
#guard rollsBack throwing formulaEntry badContext (.expressionThrew ⟨at_ "price", 2, some 0⟩)

private def badDefault : Form := form [
  field "x" .number [⟨.default, ⟨[], fun _ => .threw⟩⟩]]

private def emptyLoad : Input := .load (.obj [])
#guard rollsBack badDefault {} emptyLoad (.expressionThrew ⟨at_ "x", 1, some 0⟩)
#guard (step badDefault (step badDefault {} emptyLoad).state (.write (at_ "x") (num 4))).outcome == .refused
#guard (step badDefault (step badDefault {} emptyLoad).state (.load (.obj [("x", num 4)]))).state.isOpen

private def badInjection : Form := form [
  field "go" .number [⟨.inject (by_ "answer"), ⟨[], fun r =>
    if int (r.headD none) == 1 then .threw else .keep⟩⟩],
  field "answer" .number [derived [by_ "go"] (fun r => 2 * int (r.headD none))]]

private def beforeInjection : Input := .load (.obj [("go", num 0)])
private def tryInjection : Input := .write (at_ "go") (num 1)
private def injectedEntry : State := play badInjection [beforeInjection]
#guard rollsBack badInjection injectedEntry tryInjection (.expressionThrew ⟨at_ "go", 1, some 0⟩)
#guard seen badInjection [beforeInjection, tryInjection, .write (at_ "go") (num 2)] ==
  some [("/go", n 2), ("/answer", n 4)]

private def badDeparture : Form := form [
  field "on" .boolean,
  field "x" .number [⟨.clear, ⟨[], fun r => if r.headD none == some (n 4) then .threw else .keep⟩⟩]
    (some ([by_ "on"], fun r => isOn (r.headD none)))]

private def showX : Input := .load (.obj [("on", bool true), ("x", num 4)])
private def hideX : Input := .write (at_ "on") (bool false)
private def departureEntry : State := play badDeparture [showX]
#guard rollsBack badDeparture departureEntry hideX (.expressionThrew ⟨at_ "x", 2, some 0⟩)
#guard seen badDeparture [showX, hideX, .write (at_ "x") (num 5), hideX] == some [("/on", .bool false)]

private def limitForm : Form := circle (fun x => 1 - x)
#guard (step limitForm (play limitForm (turnOn.take 1)) (.write (at_ "on") (bool true))).failure ==
  some (.equationLimit ⟨at_ "x", 3, some 0⟩)

example (opened : injectedEntry.isOpen = true) :
    injectedEntry.HasCompletedSettlement badInjection :=
  reachable_open_has_completed_settlement badInjection [beforeInjection] opened

#guard injectedEntry.isOpen

example (h : gateEntry.isOpen = true) : (step gated gateEntry badContext).state.isOpen = true :=
  step_keeps_open gated gateEntry badContext h

#guard gateEntry.isOpen

end AutomatonModel.RollbackScenes
