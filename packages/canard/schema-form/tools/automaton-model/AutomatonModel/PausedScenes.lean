import AutomatonModel.Hard

namespace AutomatonModel.PausedScenes
open Engine Hard Shape

private def whenOn : Option (List Ref × (List Reading → GateAnswer)) :=
  some ([by_ "on"], fun values => isOn (values.headD none))

private def switched (on : Bool) : Input := .write (at_ "on") (bool on)

private def item : Form := form [
  field "on" .boolean, field "rows" .array,
  { pattern := [.name "rows", .item], kind := .number,
    active := some ([.value 2 ["on"]], fun values => isOn (values.headD none)) }]

private def itemStart : Input := .load (.obj [("on", bool true), ("rows", .arr [num 1])])
private def hiddenItem : State := play item [itemStart, switched false]
private def overItem : Input := .write (at_ "rows") (.arr [num 9])
private def updateItem : Result := step item hiddenItem overItem
#guard updateItem.state.members (at_ "rows") == [0]
#guard updateItem.dropped == [⟨.item (at_ "rows") 0, .scalar (some (n 9)), .input⟩]
#guard seen item [itemStart, switched false, overItem, switched true] ==
  some [("/on", .bool true), ("/rows/0", n 1)]
#guard seen item [itemStart, switched false, .insert (at_ "rows") 0 (num 3), switched true] ==
  some [("/on", .bool true), ("/rows/0", n 3), ("/rows/1", n 1)]

private def momentary : Form := form [
  field "on" .boolean,
  field "flash" .number [derived [] (fun _ => 3)] whenOn,
  field "witness" .number [
    ⟨.derived, ⟨[by_ "flash"], fun r => if (r.headD none).isSome then .set (r.headD none) else .keep⟩⟩,
    ⟨.inject (by_ "on"), ⟨[], fun r => if (r.headD none).isSome then .set (some (.bool false)) else .keep⟩⟩]]

private def flashed : Result := step momentary (play momentary [.load (.obj [])]) (switched true)
#guard flashed.outcome == .finished
#guard show_ momentary flashed.state == some [("/on", .bool false), ("/witness", n 3)]
#guard flashed.state.cell (at_ "flash") == none
#guard flashed.dropped == [⟨at_ "flash", .scalar (some (n 3)), .formula (at_ "flash", 2, 0)⟩]

private def container : Form := form [
  field "on" .boolean, field "box" .object [] whenOn,
  { pattern := [.name "box", .name "q"], kind := .number },
  { pattern := [.name "box", .name "price"], kind := .number,
    rules := [derived [by_ "q"] (fun values => 2 * int (values.headD none))] }]

private def boxStart : Input := .load (.obj [("on", bool true), ("box", .obj [("q", num 1)])])
private def boxHidden : State := play container [boxStart, switched false]
private def boxWrite : Input := box [("q", num 9)]
private def ignored : Result := step container boxHidden boxWrite
#guard ignored.dropped == [⟨at_ "box", .object, .input⟩, ⟨.prop (at_ "box") "q", .scalar (some (n 9)), .input⟩]
#guard seen container [boxStart, switched false, boxWrite, switched true] ==
  some [("/on", .bool true), ("/box/q", n 1), ("/box/price", n 2)]

private def changing : Form := form [
  field "on" .boolean, field "kind" .boolean,
  field "x" .number [] (some ([by_ "on", by_ "kind"], fun values =>
    .selected (isOn (values.headD none) && !isOn (values[1]?.join)))),
  field "x" .string [⟨.default, ⟨[], fun _ => .set (some (t "new"))⟩⟩]
    (some ([by_ "on", by_ "kind"], fun values =>
      .selected (isOn (values.headD none) && isOn (values[1]?.join))))]

private def kindHistory : List Input :=
  [.load (.obj [("on", bool true), ("x", num 9)]), switched false,
    .write (at_ "kind") (bool true), switched true]
#guard (seen changing kindHistory).bind (·.lookup "/x") == some (t "new")
#guard (seen changing (kindHistory ++ [.write (at_ "kind") (bool false)])).bind (·.lookup "/x") == none

private def stageClaim : Form := form [field "x" .number [] whenOn, field "on" .boolean]
private def stageEntry : State :=
  play stageClaim [.load (.obj [("x", num 1), ("on", bool true)]), switched false]
private def stageWrite : Input := .write (at_ "x") (num 9)

/- A discarded input stamp is later than the restored claim, even when its owner is unchanged. -/
#guard ((stageEntry.place stageClaim stageWrite).cell (at_ "x")).map Cell.cause == some 3
#guard ((step stageClaim stageEntry stageWrite).state.cell (at_ "x")).map Cell.cause == some 1

private def returnsToText : Form := form [
  field "on" .boolean,
  field "x" .object [] whenOn, field "x" .string,
  { pattern := [.name "x", .name "q"], kind := .number,
    rules := [derived [] (fun _ => 9),
      ⟨.inject (.value 2 ["on"]), ⟨[], fun r =>
        if r.headD none == some (n 9) then .set (some (.bool false)) else .keep⟩⟩] }]

private def reshapedAndBack : List Input :=
  [.load (.obj [("on", bool false), ("x", str "kept")]), switched true]
#guard seen returnsToText reshapedAndBack == some [("/on", .bool false), ("/x", t "kept")]

private def roundTrip : Form := form [
  field "on" .boolean,
  field "x" .number [derived [] (fun _ => 9),
    ⟨.inject (by_ "on"), ⟨[], fun r =>
      if r.headD none == some (n 9) then .set (some (.bool false)) else .keep⟩⟩] whenOn,
  field "x" .string [] (some ([by_ "on"], fun r => !isOn (r.headD none)))]
private def attemptsOtherKind : Result :=
  step roundTrip (play roundTrip [.load (.obj [("x", str "kept")])]) (switched true)
#guard (show_ roundTrip attemptsOtherKind.state).bind (·.lookup "/x") == some (t "kept")
#guard attemptsOtherKind.dropped == [⟨at_ "x", .scalar (some (n 9)), .formula (at_ "x", 2, 0)⟩]

private def hideAfterRemove : Form := form [
  field "on" .boolean,
  { (field "rows" .array [] whenOn) with origin := some {
      rank := ⟨[], 2⟩, output := { omitEmpty := some false }, settings := [.omitEmpty] } },
  { pattern := [.name "rows", .item], kind := .number },
  field "length" .number [
    ⟨.derived, ⟨[.count 1 ["rows"]], fun r =>
      if (r.headD none).isSome then .set (r.headD none) else .keep⟩⟩,
    ⟨.inject (by_ "on"), ⟨[], fun r =>
      if r.headD none == some (n 0) then .set (some (.bool false)) else .keep⟩⟩]]

private def removedResult : Result := step hideAfterRemove
  (play hideAfterRemove [.load (.obj [("on", bool true), ("rows", .arr [num 1])])])
  (.remove (at_ "rows") 0)
private def removed : State := removedResult.state
#guard removedResult.dropped == []
#guard show_ hideAfterRemove removed == some [("/on", .bool false), ("/length", n 0)]
#guard removed.members (at_ "rows") == []
#guard (step hideAfterRemove removed (switched true)).state.members (at_ "rows") == []

private def firstAnswerThenInjection : Form := form [
  field "on" .boolean [⟨.inject (by_ "price"), ⟨[], fun r =>
    if isOn (r.headD none) then .set (some (n 9)) else .keep⟩⟩],
  field "price" .number [derived [] (fun _ => 2)] whenOn]
private def firstAnswer : Result :=
  step firstAnswerThenInjection (play firstAnswerThenInjection [.load (.obj [("on", bool false)])]) (switched true)

#guard firstAnswer.log.map Claimed.value == [some (n 2), some (n 9)]
#guard (show_ firstAnswerThenInjection firstAnswer.state).bind (·.lookup "/price") == some (n 9)

private def initializes (missing : Bool) (onRules : List Rule := []) : Form := form [
  field "on" .boolean onRules,
  field "price" .number [⟨.default, ⟨[], fun _ => if missing then .keep else .set (some (n 7))⟩⟩,
    derived [] (fun _ => 2)] whenOn]

private def startsWith (F : Form) (data : List (String × Tree)) : Reading :=
  (seen F [.load (.obj (("on", bool false) :: data)), switched true]).bind (·.lookup "/price")

#guard startsWith (initializes false) [("price", num 11)] == some (n 11)
#guard startsWith (initializes false) [] == some (n 7)
#guard startsWith (initializes true) [] == some (n 2)

private def afterInitialization : Form := initializes false [
  ⟨.inject (by_ "price"), ⟨[], fun r => if isOn (r.headD none) then .set (some (n 9)) else .keep⟩⟩]
#guard startsWith afterInitialization [("price", num 11)] == some (n 9)
#guard startsWith afterInitialization [] == some (n 9)

private def reservesAnItem : Form := form [
  field "on" .boolean, field "x" .number [] whenOn, field "temporary" .boolean,
  field "rows" .array [] (some ([by_ "temporary"], fun r => isOn (r.headD none))),
  { pattern := [.name "rows", .position 0], kind := .number,
    rules := [⟨.default, ⟨[], give (fun _ => 7)⟩⟩,
      ⟨.inject (.value 2 ["temporary"]), ⟨[], fun r =>
        if r.headD none == some (n 7) then .set (some (.bool false)) else .keep⟩⟩] }]

private def beforeReservation : State := play reservesAnItem [
  .load (.obj [("on", bool true), ("x", num 3), ("temporary", bool false)])]
private def withoutX : State := (step reservesAnItem beforeReservation
  (.write .root (.obj [("on", bool false), ("temporary", bool true)]))).state
private def withX : State := (step reservesAnItem withoutX (switched true)).state

#guard (show_ reservesAnItem withoutX).bind (·.lookup "/x") == none
#guard (show_ reservesAnItem withX).bind (·.lookup "/x") == none
#guard withX.cells.length + 1 == beforeReservation.cells.length
#guard withX.cells.all (fun (slot, cell) => (beforeReservation.cell slot).map Cell.content == some cell.content)
#guard (beforeReservation.nextItem, withX.nextItem) == (0, 1)

private def onNumber (target : String) (value : Data) : Rule :=
  ⟨.inject (by_ target), ⟨[], fun r => if r.headD none == some (n 1) then .set (some value) else .keep⟩⟩

private def hidesAfterLayer : Form := form [
  field "on" .boolean, field "p" .number [] whenOn,
  field "go" .number [onNumber "on" (.bool false), onNumber "p" (n 8)]]
private def visibleP : Input := .load (.obj [("on", bool true), ("p", num 1)])
private def runGo : Input := .write (at_ "go") (num 1)
private def layerHide : Result := step hidesAfterLayer (play hidesAfterLayer [visibleP]) runGo

#guard layerHide.isFinished && layerHide.dropped.isEmpty
#guard (layerHide.state.cell (at_ "p")).map Cell.content == some (.scalar (some (n 8)))
#guard (seen hidesAfterLayer [visibleP, runGo, switched true]).bind (·.lookup "/p") == some (n 8)

private def hidesTwice (repeats : Bool := false) : Form := form [
  field "on" .boolean, field "p" .number [] whenOn,
  field "go" .number [onNumber "on" (.bool false), onNumber "middle" (n 1)],
  field "middle" .number [onNumber "p" (n 99), onNumber "on" (.bool true), onNumber "last" (n 1)],
  field "last" .number (if repeats then [onNumber "p" (n 99), onNumber "on" (.bool false)]
    else [onNumber "on" (.bool false)])]
private def twiceHidden : Result := step (hidesTwice false) (play (hidesTwice false) [visibleP]) runGo
private def sameValueBeforeHide : Result := step (hidesTwice true) (play (hidesTwice true) [visibleP]) runGo

#guard twiceHidden.isFinished
#guard (twiceHidden.state.cell (at_ "p")).map Cell.content == some (.scalar (some (n 99)))
#guard twiceHidden.dropped == []
#guard sameValueBeforeHide.isFinished &&
  (sameValueBeforeHide.state.cell (at_ "p")).map Cell.content == some (.scalar (some (n 99)))

private def observesBeforeHide : Form := form [
  field "on" .boolean, field "p" .number [derived [by_ "q"] (fun r => 2 * int (r.headD none))] whenOn,
  field "q" .number [⟨.inject (by_ "on"), ⟨[], fun r =>
    if r.headD none == some (n 5) then .set (some (.bool false)) else .keep⟩⟩]]
private def beforeObserve : State := play observesBeforeHide [
  .load (.obj [("on", bool true), ("q", num 1)])]
private def observed : Result := step observesBeforeHide beforeObserve (.write (at_ "q") (num 5))
private def resumed : Result := step observesBeforeHide observed.state (switched true)

#guard observed.isFinished && observed.formulaQuestions.length == 1
#guard (observed.state.cell (at_ "p")).map Cell.content == some (.scalar (some (n 10)))
#guard resumed.isFinished && resumed.formulaQuestions.isEmpty
#guard (show_ observesBeforeHide resumed.state).bind (·.lookup "/p") == some (n 10)

private def pClaim (state : State) : Option (Content × Option Kind) :=
  (state.cell (at_ "p")).map (fun c => (c.content, c.kind))

private def pWriteAndOn (on : Bool) : Input :=
  .write .root (.obj [("on", bool on), ("p", num 8)])

#guard pClaim (play hidesAfterLayer [visibleP, pWriteAndOn false]) ==
  pClaim (play hidesAfterLayer [visibleP, .write (at_ "p") (num 8), switched false])

#guard pClaim (play hidesAfterLayer [visibleP, pWriteAndOn false]) !=
  pClaim (play hidesAfterLayer [visibleP, .write (at_ "p") (num 8), .write .root (.obj [("on", bool false)])])

#guard pClaim (play hidesAfterLayer [visibleP, .write .root (.obj [("on", bool false)])]) == none
#guard pClaim (play hidesAfterLayer [visibleP, .write .root (.obj [("on", bool true)]), switched false]) == none

private def deriveThenHide : Form := form [
  field "on" .boolean, field "q" .number,
  field "p" .number [derived [by_ "q"] (fun r => 2 * int (r.headD none))] whenOn]
private def derivedStart : Input := .load (.obj [("on", bool true), ("q", num 1)])
private def typedAndQ (on : Bool) : Input :=
  .write .root (.obj [("on", bool on), ("q", num 5), ("p", num 9)])

#guard (pClaim (play deriveThenHide [derivedStart, typedAndQ false])).map Prod.fst == some (.scalar (some (n 9)))
#guard (pClaim (play deriveThenHide [derivedStart, typedAndQ true, switched false])).map Prod.fst ==
  some (.scalar (some (n 10)))

private def growsWhileShown : Form := form [
  field "on" .boolean, field "grow" .boolean, field "rows" .array [] whenOn,
  { pattern := [.name "rows", .position 2], kind := .number,
    active := some ([.value 2 ["grow"]], fun r => isOn (r.headD none)),
    rules := [derived [] (fun _ => 9)] }]
private def emptyBeforeGrowth : Input :=
  .load (.obj [("on", bool true), ("grow", bool false), ("rows", .arr [])])
private def writesEmptyRows (on : Bool) : Input :=
  .write .root (.obj [("on", bool on), ("grow", bool true), ("rows", .arr [])])

#guard (play growsWhileShown [emptyBeforeGrowth, writesEmptyRows false]).members (at_ "rows") == []
#guard ((play growsWhileShown [emptyBeforeGrowth, writesEmptyRows true, switched false]).members
  (at_ "rows")).length == 3

private def numberThenText : Form := form [
  field "on" .boolean, field "text" .boolean,
  field "p" .number [] (some ([by_ "on", by_ "text"], fun r => isOn (r.headD none) && !isOn (r[1]?.join))),
  field "p" .string [] (some ([by_ "on", by_ "text"], fun r => isOn (r.headD none) && isOn (r[1]?.join)))]
private def colored (on text : Bool) : Input :=
  .write .root (.obj [("on", bool on), ("text", bool text), ("p", num 8)])

#guard pClaim (play numberThenText [visibleP, colored false true]) == some (.scalar (some (n 8)), some .number)
#guard pClaim (play numberThenText [visibleP, colored true true, switched false]) ==
  some (.scalar (some (n 8)), some .string)

private def movedBeforeHiding : Form := form [
  field "on" .boolean, field "rows" .array [] whenOn,
  { pattern := [.name "rows", .item], kind := .number },
  { pattern := [.name "rows", .position 0], kind := .number, rules := [
    ⟨.inject (.value 0 []), ⟨[], fun r => if r.headD none == some (n 2) then .set (some (n 9)) else .keep⟩⟩,
    ⟨.inject (.value 2 ["on"]), ⟨[], fun r => if r.headD none == some (n 2) then .set (some (.bool false)) else .keep⟩⟩] }]

private def removeFirst : Result := step movedBeforeHiding
  (play movedBeforeHiding [.load (.obj [("on", bool true), ("rows", .arr [num 1, num 2])])])
  (.remove (at_ "rows") 0)

#guard removeFirst.isFinished && removeFirst.dropped.isEmpty
#guard (removeFirst.state.cell (.item (at_ "rows") 1)).map Cell.content == some (.scalar (some (n 9)))
#guard (show_ movedBeforeHiding (step movedBeforeHiding removeFirst.state (switched true)).state).bind
  (·.lookup "/rows/0") == some (n 9)

end AutomatonModel.PausedScenes
