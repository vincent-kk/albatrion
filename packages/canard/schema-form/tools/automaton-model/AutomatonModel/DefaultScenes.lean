import AutomatonModel.Hard

namespace AutomatonModel.DefaultScenes
open Engine Hard Shape

private def guarded (supplies : Bool) : Form := form [
  field "on" .boolean, field "q" .number,
  field "v" .number
    [⟨.default, ⟨[], fun _ => if supplies then .set (some (n 7)) else .keep⟩⟩,
      derived [by_ "q"] (fun reads => int (reads.headD none) * 2)]
    (some ([by_ "on"], fun reads => isOn (reads.headD none)))]

private def start : Input := .load (.obj [("on", bool false), ("q", num 2)])
private def openPlace : Input := .write (at_ "on") (bool true)
private def ordinaryDefault : Result := step (guarded true) (play (guarded true) [start]) openPlace
private def defaultDeclines : Result := step (guarded false) (play (guarded false) [start]) openPlace

#guard (show_ (guarded true) ordinaryDefault.state).bind (·.lookup "/v") == some (n 7)
#guard ordinaryDefault.formulaQuestions.isEmpty
#guard (show_ (guarded false) defaultDeclines.state).bind (·.lookup "/v") == some (n 4)
#guard defaultDeclines.formulaQuestions.length == 1
#guard (seen (guarded true) [start, openPlace, .write (at_ "q") (num 3)]).bind (·.lookup "/v") == some (n 6)

private def inserted : Form := form [
  field "rows" .array,
  { pattern := [.name "rows", .item], kind := .number,
    rules := [derived [] (fun _ => 2), ⟨.default, ⟨[], give (fun _ => 7)⟩⟩] }]
private def newItem : Result :=
  step inserted (play inserted [.load (.obj [("rows", .arr [])])]) (.insert (at_ "rows") 0 (.leaf none))
#guard show_ inserted newItem.state == some [("/rows/0", n 7)]
#guard newItem.formulaQuestions.isEmpty

private def tuplePosition : Declaration :=
  { pattern := [.name "rows", .position 0], kind := .number, rules := [derived [.value 0 []] (fun _ => 4)] }

private def emptyRows : Input := .load (.obj [("rows", .arr [])])
private def selfMaterializes : Form := form [field "rows" .array, tuplePosition]
private def formed := step selfMaterializes {} emptyRows

#guard show_ selfMaterializes formed.state == some [("/rows/0", n 4)]
#guard formed.formulaQuestions.length == 1 && formed.log.map Claimed.value == [some (n 4)]

private def waitsForItself : Form := form [field "rows" .array, tuplePosition,
  { pattern := [.name "rows", .position 0], kind := .number,
    active := some ([.value 0 []], fun r => r == [some (n 4)]),
    rules := [⟨.default, ⟨[], give fun _ => 2⟩⟩] }]
#guard (step waitsForItself {} emptyRows).outcome == .failed

private def newlyBound : Form :=
  { form [field "rows" .array,
    { pattern := [.name "rows", .item], kind := .number, rules := [derived [] (fun _ => 3)] },
    { pattern := [.name "rows", .position 20], kind := .number, rules := [derived [] (fun _ => 4)] }]
    with limit := 1 }
#guard (step newlyBound {} emptyRows).isFinished

private def arrayLoop : Form := form [field "a" .array, field "b" .array,
  { pattern := [.name "a", .position 0], kind := .number,
    rules := [derived [.count 2 ["b"]] fun reads => int (reads.headD none)] },
  { pattern := [.name "b", .position 0], kind := .number,
    rules := [derived [.count 2 ["a"]] fun reads => int (reads.headD none)] }]
private def filled := step arrayLoop {} (.load (.obj []))
#guard show_ arrayLoop filled.state == some [("/a/0", n 1), ("/b/0", n 1)]
#guard filled.state.members (at_ "a") == [0] && filled.state.members (at_ "b") == [1]
#guard filled.formulaQuestions.length == 2

private def withClear : Form := form [field "v" .number [derived [] (fun _ => 4)]]
private def supplied : Result := step withClear {} (.load (.obj [("v", num 9)]))
private def cleared : Result := step withClear supplied.state (.write (at_ "v") (.leaf none))

/- A supplied value establishes the subscription without asking. An explicit clear preserves that tuple. -/
#guard supplied.asked.isEmpty && cleared.asked.isEmpty
#guard cleared.isFinished && cleared.state.live.any (·.slot == at_ "v")
#guard (show_ withClear cleared.state).bind (·.lookup "/v") == none

end AutomatonModel.DefaultScenes
