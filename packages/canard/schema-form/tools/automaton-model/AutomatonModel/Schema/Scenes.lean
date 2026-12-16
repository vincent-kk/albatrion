import AutomatonModel.Schema.Compile
import AutomatonModel.Marks

namespace AutomatonModel.Schema.Scenes
open Engine Hard

def root (keys : List Keyword) : Authored := .schema (.type [.object] :: keys)

def scalar (kind : Kind) (keys : List Keyword := []) : Authored := .schema (.type [kind] :: keys)

def load (entries : List (String × Tree)) : Input := .load (.obj entries)

def valueAt (schema : Authored) (inputs : List Input) (key : String) : Reading :=
  (compile schema).toOption.bind fun compiled =>
    (seen compiled.form inputs).bind (·.lookup key)

def onRoot : Predicate := ([.value 0 ["on"]], fun inputs => isOn (inputs.headD none))

def editOn (on : Bool) : Input := .write (at_ "on") (bool on)

def localFormula (factor : Int) : Keyword :=
  .controls { derived := some (some ⟨[by_ "q"], give (fun r => factor * int (r.headD none))⟩) }

-- MODEL.md 65–78 and 110. A later attached formula replaces the prior subscription.
private def switchesFormula : Authored := root [
  .properties [("on", scalar .boolean), ("q", scalar .number), ("v", scalar .number [localFormula 2])],
  .if_ onRoot, .then_ (.schema [.properties [("v", scalar .number [localFormula 3])]])]
private def startsOff := load [("on", bool false), ("q", num 4)]
#guard valueAt switchesFormula [startsOff] "/v" == some (n 8)
#guard valueAt switchesFormula [startsOff, editOn true] "/v" == some (n 12)
#guard valueAt switchesFormula [startsOff, editOn true, editOn false] "/v" == some (n 8)

-- A winning formula can change between two solutions of the same load.
private def switchesWithinLoad : Authored := root [
  .properties [("on", scalar .boolean), ("q", scalar .number),
    ("v", scalar .number [localFormula 2]), ("start", scalar .number [
      .controls { injectTo := some (some [(by_ "on", ⟨[], fun _ => .set (some (.bool true))⟩)]) }])],
  .if_ onRoot, .then_ (.schema [.properties [("v", .schema [localFormula 3])]])]
#guard valueAt switchesWithinLoad [load [("q", num 4), ("start", num 1)]] "/v" == some (n 12)
#guard valueAt switchesWithinLoad [load [("q", num 4), ("start", num 1), ("v", num 91)]] "/v" == some (n 91)

private def disabledFormula : Authored := root [
  .properties [("on", scalar .boolean), ("q", scalar .number), ("v", scalar .number [localFormula 2])],
  .if_ onRoot, .then_ (.schema [.properties [("v", .schema [.controls { derived := some none }])]])]
#guard valueAt disabledFormula [startsOff, editOn true, .write (at_ "q") (num 5)] "/v" == some (n 8)
#guard valueAt disabledFormula [startsOff, editOn true, .write (at_ "q") (num 5), editOn false] "/v" == some (n 10)

-- MODEL.md 110. The entering default may run once, and removing it preserves its source.
private def changesDefault : Authored := root [
  .properties [("on", scalar .boolean), ("v", scalar .number [.default (some (num 1))])],
  .if_ onRoot, .then_ (.schema [.properties [("v", .schema [.default (some (num 2))])]])]
#guard valueAt changesDefault [load [("on", bool true)], editOn false] "/v" == some (n 2)
#guard valueAt changesDefault [startsOff, editOn true] "/v" == some (n 1)

-- MODEL.md 65–76. Outer fragments compete after inner fragments.
private def outerWins : Authored := root [
  .properties [("v", scalar .number [.default (some (num 1)),
    .allOf [.schema [.default (some (num 2))]]])],
  .allOf [.schema [.properties [("v", .schema [.default (some (num 3))])]]]]
#guard valueAt outerWins [load []] "/v" == some (n 3)

-- Decisions D26/D28. The holder's plain sibling settings follow the target at the same rank.
private def referenced (refFirst : Bool) (undefined : Bool := false) : Authored :=
  let site := Keyword.default (if undefined then none else some (str "SITE"))
  let link := Keyword.ref "#/$defs/target"
  root [.definitions [("target", scalar .string [.default (some (str "TARGET"))])],
    .properties [("mode", .schema (if refFirst then [link, site] else [site, link]))]]
#guard [true, false].all fun first => valueAt (referenced first) [load []] "/mode" == some (t "SITE")
#guard valueAt (referenced false true) [load []] "/mode" == none

private def recursiveRef : Authored := root [.definitions [("loop", .schema [.ref "#/$defs/loop"])],
  .properties [("child", .schema [.ref "#/$defs/loop"])]]
#guard match compile recursiveRef with
  | .error error => error.problem == .recursiveReference "loop" && error.path.contains "$ref"
  | .ok _ => false

-- MODEL.md 7 and 76. A fields expression resolves at its owner and loses to an own setting.
private def declaresFields : Authored := root [
  .controls {} [("v", { derived := some (some ⟨[.value 0 ["q"]], give (int ∘ (·.headD none))⟩) }),
    ("w", { default := some (some ⟨[], give fun _ => 7⟩) })],
  .properties [("q", scalar .number), ("v", scalar .number), ("w", scalar .number [.default (some (num 2))])]]
#guard valueAt declaresFields [load [("q", num 4)]] "/v" == some (n 4)
#guard valueAt declaresFields [load [("q", num 4)]] "/w" == some (n 2)

-- MODEL.md 76 and 80. A prefix of another declaration does not shorten an items template.
private def overlapTuple : Authored := root [
  .properties [("seed", scalar .string),
    ("list", scalar .array [.prefixItems [scalar .string],
      .allOf [.schema [
        .controls { derived := some (some ⟨[by_ "seed"], fun r => .set (r.headD none)⟩) },
        .items (scalar .string [.constraint (.minSize .length 3)])]]])]]
#guard valueAt overlapTuple [load [("seed", str "ABC"), ("list", .arr [])]] "/list/0" == some (t "ABC")
#guard (compile overlapTuple).toOption.any fun c =>
  let s := play c.form [load [("seed", str "ABC"), ("list", .arr [])]]
  s.live.any fun p => address s p.slot == "/list/0" &&
    ((c.callbackConstraints p).minSize.lookup .length == some 3)

-- MODEL.md 110. A plain disjunction contributes structure without validating the supplied value.
private def plain : Authored := root [.properties [("v", scalar .number [
  .anyOf [scalar .number [.default (some (num 7))], scalar .number [.default (some (num 8))]]])]]
#guard valueAt plain [load []] "/v" == none
#guard valueAt plain [load [("v", num 12)]] "/v" == some (n 12)

private def plainChildren : Authored := root [.properties [("v", scalar .object [
  .anyOf [
    scalar .object [.properties [("a", scalar .number [.default (some (num 1))]),
      ("shared", scalar .number [.default (some (num 8))])]],
    scalar .object [.properties [("b", scalar .number [.default (some (num 2))]),
      ("shared", scalar .number [.default (some (num 9))])]]]])]]
#guard valueAt plainChildren [load []] "/v/a" == some (n 1)
#guard valueAt plainChildren [load []] "/v/b" == some (n 2)
#guard valueAt plainChildren [load []] "/v/shared" == none
#guard valueAt (root [.properties [("v", .schema [.anyOf [scalar .number [.default (some (num 3))]]])]])
  [load []] "/v" == none

private def tagged : Authored := root [.properties [("tag", scalar .string),
  ("v", scalar .number [.default (some (num 1))])],
  .discriminator ⟨"tag", [(.leaf (some (t "A")), 0), (.leaf (some (t "B")), 1)]⟩,
  .oneOf [.schema [.properties [("v", .schema [.default (some (num 7))])]],
          .schema [.properties [("v", .schema [.default (some (num 8))])]]]]
#guard valueAt tagged [load [("tag", str "B")]] "/v" == some (n 8)
#guard valueAt tagged [load [("tag", str "unknown")]] "/v" == some (n 1)

-- A referenced branch supplies the tag at the referring occurrence.
private def tagArm (tag : String) (value : Int) : Authored := .schema [.properties [
  ("tag", scalar .string [.constraint (.const (str tag))]),
  ("v", scalar .number [.default (some (num value))])]]

private def indirectTag : Authored := root [
  .definitions [("A", tagArm "A" 7), ("B", tagArm "B" 8)],
  .properties [("v", scalar .number [.default (some (num 1))])],
  .discriminator ⟨"tag", []⟩,
  .oneOf [.schema [.ref "#/$defs/A"], .schema [.ref "#/$defs/B"]]]
#guard valueAt indirectTag [load [("tag", str "B")]] "/v" == some (n 8)

-- MODEL.md 163–169. Type narrowing does not rewrite the supplied source.
private def narrows : Authored := root [
  .properties [("p", .schema [.type [.string, .number]]), ("toggle", scalar .boolean),
    ("receipt", scalar .string [.controls { active := some (some ([by_ "p"], fun r =>
      match r.headD none with | some (.num _) => true | _ => false)) }])],
  .allOf [.schema [
    .controls { active := some (some ([.value 0 ["p"], .value 0 ["toggle"]], fun r =>
      r[0]? == some (some (t "2")) && r[1]? == some (some (.bool true)))) },
    .properties [("p", scalar .number), ("also", scalar .string)]]]]
#guard (compile narrows).toOption.any fun c =>
  let s := play c.form [load [("p", str "2"), ("toggle", str "true"), ("receipt", str "visible"), ("also", str "hidden")]]
  (show_ c.form s).bind (·.lookup "/p") == some (n 2) &&
    (show_ c.form s).bind (·.lookup "/receipt") == some (t "visible") &&
    (show_ c.form s).bind (·.lookup "/also") == none &&
    (s.cell (at_ "p")).map Cell.content == some (.scalar (some (t "2")))

-- MODEL.md 110. An enclosing condition may admit a child whose own allOf supplies its kind.
private def onlyWhileShown : Authored := root [
  .properties [("on", scalar .boolean)], .if_ onRoot,
  .then_ (.schema [.properties [("v", .schema [.allOf [scalar .string [.default (some (str "shown"))]]])]])]
#guard valueAt onlyWhileShown [load [("on", bool true)]] "/v" == some (t "shown")
#guard valueAt onlyWhileShown [load [("on", bool false)]] "/v" == none

private def conflict (conditional : Bool) : Authored := root [
  .properties [("on", scalar .boolean), ("v", scalar .number)],
  .allOf [.schema [
    .controls { active := if conditional then some (some onRoot) else none },
    .properties [("v", scalar .string)]]]]
#guard match compile (conflict false) with
  | .error e => e.problem == .staticTypeConflict
  | _ => false
#guard (compile (conflict true)).toOption.any fun c =>
  let result := step c.form {} (load [("on", bool true), ("v", num 4)])
  result.isFinished && result.typeConflicts.length == 1 &&
    (show_ c.form result.state).bind (·.lookup "/v") == some (n 4)

-- MODEL.md 112. The callback bounds, set intersection, ordering and least common multiple share a table.
private def facets : Conjunction := Conjunction.single [
  .minimum 1, .minimum 3, .maximum 10, .maximum 9, .multipleOf 2, .multipleOf 3,
  .enum [num 3, num 6, num 7], .enum [num 6, num 9], .pattern "a", .pattern "b",
  .required ["v", "n"], .required ["n", "p"], .readOnly true, .readOnly false]
#guard facets.callback.minimum == some 3 && facets.callback.maximum == some 9
#guard facets.callback.multipleOf == some 6 && facets.accepts (num 6) && !facets.accepts (num 9)
#guard (facets.callback.enum.getD []).map literalTokens == [literalTokens (num 6)]
#guard facets.callback.pattern == some "a" && facets.callback.appended.length == 1 &&
  facets.callback.required == ["v", "n", "p"] && facets.callback.readOnly

private def prohibited : Authored := root [.options { virtual := some (some [
  ("group", { fields := ["v"], controls := { default := some none } })]) }]
#guard match compile prohibited with
  | .error e => e.problem == .virtualControl "group" "default"
  | _ => false
#guard match compile (root [.controls { inactiveValue := some none }]) with
  | .error e => e.problem == .inactiveValue
  | _ => false

-- MODEL.md 110. An authored empty container keyword still supplies structural evidence.
private def emptyContainers : Authored := root [.properties [
  ("obj", .schema [.properties []]), ("prefix", .schema [.prefixItems []]),
  ("legacy", .schema [.legacyItems []])]]
#guard (compile emptyContainers).toOption.any fun c =>
  let places := (play c.form [load []]).live
  (places.find? (·.slot == at_ "obj")).any (·.kind == .object) &&
  (places.find? (·.slot == at_ "prefix")).any (·.kind == .array) &&
  (places.find? (·.slot == at_ "legacy")).any (·.kind == .array)
#guard match compile (root [.properties [("both", .schema [.properties [], .prefixItems []])]]) with
  | .error e => e.problem == .inferredContainerUnion
  | _ => false

-- MODEL.md 110. A nullable scalar retains the non-null node type.
private def nullableSource : Authored := root [.properties [
  ("t", scalar .string [.nullable true]), ("i", .schema [.type [.number, .integer]]),
  ("nil", .schema [.type [.null]])]]
#guard (compile nullableSource).toOption.any fun c =>
  let s := play c.form [load [("t", .leaf (some .null)), ("i", num 5), ("nil", .leaf (some .null))]]
  (s.live.find? (·.slot == at_ "t")).any (fun p => p.kind == .string && p.accepted == [.string, .null]) &&
  (s.live.find? (·.slot == at_ "i")).any (fun p => p.kind == .number && p.accepted == [.number]) &&
  (show_ c.form s).bind (·.lookup "/nil") == some .null

-- MODEL.md 110. The conflicting selection restores the deciding row's accepted kinds.
private def narrowedConflict : Authored := root [
  .properties [("on", scalar .boolean), ("bad", scalar .boolean),
    ("v", .schema [.type [.number, .boolean]])],
  .allOf [
    .schema [.controls { active := some (some onRoot) }, .properties [("v", scalar .number)]],
    .schema [.controls { active := some (some ([.value 0 ["bad"]], fun r => isOn (r.headD none))) },
      .properties [("v", scalar .string)]]]]
#guard (compile narrowedConflict).toOption.any fun c =>
  let first := step c.form {} (load [("on", bool true), ("bad", bool false), ("v", num 4)])
  let second := step c.form first.state (.write (at_ "bad") (bool true))
  let accepted := fun (result : Result) =>
    (result.state.live.find? (·.slot == at_ "v")).map (fun p => (p.kind, p.accepted))
  first.isFinished && second.isFinished && accepted first == some (.union, [.number]) &&
    accepted second == some (.union, [.number, .boolean]) && second.typeConflicts.length == 1

-- MODEL.md 197. An authored watch subscribes even when its declaration is gated off.
private def watchesInactive : Authored := root [
  .properties [("on", scalar .boolean), ("q", scalar .number), ("trigger", scalar .number),
    ("v", scalar .number [localFormula 2])],
  .if_ onRoot, .then_ (.schema [.properties [("v", .schema [
    .controls { watch := some (some (.paths [by_ "trigger"])) }])]])]
#guard valueAt watchesInactive
  [startsOff, .write (at_ "v") (num 99), .write (at_ "trigger") (num 1)] "/v" == some (n 8)

-- MODEL.md 112. A preceding const constrains a later enum, and legacy bounds remain paired.
#guard (((Conjunction.single [.const (num 1), .enum [num 2]]).callback.enum.getD []).isEmpty)
#guard (Constraint.legacyClauses [.minimum 2, .legacyExclusiveMinimum true]).length == 1
#guard !(Conjunction.single [.minimum 2, .legacyExclusiveMinimum true]).accepts (num 2)
#guard (Conjunction.single [.minimum 0.5, .multipleOf 1.5, .multipleOf 2.0]).callback.multipleOf == some 6

-- MODEL.md 80. A reference uses its resource's JSON Pointer and rebinds the expression at the holder.
private def rebindingRef : Authored := root [
  .properties [("q", scalar .number), ("outer", scalar .object [.properties [
    ("q", scalar .number), ("v", .schema [.ref "#/$defs/a~1b"])]])],
  .definitions [("a/b", scalar .number [localFormula 2])]]
#guard valueAt rebindingRef [load [("q", num 1), ("outer", .obj [("q", num 5)])]] "/outer/v" == some (n 10)

private def forbiddenInUnusedDefinition : Authored := root [
  .definitions [("unused", scalar .number [.controls { inactiveValue := some none }])]]
#guard match compile forbiddenInUnusedDefinition with
  | .error e => e.problem == .inactiveValue && e.path == ["$defs", "unused"]
  | _ => false

-- MODEL.md 110. One flag setting decides in the compiled selection.
private def choosesFlag : Authored := root [
  .properties [("v", scalar .string [
    .controls { visible := some (some ([], fun _ => false)) }])],
  .allOf [.schema [.properties [("v", .schema [
    .controls { visible := some (some ([], fun _ => true)) }])]]]]
#guard (compile choosesFlag).toOption.any fun c =>
  let s := play c.form [load [("v", str "supplied")]]
  (s.live.find? (·.slot == at_ "v")).any (fun p => Marks.flag c.form s p .visible)

-- MODEL.md 108. A then keyword without a predicate contributes no setting.
#guard valueAt (root [.properties [("v", scalar .number)],
  .then_ (.schema [.properties [("v", .schema [.default (some (num 99))])]])]) [load []] "/v" == none

private def mappedAndInferred : Authored := root [
  .properties [("tag", scalar .string), ("v", scalar .number)],
  .discriminator ⟨"tag", [(.leaf (some (t "A")), 0)]⟩,
  .oneOf [
    .schema [.properties [("v", .schema [.default (some (num 7))])]],
    .schema [.properties [("tag", scalar .string [.constraint (.const (str "A"))]),
      ("v", .schema [.default (some (num 8))])]]]]
#guard match compile mappedAndInferred with
  | .error e => e.problem == .ambiguousTag "tag"
  | .ok _ => false

private def ownerGateAndChildGate : Authored := root [
  .controls {} [("v", {
    active := some (some ([], fun _ => false))
    derived := some (some ⟨[], give fun _ => 7⟩) })],
  .properties [("v", scalar .number [.controls { active := some (some ([], fun _ => true)) }])]]
#guard (compile ownerGateAndChildGate).toOption.any fun c =>
  let s := play c.form [load []]
  !s.live.any (·.slot == at_ "v") && (show_ c.form s).bind (·.lookup "/v") == none

-- MODEL.md 76. An array fragment's reset condition reaches each item it declares.
private def listReset : Authored := root [
  .properties [("on", scalar .boolean), ("clear", scalar .boolean), ("list", scalar .array [
    .allOf [.schema [
      .controls {
        active := some (some ([by_ "on"], fun r => isOn (r.headD none)))
        resetInteraction := some (some ([by_ "clear"], fun r => isOn (r.headD none))) },
      .items (scalar .string)]]])]]
#guard (compile listReset).toOption.any fun c =>
  let array := at_ "list"
  let start := load [("on", bool true), ("clear", bool false), ("list", .arr [str "first"])]
  let acts := [Marks.Act.input start, .input (.insert array 1 (str "next")),
    .mark (.item array 0) { isEdited := true }, .mark (.item array 1) { isEdited := true }]
  let before := Marks.run c.form acts
  let after := Marks.run c.form (acts ++ [.input (.write (at_ "clear") (bool true))])
  before.marks.length == 2 && after.marks.isEmpty &&
    (show_ c.form after.core).bind (·.lookup "/list/1") == some (t "next")

-- MODEL.md 187–192. The real children and the outer fragment retain their stated defaults.
private def ordinaryChildren : Authored := root [
  .properties ([("on", scalar .boolean)] ++ ["a", "b", "c"].map
    (fun name => (name, scalar .string [.default (some (str "own"))]))),
  .allOf [.schema [.properties [("c", .schema [.default (some (str "fragment"))])]]]]
#guard [false, true].all fun enabled =>
  let input := load [("on", bool enabled)]
  valueAt ordinaryChildren [input] "/a" == some (t "own") &&
  valueAt ordinaryChildren [input] "/b" == some (t "own") &&
  valueAt ordinaryChildren [input] "/c" == some (t "fragment")

end AutomatonModel.Schema.Scenes
