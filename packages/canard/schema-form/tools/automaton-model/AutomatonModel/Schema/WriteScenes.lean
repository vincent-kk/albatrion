import AutomatonModel.Schema.OutputScenes
import AutomatonModel.Engine.WriteEndpointProofs

namespace AutomatonModel.Schema.WriteScenes
open Engine Hard Scenes OutputScenes
open Shape (Slot)

private def numeric := scalar .number []
private def nested := root [.properties [("p", root [.properties [("x", numeric), ("y", numeric)]]), ("on", scalar .boolean [])]]
private def p := at_ "p"
private def fieldX := Slot.prop p "x"
private def start := load [("p", .obj [("x", num 1), ("y", num 2), ("extra", num 3)])]

-- Decision 55. A descendant's write makes its enclosing object and preserves unrelated fields.
#guard output nested [load [("p", str "bad")], .write fieldX (num 3)] ==
  some (Data.obj [("p", Data.obj [("x", n 3)])])
#guard (run nested [load [("p", str "bad")], .write fieldX (num 3)]).any fun (c, s) =>
  s.live.any fun place => place.slot == p && s.nodeSource c.form place == some (Data.obj []) && !s.isMisfit place

-- Decisions 55–56. An unmentioned key survives a patch; an explicit undefined removes it.
#guard output nested [start, .merge .root (.obj [("p", .obj [("x", .leaf none), ("z", num 8)])])] ==
  some (Data.obj [("p", Data.obj [("y", n 2), ("extra", n 3), ("z", n 8)])])
#guard output nested [start, .write p (.obj [("x", num 1)])] ==
  some (Data.obj [("p", Data.obj [("x", n 1)])])

-- MODEL.md 61–63. A published round trip keeps undeclared keys and ignores key order for equality.
#guard (run nested [start]).any fun (c, s) =>
  let reordered := .write p (.obj [("extra", num 3), ("y", num 2), ("x", num 1)])
  let same := step c.form s reordered
  same.state == s && same.log.isEmpty && same.asked.isEmpty &&
    (step c.form s (Input.update .root (fun previous => previous.getD .absent |>.toTree))).state == s

private def host := root [.properties [("p", .schema [.type [.object, .string], .if_ ([.atValue 0 []], fun reads =>
    (reads.headD none).any (fun value => value.at [.property "a"] == some (.str "A"))),
  .then_ (root [.properties [("a", scalar .string [])]]), .else_ (scalar .string [])])]]

-- MODEL.md 154–156. A host test uses its updated backing value even when it now excludes that field.
#guard output host [load [("p", .obj [("a", str "A")])], .write (.prop p "a") (str "B")] ==
  some (Data.obj [])

private def hidden := root [.properties [("on", scalar .boolean []),
  ("secret", scalar .number [.controls { active := some (some ([by_ "on"], fun v => isOn (v.headD none))) }])]]
private def reveal : Input := .update .root (fun old =>
  .obj (("on", bool true) :: (objectEntries (old.getD .absent)).filterMap fun (key, value) =>
    if key == "on" then none else some (key, value.toTree)))

-- The updater sees the old published object. Its whole write cannot omit a hidden neighbour.
#guard output hidden [load [("on", bool false), ("secret", num 8), ("opaque", num 3)], reveal] ==
  some (Data.obj [("on", .bool true), ("secret", n 8), ("opaque", n 3)])

private def suite := root [.properties [
  ("trigger", scalar .boolean []), ("payload", root [.properties [("x", numeric), ("y", numeric)]]),
  ("formula", scalar .array [.items numeric, .controls { derived := some (some
      ⟨[by_ "trigger"], fun _ => .set (some (Data.arr [n 1, n 2]))⟩) }]),
  ("fallback", root [.properties [("x", numeric)], .default (some (.obj [("x", num 3)]))]),
  ("send", scalar .number [.controls { injectTo := some (some [(by_ "payload", ⟨[],
    fun _ => .set (some (Data.obj [("x", n 5), ("extra", n 7)]))⟩)]) }])]]

-- MODEL.md 337. Formula, default and injection answers install the children of a returned value.
#guard output suite [load [("trigger", bool true), ("send", num 1), ("payload", .obj [("y", num 9)])]] ==
  some (Data.obj [("trigger", .bool true), ("payload", Data.obj [("x", n 5), ("y", n 9)]),
    ("formula", Data.arr [n 1, n 2]), ("fallback", Data.obj [("x", n 3)]), ("send", n 1)])
#guard (output suite [load [("trigger", bool true), ("send", num 1)]]).bind (·.at [.property "payload"]) ==
  some (Data.obj [("x", n 5), ("extra", n 7)])

private def tuple := scalar .array [.prefixItems [scalar .string []], .items numeric]
private def tupleLoad : Input := .load (.arr [str "1", str "2", str "3"])
#guard output tuple [tupleLoad, .insert .root 0 (str "10"), .remove .root 0] ==
  some (Data.arr [t "1", n 2, n 3])

private def list := scalar .array [.items numeric]
#guard (run list [.load (.arr [num 1, num 2])]).any fun (c, s) =>
  let noneLeft := (step c.form s (.clear .root)).state
  let stale := step c.form noneLeft (.write (.item .root 0) (num 7))
  let cyclic := step c.form s (.push .root (.obj [("back", .cyclic)]))
  let popped := step c.form s (.pop .root)
  stale.refusal == some (.detached (.item .root 0)) && stale.state == noneLeft &&
    cyclic.refusal == some (.cyclic .root) && cyclic.state == s &&
    popped.removed == some (n 2) && popped.state.members .root == [0]

private def newExtra : Input :=
  .write p (.obj [("x", num 1), ("extra", .obj [("a", num 7), ("b", num 8)])])
private def mergeOpaque : Input := .merge p (.obj [("extra", .obj [("a", num 9)])])
#guard output nested [load [("p", .obj [])], newExtra, mergeOpaque] ==
  some (Data.obj [("p", Data.obj [("x", n 1), ("extra", Data.obj [("a", n 9), ("b", n 8)])])])

private def unread := load [("p", .obj [("x", str "bad"), ("y", num 1)])]
#guard (run nested [unread]).any fun (c, s) =>
  let merge := step c.form s (.merge p (.obj [("y", num 4)]))
  let whole := step c.form s (.write p (.obj [("y", num 4)]))
  merge.state.out == whole.state.out &&
    merge.state.held fieldX == some (.scalar (some (t "bad"))) &&
    whole.state.held fieldX == none

private def flexBox := root [.properties [("p", .schema [
  .type [.object, .string], .properties [("x", numeric)]])]]
#guard output flexBox [load [("p", .obj [("x", num 1), ("lost", num 2)])],
  .write p (str "new source"), .write p (.obj [("x", num 3)])] ==
  some (Data.obj [("p", Data.obj [("x", n 3)])])

private def tupleOfObjects := scalar .array [.prefixItems [root [.properties [("x", numeric)]]]]
#guard output tupleOfObjects [.load (.arr []), .write (.prop (.vacant .root 0) "x") (num 5)] ==
  some (Data.arr [Data.obj [("x", n 5)]])

private def rawTuple := scalar .array [.prefixItems [scalar .string []]]
#guard output rawTuple [.load (.arr [str "prefix", str "extra"]), .write (.item .root 1) (num 7)] ==
  some (Data.arr [t "prefix", n 7])

private def nothing (ref : Ref) : Rule := ⟨.inject ref, ⟨[], fun _ => .keep⟩⟩
private def reactionOrder : Form := form [
  field "mode" .boolean,
  field "x" .number [nothing (by_ "y")] (some ([by_ "mode"], fun r => !isOn (r.headD none))),
  field "x" .string [nothing (by_ "y")] (some ([by_ "mode"], fun r => isOn (r.headD none))),
  field "y" .number [nothing (by_ "y")]]
private def modeOn := Input.write (at_ "mode") (bool true)
private def changedType := play reactionOrder [load [("mode", bool false), ("x", num 2), ("y", num 2)], modeOn]
-- A no-op stays identical even when the preceding operation appended a replacement subscription.
#guard changedType.isOpen && (step reactionOrder changedType modeOn).state == changedType

example : (Tree.itemClaims (fun _ => []) .root 10 [num 8] [2, 3]).2.2.take 2 = [2] :=
  Tree.aligned_item_numbers [num 8] _ .root 10 [2, 3]

private def valueAlreadyStored : State := {
  isOpen := true, clock := 1, cells := [(.root, ⟨.object, 1, 0, some .object⟩), (at_ "mode", ⟨.scalar (some (.bool true)), 1, 0, some .boolean⟩)] }
example : valueAlreadyStored.placeInput reactionOrder modeOn = { state := valueAlreadyStored } :=
  equal_write_places_nothing reactionOrder valueAlreadyStored (at_ "mode") (bool true) (by decide +kernel)

private def alwaysUnread := root [.properties [
  ("v", scalar .number [.controls { derived := some (some ⟨[], fun _ => .set (some (t "bad"))⟩) }])]]

-- A rule can supply an unread source again after each write of the same output.
#guard (compile alwaysUnread).toOption.any fun c =>
  let first := step c.form {} (load [])
  let writeBack := Input.update .root (fun value => (value.getD .absent).toTree)
  let second := step c.form first.state writeBack
  let third := step c.form second.state writeBack
  first.isFinished && second.isFinished && third.isFinished &&
    first.state.out == Data.obj [] && second.state.out == third.state.out &&
    second.asked == third.asked && !third.asked.isEmpty && third.state.clock == second.state.clock + 1

#guard output nested [load [("p", .leaf (some (Data.obj [("x", n 9), ("y", .absent)])))],
  .merge p (.leaf (some (Data.obj [("y", n 4)])))] ==
  some (Data.obj [("p", Data.obj [("x", n 9), ("y", n 4)])])

private def defaultInVacant := scalar .array [.prefixItems [root [.properties [
  ("x", scalar .number [.default (some (num 6))])]]]]
#guard output defaultInVacant [.load (.arr [])] == some (Data.arr [Data.obj [("x", n 6)]])

private def pauseRows := root [.properties [("on", scalar .boolean []),
  ("rows", scalar .array [.items (scalar .number [.controls { active := some (some
    ([.value 2 ["on"]], fun r => isOn (r.headD none))) }])])]]
#guard (compile pauseRows).toOption.any fun c =>
  let held := play c.form [load [("on", bool true), ("rows", .arr [num 1])], editOn false]
  let seen := step c.form held (.write .root (.obj [("on", bool true), ("rows", .arr [num 9])]))
  seen.state.out == Data.obj [("on", .bool true), ("rows", Data.arr [n 1])] &&
    seen.dropped == [⟨.item (at_ "rows") 0, .scalar (some (n 9)), .input⟩]

private def automaticRows := root [.properties [
  ("on", scalar .boolean []),
  ("rows", scalar .array [.items (scalar .number [.controls { active := some (some
    ([.value 2 ["on"]], fun r => isOn (r.headD none))) }])]),
  ("signal", scalar .boolean [.controls { injectTo := some (some [
    (by_ "rows", ⟨[], fun r => if isOn (r.headD none) then .set (some (Data.arr [n 9])) else .keep⟩),
    (by_ "on", ⟨[], fun r => if isOn (r.headD none) then .set (some (.bool true)) else .keep⟩)]) }])]]
#guard (compile automaticRows).toOption.any fun c =>
  let s := play c.form [load [("on", bool true), ("rows", .arr [num 1])], editOn false]
  let result := step c.form s (.write (at_ "signal") (bool true))
  result.state.out == Data.obj [("on", .bool true), ("rows", Data.arr [n 1]), ("signal", .bool true)] &&
    result.dropped.any (·.slot == .item (at_ "rows") 0)

private def defaultBeforeFormula : Authored := root [.properties [
  ("p", root [.properties [("x", numeric)], .default (some (.obj [("x", num 6)])),
    .controls { derived := some (some ⟨[], fun _ => .set (some (Data.obj [("x", n 9)]))⟩) }])]]
#guard (compile defaultBeforeFormula).toOption.any fun c =>
  let result := step c.form {} (load [])
  result.state.out == Data.obj [("p", Data.obj [("x", n 6)])] &&
    result.formulaQuestions.isEmpty

private def hostBeforePop := root [.properties [("p", .schema [.type [.object, .string],
  .if_ ([.atValue 0 []], fun reads => (reads.headD none).any fun raw =>
    ((raw.at [.property "rows"]).any fun value => match value with
      | .array items => !items.toList.isEmpty | _ => false)),
  .then_ (root [.properties [("rows", scalar .array [.items numeric])]]), .else_ (scalar .string [])])]]
#guard output hostBeforePop [load [("p", .obj [("rows", .arr [num 1])])],
  .pop (.prop p "rows")] == some (Data.obj [])

-- An undeclared key belongs to the published object and is never a hidden field.
#guard (run nested [start]).any fun (c, s) =>
  let extra := step c.form s (.merge p (.obj [("extra", num 12)]))
  extra.state.out.at [.property "p", .property "extra"] == some (n 12) && extra.dropped.isEmpty

end AutomatonModel.Schema.WriteScenes
