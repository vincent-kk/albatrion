import AutomatonModel.Hard
import AutomatonModel.Engine.InitializationProofs

namespace AutomatonModel.Schema.InitializationScenes
open Engine Hard
open Shape (Slot)

private def obj (fields : List (String × Authored)) (more : List Keyword := []) : Authored :=
  .schema ([.type [.object], .properties fields] ++ more)

private def typed (kind : Kind) (more : List Keyword := []) : Authored :=
  .schema (.type [kind] :: more)

private def defaultNum (value : Int) : Authored := typed .number [.default (some (num value))]

private def content (schema : Authored) (inputs : List Input) (address : List AddressStep := []) : Reading :=
  (Schema.compile schema).toOption.bind fun c => (play c.form inputs).out.at address

private def row (qty : Option Int := none) : Tree :=
  .obj (qty.toList.map fun q => ("qty", num q))

private def rows := typed .array [.default (some (.arr [row (some 1)])),
  .items (obj [("qty", defaultNum 5), ("price", defaultNum 10)])]

private def rowForm := obj [("rows", rows)]
private def rowOut (q p : Int) : Data := Data.obj [("qty", n q), ("price", n p)]
private def rowsAt (its : Option (List Tree)) : Input :=
  .load (.obj (its.toList.map fun items => ("rows", Tree.arr items)))
private def atRows (inputs : List Input) := content rowForm inputs [.property "rows"]

-- MODEL.md 396–401. Each level supplies only the portions still empty.
#guard atRows [rowsAt none] == some (Data.arr [rowOut 1 10])
#guard atRows [rowsAt (some [row (some 3), row none])] == some (Data.arr [rowOut 3 10, rowOut 5 10])
#guard atRows [rowsAt (some [row none])] == some (Data.arr [rowOut 1 10])
#guard atRows [rowsAt (some [])] == none
#guard atRows [rowsAt (some []), .push (at_ "rows") (row none)] == some (Data.arr [rowOut 5 10])

-- Decision 71. A moved member keeps its own starting value, and a container restores its original extent.
private def firstList := rowsAt (some [row (some 3), row (some 4)])
private def shift := Input.insert (at_ "rows") 0 (row (some 8))
private def firstOld := Slot.item (at_ "rows") 0
#guard atRows [firstList, shift, .write (.prop firstOld "qty") (num 99), .resetPart firstOld] ==
  some (Data.arr [rowOut 8 10, rowOut 3 10, rowOut 4 10])
#guard atRows [firstList, shift, .remove (at_ "rows") 1, .resetPart (at_ "rows")] ==
  some (Data.arr [rowOut 3 10, rowOut 4 10])
#guard atRows [firstList, .remove (at_ "rows") 0, .resetPart firstOld] ==
  some (Data.arr [rowOut 4 10])
#guard (Schema.compile rowForm).toOption.any fun c =>
  let s := play c.form [firstList, .remove (at_ "rows") 0]
  let refused := step c.form s (.resetPart firstOld)
  refused.state == s && refused.refusal == some (.detached firstOld)

private def qtyOutside := typed .number [.controls {
  derived := some (some ⟨[.value 2 ["outside"]], fun rs => .set (rs.headD none)⟩) }]
private def outsideTotal := typed .number [.controls {
  derived := some (some ⟨[.value 1 ["group", "qty"]], fun rs => .set (rs.headD none)⟩) }]
private def related (reverse : Bool) : Authored :=
  let fields := [("group", obj [("qty", qtyOutside)]),
    ("outside", typed .number), ("total", outsideTotal)]
  obj (if reverse then fields.reverse else fields)

private def setOutside (value : Int) : Input := .write (at_ "outside") (num value)
private def writeInside (value : Int) : Input := .write (.prop (at_ "group") "qty") (num value)
private def resetGroup := Input.resetPart (at_ "group")
private def startOutside (value : Int) : Tree := .obj [("outside", num value)]

-- MODEL.md 408–411. The reset formula reads outside, and an outside formula reads its result.
#guard [false, true].all fun reverse =>
  content (related reverse) [.load (startOutside 2), setOutside 4, writeInside 99, resetGroup]
    [.property "total"] == some (n 4)
#guard [false, true].all fun reverse =>
  content (related reverse) [.load (startOutside 2), .reset (some (startOutside 5)),
    setOutside 7, writeInside 99, resetGroup] [.property "total"] == some (n 7)

private def nullableBox := obj [("h", defaultNum 8)] [.nullable true]
private def handler (ref : Ref) (value : Data) : Authored :=
  typed .boolean [.controls {
    injectTo := some (some [(ref, ⟨[], fun rs =>
      if isOn (rs.headD none) then .set (some value) else .keep⟩)]) }]
private def compound := obj [
  ("send", handler (by_ "box") (Data.obj [("extra", n 999), ("other", n 2),
    ("keep", n 99), ("fill", n 8)])),
  ("box", obj [("keep", typed .number), ("fill", typed .number)])]
private def initialBox := Input.load (.obj [("send", bool true),
  ("box", .obj [("extra", num 2), ("keep", num 7)])])
#guard content compound [initialBox] [.property "box"] ==
  some (Data.obj [("keep", n 7), ("fill", n 8), ("extra", n 2)])
private def holdsNull := obj [
  ("send", handler (.value 1 ["box", "h"]) (n 3)), ("box", nullableBox)]
#guard content holdsNull [.load (.obj [("send", bool true), ("box", .leaf (some .null))])]
    [.property "box"] == some .null

private def gatedDefault := obj [
  ("a", typed .boolean),
  ("b", typed .number [.default (some (num 1)), .controls {
    active := some (some ([by_ "a"], fun rs => .selected (!isOn (rs.headD none)))) }]),
  ("e", obj [] [.default (some (.obj [])), .options { omitEmpty := some (some false) }]),
  ("c", typed .number [.controls { derived := some (some ⟨[by_ "b"], fun r => .set (r.headD none)⟩) }])]
  [.allOf [.schema [.controls { active := some (some ([.value 0 ["e"]], fun rs =>
    .selected ((rs.headD none).isSome))) }, .properties [("a", .schema [.default (some (bool true))])]]]]
-- MODEL.md 255–262. The default for b waits on a, even though b is declared first among the ready fields.
#guard (Schema.compile gatedDefault).toOption.any fun c =>
  let result := step c.form {} (.load (.obj []))
  result.state.out == Data.obj [("a", .bool true), ("e", Data.obj [])] &&
    result.state.cell (at_ "e") == none && result.log.map (·.slot) == [at_ "a"]

private def firstStart := startOutside 3
#guard content (related false) [.load firstStart, .reset (some (startOutside 8)),
    setOutside 12, .reset none] [.property "total"] == some (n 8)
#guard content (related false) [.load firstStart, setOutside 12, .resetPart .root]
    [.property "total"] == some (n 3)

private def omits := obj [("q", typed .number), ("d", typed .number [.controls {
  derived := some (some ⟨[by_ "q"], fun rs => .set (some (n (2 * int (rs.headD none))))⟩) }]),
  ("u", typed .boolean)]
private def suppliedD := Input.load (.obj [("q", num 2), ("d", num 9)])
private def omitD := Input.automatic false (.write .root (.obj [("q", num 2)]))
#guard content omits [suppliedD, omitD, .automatic true (.write (at_ "u") (bool true))]
    [.property "d"] == none
#guard content omits [suppliedD, omitD, .write (at_ "q") (num 4)]
    [.property "d"] == some (n 8)
#guard (Schema.compile omits).toOption.any fun c =>
  let form := { c.form with disableAutomaticWrites := true }
  let init := step form {} (.load (.obj [("q", num 3)]))
  let quiet := step form init.state (.automatic true (.write (at_ "u") (bool true)))
  let changed := step form quiet.state (.automatic true (.write (at_ "q") (num 4)))
  init.log.isEmpty && quiet.log.isEmpty && changed.state.publishedAt (at_ "d") == some (n 8)

private def changesKind := obj [("on", typed .boolean)] [
  .if_ ([.value 0 ["on"]], fun rs => .selected (isOn (rs.headD none))),
  .then_ (obj [("field", defaultNum 3)]),
  .else_ (obj [("field", typed .string [.default (some (str "default"))])])]
private def switchKind (value : Bool) := Input.write (at_ "on") (bool value)
private def newKindOrigin (value : String) : Tree := .obj [("on", bool false), ("field", str value)]
private def switchHistory := [switchKind true, .write (at_ "field") (num 99), .resetPart (at_ "field")]
private def kindOriginHistory (start : Input) :=
  [start] ++ switchHistory ++ [switchKind false, .resetPart (at_ "field")]

#guard content changesKind ([.load (newKindOrigin "A")] ++ switchHistory) [.property "field"] == some (n 3)
#guard content changesKind (kindOriginHistory (.load (newKindOrigin "A"))) [.property "field"] == some (t "A")
#guard content changesKind ([.load (newKindOrigin "A")] ++
    kindOriginHistory (.reset (some (newKindOrigin "R")))) [.property "field"] == some (t "R")
#guard atRows [firstList, .reset (some (.obj [("rows", .arr [row (some 6)])])),
    shift, .write (.prop firstOld "qty") (num 99), .resetPart firstOld] ==
  some (Data.arr [rowOut 8 10, rowOut 6 10])

private def suppressedBirth := obj [("on", typed .boolean), ("q", typed .number), ("u", typed .boolean),
  ("v", typed .number [.default (some (num 9)), .controls {
    active := some (some ([by_ "on"], fun r => .selected (isOn (r.headD none))))
    derived := some (some ⟨[by_ "q"], give fun r => 3 * int (r.headD none)⟩) }])]
private def silentBirth := [
  Input.load (.obj [("on", bool false), ("q", num 2)]),
  .automatic false (.write (at_ "on") (bool true)), .automatic true (.write (at_ "u") (bool true))]
#guard content suppressedBirth silentBirth [.property "v"] == none
#guard content suppressedBirth (silentBirth ++ [.write (at_ "q") (num 4)]) [.property "v"] == some (n 12)

private def waitsNo (swap : Bool) : Authored :=
  let a := ("a", typed .boolean [.default (some (bool true))])
  let b := ("b", typed .boolean [.default (some (bool true))])
  let c := ("c", typed .number [.controls { derived := some (some
    ⟨[by_ "a", by_ "b"], fun rs =>
      if isOn (rs.headD none) && !isOn rs[1]?.join then .set (some (n 9)) else .keep⟩) }])
  obj (if swap then [b, a, c] else [a, b, c])
-- Decision D12. An outside equation can observe the state between incomparable defaults.
#guard content (waitsNo false) [.load (.obj [])] [.property "c"] == some (n 9)
#guard content (waitsNo true) [.load (.obj [])] [.property "c"] == none

private def parentDefault := obj [("box", obj [("x", typed .number [.controls {
    derived := some (some ⟨[], give fun _ => 22⟩) }])]
    [.default (some (.obj [("x", num 7)]))])]
#guard content parentDefault [.load (.obj [("box", .obj [])])] [.property "box", .property "x"] ==
  some (n 7)

private def retainedList := obj [("show", typed .boolean),
  ("rows", typed .array [.items (typed .number), .controls {
    active := some (some ([by_ "show"], fun rs => .selected (isOn (rs.headD none)))) }])]
private def hiddenRewrite := [
  Input.load (.obj [("show", bool true), ("rows", .arr [num 2])]),
  .write (at_ "show") (bool false), .write (at_ "rows") (.arr []), .write (at_ "show") (bool true)]
-- The provisional empty extent does not retire an item whose list remains paused.
#guard content retainedList (hiddenRewrite ++ [.write firstOld (num 9), .resetPart firstOld])
    [.property "rows"] == some (Data.arr [n 2])

private def tupleProtection := obj [
  ("rows", typed .array [.prefixItems [defaultNum 8], .items (typed .number)]),
  ("trigger", handler (by_ "rows") (Data.arr [n 99, n 99]))]
-- A declared prefix can fill without relinquishing the length of the initial tail.
#guard content tupleProtection [.load (.obj [("rows", .arr []), ("trigger", bool true)])]
    [.property "rows"] == some (Data.arr [n 8])

private def changingStrategy := obj [("close", typed .boolean),
  ("rows", typed .array [.items (typed .number),
    .if_ ([by_ "close"], fun rs => .selected (isOn (rs.headD none))),
    .then_ (.schema [.options { terminal := some (some true) }])])]
private def closeRows (close : Bool) := Input.write (at_ "close") (bool close)
#guard (Schema.compile changingStrategy).toOption.any fun c =>
  let s := play c.form [.load (.obj [("close", bool false), ("rows", .arr [num 2])]),
    closeRows true, .push (at_ "rows") (num 3), closeRows false]
  match s.members (at_ "rows") with
  | [first, second] =>
    let first := Slot.item (at_ "rows") first
    let second := Slot.item (at_ "rows") second
    (play c.form [.write first (num 99), .write second (num 99), .resetPart first, .resetPart second] s).out.at
      [.property "rows"] == some (Data.arr [n 2, n 3])
  | _ => false

#guard (Schema.compile rowForm).toOption.any fun c =>
  let s := play c.form [firstList, .write (at_ "rows") (.arr [row (some 7), row (some 8), row (some 9)])]
  (s.members (at_ "rows"))[2]?.any fun id =>
    let third := Slot.item (at_ "rows") id
    s.originalAt third == .absent &&
      (step c.form s (.resetPart third)).state.publishedAt third == some (rowOut 5 10)

private def oneNumber : Form := { declarations := [{ pattern := [], kind := .number }] }
private def firstNumber := play oneNumber [.load (num 1)]
private def secondNumber := play oneNumber [.load (num 2)]

example : firstNumber.out ≠ secondNumber.out := by decide +kernel

#guard
  let left := step oneNumber firstNumber (.load (num 3))
  let right := step oneNumber secondNumber (.load (num 3))
  firstNumber.context == secondNumber.context && firstNumber.clock == secondNumber.clock &&
    firstNumber.nextItem == secondNumber.nextItem && left.isFinished && right.isFinished &&
    left.state == right.state

example : (step oneNumber firstNumber (.reset none)).state =
    (step oneNumber firstNumber (.load (firstNumber.originalAt .root).toTree)).state :=
  (reset_eq_original_load oneNumber firstNumber (by decide +kernel)).1

example : (step (authoredForm omits) {} (.automatic false (.load (.obj [("q", num 3)])))).log = [] :=
  automatic_off_does_not_write _ _ _ rfl

private def nestedDefault := obj [
  ("frame", obj [("box", obj [("k", typed .number)] [.default (some (.obj [("k", num 1)]))])]
    [.controls { derived := some (some ⟨[by_ "go"], fun rs => .set (some
      (Data.obj [("box", if isOn (rs.headD none) then Data.obj [("k", n 9), ("extra", n 2)] else Data.obj [])]))⟩) }]),
  ("go", typed .boolean [.default (some (bool true))])]
-- The enclosing formula waits for the child default before proposing the whole frame.
#guard content nestedDefault [.load (.obj [])] [.property "frame", .property "box"] ==
  some (Data.obj [("k", n 1)])

private def enclosingWrite := obj [
  ("group", obj [("part", obj [("x", typed .number)]), ("side", typed .number)]),
  ("monitor", typed .number [.controls {
    derived := some (some ⟨[.value 1 ["group", "part", "x"]], fun rs => .set (rs.headD none)⟩)
    injectTo := some (some [(by_ "group", ⟨[], fun rs => if rs.headD none == some (n 1) then
      .set (some (Data.obj [("part", Data.obj [("x", n 99)]), ("side", n 7)]))
      else .keep⟩)]) }])]
private def enclosingHistory :=
  let part := Slot.prop (at_ "group") "part"
  [Input.load (.obj [("group", .obj [("part", .obj [("x", num 1)]), ("side", num 2)]),
      ("monitor", num 7)]), .write (.prop part "x") (num 3), .resetPart part]
-- A surrounding injection writes outside the protected scope and preserves its initial part.
#guard content enclosingWrite enclosingHistory [.property "group"] ==
  some (Data.obj [("part", Data.obj [("x", n 1)]), ("side", n 7)])

private def arrayScope : Authored :=
  .schema [.type [.object], .properties [
    ("rows", .schema [.type [.array], .items (.schema [.type [.object],
      .properties [("x", .schema [.type [.number]])]])]),
    ("monitor", .schema [.type [.number], .controls {
      derived := some (some ⟨[.atValue 1 [.property "rows", .index 0, .property "x"]],
        fun rs => .set (rs.headD none)⟩)
      injectTo := some (some [(by_ "rows", ⟨[], fun rs => if rs.headD none == some (n 1) then
        .set (some (Data.arr [Data.obj [("x", n 99)]])) else .keep⟩)]) }])]]
private def scopeRow (q : Int) : Tree := .obj [("x", num q)]
private def firstRow := Slot.item (at_ "rows") 0
private def arrayScopeHistory :=
  [Input.load (.obj [("rows", .arr [scopeRow 1, scopeRow 2]), ("monitor", num 7)]),
    .write (.prop firstRow "x") (num 3), .resetPart firstRow]
-- An enclosing list may shorten without replacing the restored source of a retained item.
#guard content arrayScope arrayScopeHistory [.property "rows"] ==
  some (Data.arr [Data.obj [("x", n 1)]])
#guard content arrayScope arrayScopeHistory [.property "monitor"] == some (n 1)
#guard
  let F := authoredForm arrayScope
  let state := play F arrayScopeHistory
  let p := (state.live.find? (·.slot == at_ "rows"))
  p.any (fun place => state.rawOwn place.slot (state.readCell {} place) ==
    Data.arr [Data.obj [("x", n 1)]])

private def nestedArrayScope : Authored :=
  .schema [.type [.object], .properties [
    ("group", .schema [.type [.object], .properties [("rows", .schema [.type [.array], .items (.schema [.type [.object],
      .properties [("x", .schema [.type [.number]])]])])]]),
    ("monitor", .schema [.type [.number], .controls {
      derived := some (some ⟨[.atValue 1 [.property "group", .property "rows", .index 0, .property "x"]],
        fun rs => .set (rs.headD none)⟩)
      injectTo := some (some [(.value 1 ["group", "rows"], ⟨[], fun rs => if rs.headD none == some (n 1) then
        .set (some (Data.arr [Data.obj [("x", n 99)]])) else .keep⟩)]) }])]]
private def nestedScopeRow (q : Int) : Tree := .obj [("x", num q)]
private def nestedFirstRow := Slot.item (.prop (at_ "group") "rows") 0
private def nestedResult := (play (authoredForm nestedArrayScope) [
  .load (.obj [("group", .obj [("rows", .arr [nestedScopeRow 1, nestedScopeRow 2])]), ("monitor", num 7)]),
  .write (.prop nestedFirstRow "x") (num 3), .resetPart nestedFirstRow])
-- A raw ancestor must see the same retained part that the array itself stores.
#guard (nestedResult.live.find? (·.slot == at_ "group")).any fun p =>
  nestedResult.rawOwn p.slot (nestedResult.readCell {} p) ==
    Data.obj [("rows", Data.arr [Data.obj [("x", n 1)]])]

private def readsContext := obj [("v", typed .number [.controls {
  derived := some (some ⟨[.context "quantity"], fun rs => .set (rs.headD none)⟩) }])]
private def originalInContext :=
  [Input.load (.obj []), .context "quantity" (n 2), .reset (some (.obj []))]
-- Reset restores original data in the context at the time of the reset.
#guard content readsContext originalInContext [.property "v"] == some (n 2)
#guard content readsContext (originalInContext ++ [.context "quantity" (n 3), .reset none])
    [.property "v"] == some (n 3)

end AutomatonModel.Schema.InitializationScenes
