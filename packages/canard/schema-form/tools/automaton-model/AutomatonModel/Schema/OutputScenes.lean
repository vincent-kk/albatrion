import AutomatonModel.Schema.Scenes

namespace AutomatonModel.Schema.OutputScenes
open Engine Hard Scenes

def run (authored : Authored) (inputs : List Input) : Option (Compiled × State) :=
  (compile authored).toOption.map fun c => (c, play c.form inputs)

def output (authored : Authored) (inputs : List Input) : Reading :=
  (run authored inputs).bind (fun (_, state) => state.out.reading)

private def keepEmpty : Keyword := .options { omitEmpty := some (some false) }

private def empties (keep : Bool) : Authored := root [.properties [
  ("text", scalar .string (if keep then [keepEmpty] else [])),
  ("arr", scalar .array [.items (scalar .string)])]]
private def emptyText := load [("text", str ""), ("arr", .arr [str ""])]
#guard output (empties false) [emptyText] == some (Data.obj [("arr", Data.arr [.null])])
#guard output (empties true) [emptyText] == some (Data.obj [("text", .str ""), ("arr", Data.arr [.null])])
#guard output (scalar .array [.options { omitEmpty := some (some true) }]) [.load (.arr [])] == some (Data.arr [])
#guard output (scalar .string) [.load (str "")] == some (.str "")

private def itemByKind (arrayFirst : Bool) : Authored :=
  let branch := fun tag template => Authored.schema [
    .controls { active := some (some ([by_ "kind"], fun facts => facts.headD none == some (.str tag))) },
    .items template]
  let obj := branch "object" (scalar .object [.properties [("x", scalar .number)]])
  let arr := branch "array" (scalar .array [.items (scalar .number)])
  root [.properties [("kind", scalar .string), ("v", scalar .array [.allOf (if arrayFirst then [arr, obj] else [obj, arr])])]]
#guard (output (itemByKind false) [
  load [("kind", str "object"), ("v", .arr [.obj [("x", num 5)]])],
  .write (at_ "kind") (str "array"), .write (at_ "kind") (str "neither")]).bind
  (·.at [.property "v"]) == some (Data.arr [Data.obj []])
#guard (output (itemByKind true) [
  load [("kind", str "array"), ("v", .arr [.arr [num 7]])],
  .write (at_ "kind") (str "neither")]).bind (·.at [.property "v"]) == some (Data.arr [Data.arr []])

private def trimmedLoop (reverseOrder : Bool) : Authored :=
  let len := ("len", scalar .number [.controls {
    derived := some (some ⟨[.count 1 ["rows"]], give fun reads => int (reads.headD none)⟩) }])
  let rows := ("rows", scalar .array [.items (scalar .string),
    .options { omitTrailingEmpty := some (some true), omitEmpty := some (some false) },
    .controls { derived := some (some ⟨[by_ "len"], fun reads =>
      .set (some (Data.arr (if int (reads.headD none) == 0 then [.str "shown"] else [.null, .null])))⟩) }])
  root [.properties (if reverseOrder then [rows, len] else [len, rows])]
#guard [false, true].all fun order =>
  (compile (trimmedLoop order)).toOption.any fun compiled =>
    let result := step compiled.form {} (load [])
    result.outcome == .failed && result.failure.isSome

private def ordered : Authored := root [
  .options { propertyOrder := some (some ["x", "0"]) },
  .properties [("0", scalar .string), ("v", scalar .array [.prefixItems [scalar .number]])]]
private def sparse := load [
  ("0", str "same spelling"), ("x", num 3), ("undefined", .leaf none),
  ("v", .arr [num 7, .leaf none, .leaf none])]
#guard output ordered [sparse] ==
  some (Data.obj [("x", .num 3), ("0", .str "same spelling"), ("v", Data.arr [.num 7, .absent, .absent])])
#guard (run ordered [sparse]).any fun (_, s) =>
  s.read s.live .root (.atValue 0 [.property "0"]) == some (.str "same spelling") &&
  s.read s.live .root (.atValue 0 [.property "v", .index 0]) == some (.num 7) &&
  (s.read s.live .root (.atValue 0 [.property "v", .property "0"])).isNone

private def surplus : Authored := root [
  .properties [("on", scalar .boolean), ("v", .schema [.type [.array, .number],
    .prefixItems [scalar .number]])],
  .if_ onRoot, .then_ (.schema [.properties [("v", scalar .number)]])]
private def surplusInput := load [("on", bool false), ("v", .arr [num 3, str "raw", .arr [num 7]])]
#guard (output surplus [surplusInput, editOn true, editOn false]).bind (·.at [.property "v"]) ==
  some (Data.arr [.num 3, .str "raw", Data.arr [.num 7]])

private def pausedNarrow : Authored := root [
  .properties [("on", scalar .boolean), ("narrow", scalar .boolean),
    ("v", .schema [.type [.string, .number],
      .controls { active := some (some ([by_ "on"], fun r => isOn (r.headD none))) }])],
  .allOf [.schema [.controls { active := some (some ([.value 0 ["narrow"]], fun r => isOn (r.headD none))) },
    .properties [("v", scalar .number [.controls {
      active := some (some ([by_ "on"], fun r => isOn (r.headD none))) }])]]]]
private def hiddenInputs :=
  [load [("on", bool true), ("narrow", bool false), ("v", str "2")], editOn false,
   .write (at_ "narrow") (bool true)]
#guard ((output pausedNarrow hiddenInputs).bind (·.at [.property "v"])).isNone
#guard (output pausedNarrow (hiddenInputs ++ [editOn true])).bind (·.at [.property "v"]) == some (.num 2)
#guard (output pausedNarrow (hiddenInputs ++ [editOn true, .write (at_ "narrow") (bool false)])).bind
  (·.at [.property "v"]) == some (.str "2")

-- MODEL.md 163–169. The type selector reads raw p; the other target sees the converted number.
private def typeSelector : Authored :=
  let rawString : Predicate := ([.atValue 0 [.property "p"], .value 0 ["toggle"]], fun inputs =>
    match inputs with
    | some (.str _) :: some (.bool true) :: _ => .selected true
    | _ => .selected false)
  let publishedNumber : Predicate := ([by_ "p"], fun inputs =>
    match inputs.headD none with | some (.num _) => .selected true | _ => .selected false)
  root [.properties [("p", .schema [.type [.string, .number]]), ("toggle", scalar .boolean),
      ("receipt", scalar .string [.controls { active := some (some publishedNumber) }])],
    .allOf [.schema [.controls { active := some (some rawString) },
      .properties [("p", scalar .number), ("also", scalar .string)]]]]
private def selectInput := load [("p", str "2"), ("toggle", str "true"),
  ("receipt", str "visible"), ("also", str "hidden")]
#guard output typeSelector [selectInput] ==
  some (Data.obj [("p", .num 2), ("toggle", .bool true), ("receipt", .str "visible")])
#guard (run typeSelector [selectInput]).any fun (compiled, s) =>
  s.live.any fun p => p.slot == at_ "p" && p.accepted == [.number] &&
    s.nodeSource compiled.form p == some (.str "2")

-- MODEL.md 154–156. A whole-host test excludes derived targets even if supplied by the caller.
private def hostKind : Authored :=
  let hasInput : Predicate := ([.atValue 0 []], fun reads =>
    .selected ((reads.headD none).any fun data => (data.at [.property "a"]).isSome &&
      (data.at [.property "computed"]).isNone))
  root [.properties [("p", .schema [.type [.object, .string],
    .properties [("a", scalar .string),
      ("computed", scalar .number [.controls { derived := some (some ⟨[], give fun _ => 9⟩) }])],
    .if_ hasInput, .then_ (scalar .object), .else_ (scalar .string)])]]
#guard (output hostKind [load [("p", .obj [("a", str "k"), ("computed", num 4)])]]).bind
  (·.at [.property "p", .property "a"]) == some (.str "k")

private def keptSource : Authored := root [.properties [
  ("on", scalar .boolean), ("box", scalar .object [
    .controls { active := some (some ([by_ "on"], fun r => isOn (r.headD none))) },
    .properties [("x", scalar .string)]])]]
private def keptInput := load [("on", bool true), ("box", .obj [("x", str "X"), ("extra", num 1)])]
#guard (run keptSource [keptInput, editOn false]).any fun (compiled, s) =>
  s.inactiveValues compiled.form .root ==
    [⟨[.property "box"], Data.obj [("x", .str "X"), ("extra", .num 1)]⟩] &&
  s.out.at [.property "box"] == none
#guard (run keptSource [keptInput]).any fun (compiled, s) =>
  s.live.any fun p => p.slot == at_ "box" &&
    s.nodeSource compiled.form p == some (Data.obj [("extra", .num 1)])

private def misfitAndEmpty : Authored := root [.properties [
  ("number", scalar .number [.default (some (num 4))]),
  ("text", scalar .string [.default (some (str "default"))]),
  ("rows", scalar .array [.items (scalar .number)])]]
private def sourceHistory : List Input :=
  [load [("number", num 1), ("text", str ""), ("rows", .arr [.leaf (some .null)])],
    .write (at_ "number") (str "bad")]
#guard (run misfitAndEmpty sourceHistory).any fun (compiled, s) =>
  s.live.any (fun p => p.slot == at_ "number" && s.isMisfit p &&
    s.nodeSource compiled.form p == some (.str "bad")) &&
  s.live.any (fun p => p.slot == .item (at_ "rows") 0 && !s.isMisfit p) &&
  s.out.at [.property "rows", .index 0] == some .null
#guard (run misfitAndEmpty sourceHistory).any fun (compiled, s) =>
  let reread := step compiled.form s (.load s.out.toTree)
  reread.isFinished && reread.state.out.at [.property "number"] == some (.num 4) &&
    reread.state.out.at [.property "text"] == some (.str "default") &&
    s.out.at [.property "number"] == none && s.out.at [.property "text"] == none
#guard (run keptSource [keptInput, editOn false]).any fun (compiled, s) =>
  let reread := step compiled.form s (.load s.out.toTree)
  reread.isFinished && reread.state.out == s.out &&
    (step compiled.form s (editOn true)).state.out.at [.property "box", .property "x"] == some (.str "X") &&
    (step compiled.form reread.state (editOn true)).state.out.at [.property "box", .property "x"] == none

private def scalarConversions : Authored := root [.properties [
  ("n", scalar .number), ("yes", scalar .boolean), ("s", scalar .string),
  ("opaque", scalar .object), ("f", scalar .object)]]
#guard output scalarConversions [load [("n", str "-0"), ("yes", num 1), ("s", bool false),
  ("opaque", .leaf (some (.opaque .date 1))), ("f", .leaf (some (.opaque .function 1)))]] ==
  some (Data.obj [("n", .num 0), ("yes", .bool true), ("s", .str "false"), ("opaque", .opaque .date 1)])
#guard (output scalarConversions [load [("n", str "9007199254740992"), ("yes", str "1")]]) == some (Data.obj [])

private def changingOrder : Authored :=
  let box := scalar .object [.properties [("a", scalar .number), ("b", scalar .number)]]
  let report := scalar .number [.controls {
    derived := some (some ⟨[by_ "box"], fun values =>
      if values.headD none == some (Data.obj [("a", .num 1), ("b", .num 2)]) then .set (some (.num 1))
      else .set (some (.num 0))⟩) }]
  root [.properties [("on", scalar .boolean), ("box", box), ("derived", report)],
    .if_ onRoot, .then_ (.schema [.properties [("box", .schema [
      .options { propertyOrder := some (some ["b", "a"]) }])]])]
#guard (compile changingOrder).toOption.any fun c =>
  let loaded := step c.form {} (load [("on", bool false), ("box", .obj [("b", num 2), ("a", num 1)])])
  let flipped := step c.form loaded.state (editOn true)
  loaded.isFinished && flipped.isFinished &&
    loaded.state.out.at [.property "box"] == some (Data.obj [("a", .num 1), ("b", .num 2)]) &&
    flipped.state.out.at [.property "box"] == some (Data.obj [("b", .num 2), ("a", .num 1)]) &&
    flipped.state.out.at [.property "derived"] == some (.num 1) && flipped.asked.isEmpty

#guard match compile (scalar .string [.controls {
  derived := some (some ⟨[.stored 0 []], fun _ => .keep⟩) }]) with
  | .error error => error.path == ["controls"]
  | .ok _ => false

-- Decision 77. A misfit own source does not replace the composed kept object.
private def childPause : Authored := root [.properties [
  ("on", scalar .boolean), ("childOn", scalar .boolean),
  ("box", scalar .object [.controls { active := some (some ([by_ "on"], fun r => isOn (r.headD none))) },
    .properties [("x", scalar .string [.controls {
      active := some (some ([.value 2 ["childOn"]], fun r => isOn (r.headD none))) }])]])]]
private def childPauseHistory :=
  [load [("on", bool true), ("childOn", bool true), ("box", .obj [("x", str "A")])],
   .write (at_ "childOn") (bool false), .write (at_ "box") (str "bad"), editOn false]
#guard (run childPause childPauseHistory).any fun (compiled, s) =>
  s.inactiveValues compiled.form .root == [⟨[.property "box"], Data.obj [("x", .str "A")]⟩]

-- Decision 75. Addresses in the inactive list follow declaration order.
private def hiddenOrder : Authored :=
  let hidden := scalar .string [.controls { active := some (some ([by_ "on"], fun r => isOn (r.headD none))) }]
  root [.properties [("on", scalar .boolean), ("x", hidden), ("y", hidden)]]
#guard (run hiddenOrder [load [("on", bool false), ("y", str "Y"), ("x", str "X")]]).any fun (compiled, s) =>
  (s.inactiveValues compiled.form .root).map (·.address) == [[.property "x"], [.property "y"]]

def safeReload : Authored := root [.properties [
  ("rows", scalar .array [.items (scalar .number)]),
  ("label", scalar .string)]]
#guard (run safeReload [load [("rows", .arr [num 1, num 2]), ("label", str "A")]]).any fun (compiled, s) =>
  let reloaded := step compiled.form s (.load s.out.toTree)
  reloaded.isFinished && reloaded.state.out == s.out &&
    s.members (at_ "rows") == [0, 1] && reloaded.state.members (at_ "rows") == [0, 1]

private def injectsOnLoad : Authored := root [.properties [
  ("trigger", scalar .boolean [.controls { injectTo := some (some [(by_ "q", ⟨[by_ "q"], fun facts =>
    if (facts.headD none) == some (.bool true) then .set (some (.num (int facts[1]?.join + 1)))
    else .keep⟩)]) }]), ("q", scalar .number)]]
#guard (run injectsOnLoad [load [("trigger", bool true), ("q", num 1)]]).any fun (compiled, s) =>
  s.out.at [.property "q"] == some (.num 1) &&
  (step compiled.form s (.load s.out.toTree)).state.out.at [.property "q"] == some (.num 1)

end AutomatonModel.Schema.OutputScenes
