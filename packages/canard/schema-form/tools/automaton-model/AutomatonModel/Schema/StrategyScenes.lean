import AutomatonModel.Schema.OutputScenes

namespace AutomatonModel.Schema.StrategyScenes
open Engine Hard Scenes OutputScenes Shape

def modeIsTerminal : Predicate :=
  ([.value 1 ["close"]], fun xs => isOn (xs.headD none))

def chooseTerminal : Keyword := .options { terminal := some (some true) }
def chooseBranch : Keyword := .options { terminal := some (some false) }

def switchBox (children : List (String × Authored)) : Authored := root [.properties [
  ("close", scalar .boolean), ("show", scalar .boolean), ("q", scalar .number),
  ("box", scalar .object [.properties children, .if_ modeIsTerminal,
    .then_ (.schema [chooseTerminal])])]]

def hiddenText (initial : Option Tree) : Authored :=
  scalar .string ([.controls { active := some (some ([.value 2 ["show"]], fun xs => isOn (xs.headD none))) }] ++
    initial.toList.map (fun value => .default (some value)))

def switchMode (value : Bool) : Input := .write (at_ "close") (bool value)
def showHidden (value : Bool) : Input := .write (at_ "show") (bool value)
def writeNumber (value : Int) : Input := .write (at_ "q") (num value)
def boxInput (fields : List (String × Tree)) : Input := .write (at_ "box") (.obj fields)

def reloadBox (initial : Option Tree) : Authored :=
  switchBox [("n", scalar .number), ("h", hiddenText initial)]

def submitted (shown : Bool) : Input :=
  load [("close", bool false), ("show", bool shown), ("box", .obj [("n", num 1), ("h", str "H")])]

def boxReading (authored : Authored) (inputs : List Input) : Reading :=
  (output authored inputs).bind (·.at [.property "box"])

def hReading (authored : Authored) (inputs : List Input) : Reading :=
  (boxReading authored inputs).bind (·.at [.property "h"])

private def toggleCycle (shown : Bool) : List Input :=
  [submitted shown, switchMode true, switchMode false, showHidden true]

-- MODEL.md 82, 335 and the owner's pause decision.
#guard hReading (reloadBox none) (toggleCycle false) == none
#guard hReading (reloadBox (some (str "D"))) (toggleCycle false) == some (t "D")
#guard hReading (reloadBox none)
  [submitted false, switchMode true, boxInput [("n", num 1), ("h", str "X")],
    switchMode false, showHidden true] == some (t "X")
#guard hReading (reloadBox none) (toggleCycle true) == some (t "H")

private def calculatedChild := scalar .number [.controls {
  derived := some (some ⟨[.value 2 ["q"]], give fun rs => 2 * int (rs.headD none)⟩) }]

private def closedDuringWrite : Authored := switchBox [
  ("text", scalar .string), ("n", calculatedChild), ("h", hiddenText none), ("missing", scalar .object [])]

private def original : Input := load [("q", num 4), ("close", bool false), ("show", bool false),
  ("box", .obj [("text", str ""), ("n", num 9), ("h", str "H"),
    ("extra", num 9), ("missing", num 6)])]

-- MODEL.md 140 and 335. Working branch reads feed the closing payload.
#guard boxReading closedDuringWrite [original,
  .merge .root (.obj [("q", num 7), ("close", bool true)])] ==
  some (Data.obj [("text", t ""), ("n", n 14), ("missing", Data.obj []), ("extra", n 9)])

private def terminalArray : Authored := scalar .array
  [.items (scalar .number []), .options {
    terminal := some (some true)
    omitTrailingEmpty := some (some true) }]
private def arrayInput := Input.load (.arr [str "raw", .leaf (some .null)])
#guard output terminalArray [arrayInput] == some (Data.arr [t "raw", .null])
#guard output terminalArray [arrayInput, .insert .root 1 (str "middle"),
  .push .root (str "last"), .remove .root 0, .pop .root] ==
  some (Data.arr [t "middle", .null])
#guard output terminalArray [arrayInput, .clear .root] == some (Data.arr [])
#guard output terminalArray [arrayInput, .write (.vacant .root 0) (str "new")] ==
  some (Data.arr [t "raw", .null])

private def silentChild : Authored := scalar .string [.controls {
  active := some (some ([], fun _ => .threw)),
  default := some (some ⟨[], fun _ => .threw⟩) }]
private def staticBox : Authored := scalar .object [chooseTerminal, .properties [("h", silentChild)]]
#guard (run staticBox [.load (.obj [("h", str "A")])]).any fun (_, s) =>
  s.isOpen && s.live.map (·.slot) == [.root] && s.cell (at_ "h") == none &&
    s.out == Data.obj [("h", t "A")]

private def send (target : String) (whenTrue : Bool) : Ref × Formula :=
  (by_ target, ⟨[.value 0 []], fun reads =>
    if isOn (reads.headD none) then .set (some (.bool whenTrue)) else .keep⟩)

private def observedClose := scalar .boolean [.controls {
  derived := some (some ⟨[.value 1 ["box", "text"]], fun reads =>
    .set (some (.bool (reads.headD none).isSome))⟩)
  injectTo := some (some [send "close" false]) }]

private def communicatingBox : Authored := root [.properties [
  ("close", scalar .boolean),
  ("go", scalar .boolean [.controls { injectTo := some (some [send "close" true]) }]),
  ("saw", observedClose),
  ("box", scalar .object [.properties [("text", scalar .string [])],
    .if_ modeIsTerminal, .then_ (.schema [chooseTerminal])])]]

private def communicatingInput := load [("close", bool false), ("go", bool false),
  ("box", .obj [("text", str "")])]

-- MODEL.md 335. The intermediate terminal reading wakes the reopening handler.
#guard (run communicatingBox [communicatingInput, .write (at_ "go") (bool true)]).any
  (fun (_, s) => s.live.any (·.slot == .prop (at_ "box") "text") &&
    (s.cell (.prop (at_ "box") "text")).any (·.content == .scalar (some (t ""))))

private def editAndReopen := scalar .boolean [.controls {
  derived := some (some ⟨[.value 1 ["box", "text"]], fun reads =>
    .set (some (.bool (reads.headD none).isSome))⟩)
  injectTo := some (some [
    (.value 1 ["box", "text"], ⟨[.value 0 []], fun reads =>
      if isOn (reads.headD none) then .set (some (t "B")) else .keep⟩),
    send "close" false]) }]

private def writeDuringRoundTrip : Authored := root [.properties [
  ("close", scalar .boolean),
  ("go", scalar .boolean [.controls { injectTo := some (some [send "close" true]) }]),
  ("saw", editAndReopen),
  ("box", scalar .object [.properties [("text", scalar .string [])],
    .if_ modeIsTerminal, .then_ (.schema [chooseTerminal])])]]

-- MODEL.md 335. A handler cannot address the payload of a terminal during the round trip.
#guard boxReading writeDuringRoundTrip [communicatingInput, .write (at_ "go") (bool true)] == none

private def tagged (tag : String) (mode : Keyword) : Authored := .schema [.properties [
  ("tag", .schema [.constraint (.const (str tag))]),
  ("box", .schema [mode])]]

private def strategyByTag : Authored := root [
  .properties [("tag", scalar .string), ("box", scalar .object [.properties [("n", scalar .number [])]])],
  .discriminator ⟨"tag", []⟩,
  .oneOf [tagged "T" chooseTerminal, tagged "B" chooseBranch]]

private def taggedLoad := load [("tag", str "T"), ("box", .obj [("n", str "2")])]
#guard boxReading strategyByTag [taggedLoad] == some (Data.obj [("n", t "2")])
#guard boxReading strategyByTag [taggedLoad, .write (at_ "tag") (str "B")] ==
  some (Data.obj [("n", n 2)])

private def voteConflict : Authored := scalar .object [
  .properties [("n", scalar .number [])],
  .options { namedInputIsTerminal := true },
  .allOf [.schema [chooseBranch]]]
#guard output voteConflict [.load (.obj [("n", str "2")])] == some (Data.obj [("n", n 2)])

private def muteBox : Authored := scalar .object [
  chooseTerminal, .controls { active := some (some ([by_ "show"], fun r => isOn (r.headD none))) },
  .properties [("n", scalar .number [])]]

private def hiddenStatic : Authored :=
  root [.properties [("show", scalar .boolean), ("box", muteBox)]]
#guard (run hiddenStatic [load [("show", bool false), ("box", .obj [("n", str "2")])]]).any fun (c, s) =>
  s.isOpen && s.cell (.prop (at_ "box") "n") == none &&
    (s.inactiveValues c.form .root).any (·.value == Data.obj [("n", t "2")])
#guard boxReading hiddenStatic
  [load [("show", bool false), ("box", .obj [("n", str "2")])], showHidden true] ==
  some (Data.obj [("n", t "2")])

private def switchingArray : Authored := root [.properties [
  ("close", scalar .boolean),
  ("rows", scalar .array [.items (scalar .number []), .if_ modeIsTerminal,
    .then_ (.schema [chooseTerminal])])]]

private def loadedRows := load [("close", bool false), ("rows", .arr [num 1])]
#guard (run switchingArray [loadedRows, switchMode true]).any fun (c, s) =>
  (step c.form s (.write (.item (at_ "rows") 0) (num 9))).outcome == .refused
#guard (run switchingArray [loadedRows, switchMode true, switchMode false]).any fun (_, s) =>
  !(s.members (at_ "rows")).contains 0 &&
    (s.out.at [.property "rows"]) == some (.arr [n 1])

private def echoDuringRoundTrip : Authored :=
  match communicatingBox with
  | .schema keys => .schema (keys ++ [.allOf [.schema [.properties [("echo", scalar .number [
      .controls { derived := some (some ⟨[.value 1 ["box", "text"]], give fun reads =>
        if (reads.headD none).isSome then 1 else 0⟩) }])]]]])
private def echoStart := load [("close", bool false), ("go", bool false), ("echo", num 9),
  ("box", .obj [("text", str "")])]
-- A reader can consume the temporary published representation between two Solve calls.
#guard (output echoDuringRoundTrip [echoStart, .write (at_ "go") (bool true)]).bind
  (·.at [.property "echo"]) == some (n 0)
#guard (output echoDuringRoundTrip [echoStart]).bind (·.at [.property "echo"]) == some (n 9)

private def hiddenHost : Authored := root [.properties [
  ("close", scalar .boolean), ("show", scalar .boolean), ("host", scalar .boolean),
  ("box", scalar .object [
    .controls { active := some (some ([by_ "host"], fun r => isOn (r.headD none))) },
    .properties [("h", hiddenText none)], .if_ modeIsTerminal, .then_ (.schema [chooseTerminal])])]]

private def hiddenHostLoad := load [("close", bool false), ("show", bool false), ("host", bool true),
  ("box", .obj [("h", str "H")])]
private def showHost (shown : Bool) := Input.write (at_ "host") (bool shown)
-- MODEL.md 98 and 335. A branch can close in the Solve that readmits it.
#guard hReading hiddenHost [hiddenHostLoad, showHost false, switchMode true, showHost true,
  switchMode false, showHidden true] == none
#guard hReading hiddenHost [hiddenHostLoad, switchMode true, boxInput [("h", str "X")],
  showHost false, switchMode false, showHost true, showHidden true] == some (t "X")

private def rejectedChild : Authored :=
  switchBox [("n", scalar .number [.default (some (num 3))]), ("plain", scalar .string [])]
private def badChild := load [("close", bool false), ("box", .obj [("n", str "bad"), ("plain", str "P")])]
#guard (run rejectedChild [badChild, .write (.prop (at_ "box") "n") (str "bad"),
    switchMode true, switchMode false]).any (fun (_, s) =>
      s.out.at [.property "box", .property "n"] == some (n 3))

private def filledOnlyAtClose : Authored := switchBox [("n", scalar .number [.controls {
  derived := some (some ⟨[.value 2 ["q"]], fun reads =>
    match reads.headD none with
    | some (.num q) => .set (some (n (2 * q)))
    | _ => .keep⟩) }])]
#guard boxReading filledOnlyAtClose [load [("close", bool false)],
  .merge .root (.obj [("close", bool true), ("q", num 5)]), writeNumber 7, switchMode false] ==
  some (Data.obj [("n", n 10)])

private def throwsOnlyIfRead : Authored := switchBox [("n", scalar .number [.controls {
  derived := some (some ⟨[.value 2 ["q"]], fun rs =>
    if rs.headD none == some (n 7) then .threw else .set (some (n 1))⟩) }])]
private def beforeThrow := load [("close", bool false), ("q", num 1)]
-- MODEL.md 140. A supplied whole replacement needs no branch evaluation.
#guard boxReading throwsOnlyIfRead [beforeThrow,
  .write .root (.obj [("close", bool true), ("q", num 7), ("box", .obj [("n", str "7")])])] ==
  some (Data.obj [("n", t "7")])
#guard (run throwsOnlyIfRead [beforeThrow]).any fun (compiled, state) =>
  let result := step compiled.form state (.merge .root (.obj [("close", bool true), ("q", num 7)]))
  match result.failure with
  | some (.closingBranch (.expressionThrew _)) => result.outcome == .failed && result.state == state
  | _ => false

private def absentChildRefills : Authored := switchBox [
  ("sub", scalar .object [.options { omitEmpty := some (some false) },
    .properties [("n", scalar .number [.default (some (num 3))])]])]
private def absentChild := [load [("close", bool false)],
  .write (.prop (.prop (at_ "box") "sub") "n") (.leaf none)]
-- A new lifetime may fill an absent descendant of a previously shown container.
#guard boxReading absentChildRefills absentChild == some (Data.obj [("sub", Data.obj [])])
#guard boxReading absentChildRefills (absentChild ++ [switchMode true, switchMode false]) ==
  some (Data.obj [("sub", Data.obj [("n", n 3)])])

-- Preparing an opening may reserve new array identities before the gate has switched.
#guard (run switchingArray [loadedRows, switchMode true]).any fun (compiled, state) =>
  let changed := Input.context "unrelated" (n 1)
  ((state.inputWork compiled.form changed).state.members (at_ "rows")) !=
    ((state.place compiled.form changed).members (at_ "rows"))

private def pausingArray : Authored := root [.properties [
  ("close", scalar .boolean), ("show", scalar .boolean),
  ("rows", scalar .array [
    .controls { active := some (some ([by_ "show"], fun r => isOn (r.headD none))) },
    .items (scalar .number []), .if_ modeIsTerminal, .then_ (.schema [chooseTerminal])])]]

private def beforeArrayPause := [
  load [("close", bool false), ("show", bool true), ("rows", .arr [num 1])], switchMode true]

-- The terminal data is the same in both histories. Their reserved item IDs differ.
#guard (run pausingArray beforeArrayPause).any fun (compiled, before) =>
  let colocated := step compiled.form before
    (.merge .root (.obj [("show", bool false), ("rows", .arr [num 2])]))
  let written := step compiled.form before (.write (at_ "rows") (.arr [num 2]))
  let split := step compiled.form written.state (showHidden false)
  let keep := fun (state : State) => (state.heldValues compiled.form).lookup (at_ "rows")
  colocated.isFinished && written.isFinished && split.isFinished &&
    colocated.log.isEmpty && written.log.isEmpty && split.log.isEmpty &&
    colocated.state.members (at_ "rows") != split.state.members (at_ "rows") &&
    keep colocated.state == some (Data.arr [n 2]) && keep split.state == some (Data.arr [n 2])

end AutomatonModel.Schema.StrategyScenes
