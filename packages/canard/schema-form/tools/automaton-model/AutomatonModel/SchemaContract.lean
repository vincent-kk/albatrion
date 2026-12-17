import AutomatonModel.Schema.Compile
import AutomatonModel.Marks

/-! Authored schemas and what they must show. Written by the verifier, like Contract.lean; the implementer does not
edit it. The present engine or the reference interpreter was run for every scene, unless a line says otherwise. -/

namespace AutomatonModel.SchemaContract
open Engine Hard Schema

def scalar (kind : Kind) (keys : List Keyword := []) : Authored := .schema (.type [kind] :: keys)
def object (keys : List Keyword) : Authored := .schema (.type [.object] :: keys)
def says (b : Bool) : FieldControls := { active := some (some ([], fun _ => .selected b)) }
def whileOn (key : String) : FieldControls := { active := some (some ([.value 0 [key]], fun r => isOn (r.headD none))) }
def times (k : Int) : FieldControls := { derived := some (some ⟨[by_ "q"], give fun r => k * int (r.headD none)⟩) }
def reading (schema : Authored) (inputs : List Input) (key : String) : Reading :=
  (compile schema).toOption.bind fun c => (seen c.form inputs).bind (·.lookup key)

/-! ### A field shows when the field itself and every `active` an owner states for it allow it -/

def own : Option Bool → Authored
  | none => scalar .string
  | some b => scalar .string [.controls (says b)]
def atOwner (owner : Bool) (self : Option Bool) : Authored :=
  object [.controls {} [("v", says owner)], .properties [("v", own self)]]
def vText : Input := .load (.obj [("v", str "x")])
#guard [none, some true].all fun self => reading (atOwner true self) [vText] "/v" == some (t "x")
#guard [none, some true, some false].all fun self => reading (atOwner false self) [vText] "/v" == none
#guard reading (atOwner true (some false)) [vText] "/v" == none
/-- The owner says it in a fragment of its own parent. -/
def inFragment (owner : Bool) (self : Option Bool) : Authored := object [
  .properties [("on", scalar .boolean), ("box", object [.properties [("v", own self)]])],
  .allOf [.schema [.controls (whileOn "on"), .properties [("box", .schema [.controls {} [("v", says owner)]])]]]]
def boxed (on_ : Bool) : Input := .load (.obj [("on", bool on_), ("box", .obj [("v", str "x")])])
#guard [none, some true].all fun self => reading (inFragment true self) [boxed true] "/box/v" == some (t "x")
#guard [none, some true].all fun self => reading (inFragment false self) [boxed true] "/box/v" == none
-- What an owner states in a fragment that is off does not hold, so it does not allow the field either.
#guard [true, false].all fun owner => [none, some true].all fun self =>
  reading (inFragment owner self) [boxed false] "/box/v" == none

/-! ### What a fragment inside a field says about the field

The product engine applies it to the field; the reference interpreter ignores it. -/

def inField : Authored := object [.properties [("on", scalar .boolean), ("q", scalar .number),
  ("v", scalar .number [.controls (times 2), .allOf [.schema [.controls { times 3 with active := some (some ([by_ "on"], fun r => isOn (r.headD none))) }]]])]]
def q2 : Input := .load (.obj [("q", num 2)])
def turnsOn : Input := .write (at_ "on") (bool true)
#guard reading inField [q2] "/v" == some (n 4)
#guard reading inField [q2, turnsOn] "/v" == some (n 6)
#guard reading inField [q2, turnsOn, .write (at_ "q") (num 5)] "/v" == some (n 15)

/-! ### One tag value that names two alternatives is an authoring error -/

def tagged (second : String) (mapping : List (Tree × Nat)) : Authored := object [
  .discriminator ⟨"tag", mapping⟩,
  .oneOf ([(7, "A"), (8, second)].map fun (value, tag) => .schema [.properties [
    ("tag", .schema [.constraint (.const (str tag))]), ("v", scalar .number [.default (some (num value))])]])]
def isRefused (schema : Authored) : Bool := match compile schema with | .error _ => true | .ok _ => false
#guard reading (tagged "B" []) [.load (.obj [("tag", str "B")])] "/v" == some (n 8)
#guard isRefused (tagged "A" [])
#guard isRefused (tagged "B" [(str "A", 1)])

/-! ### Two details of empty values -/

def published (schema : Authored) (inputs : List Input) : Reading :=
  (compile schema).toOption.bind fun c => (play c.form inputs).out.reading
/-- An empty item that accepts several kinds besides null has no kind of its own to show. -/
def listOf (kinds : List Kind) : Authored := object [.properties [("z", scalar .array [.items (.schema
  ([.type kinds, .properties [("c", scalar .number)]] ++ if kinds.contains .array then [.items (scalar .number)] else []))])]]
def emptyItem : Input := .load (.obj [("z", .arr [.obj [], .obj [("c", num 1)]])])
def shownItems (first : Data) : Reading := some (.obj [("z", .arr [first, .obj [("c", n 1)]])])
#guard [[Kind.object, .string], [.object, .array]].all fun kinds => published (listOf kinds) [emptyItem] == shownItems .null
#guard [[Kind.object], [.object, .null]].all fun kinds => published (listOf kinds) [emptyItem] == shownItems (.obj [])
-- The product engine; the reference interpreter omits it.
#guard published (scalar .string) [.load (str "")] == some (t "")

/-! ### A write below a container that holds something else makes the container -/

def misfitBox : Authored := object [.properties [("p", object [.properties [("x", scalar .number)]])]]
#guard published misfitBox [.load (.obj [("p", str "bad")]), .write (.prop (at_ "p") "x") (num 3)] ==
  some (.obj [("p", .obj [("x", n 3)])])

/-! ### Items stay the same items under a whole write, position by position -/

def rowsOf : Authored := object [.properties [("rows", scalar .array [.items (object [.properties [
  ("q", scalar .number), ("d", scalar .number [.controls (times 2)])]])])]]
def rowTree (q : Int) (d : Option Int) : Tree := .obj (("q", num q) :: (d.map fun d => ("d", num d)).toList)
def rowsShown (rows : List (Int × Int)) : Reading :=
  some (.obj [("rows", .arr (rows.map fun (q, d) => .obj [("q", n q), ("d", n d)]))])
def twoRows : Input := .load (.obj [("rows", .arr [rowTree 1 none, rowTree 2 none])])
-- The first keeps the 9 it is given, because what its formula reads is the same; the second is asked again; the third is new.
#guard published rowsOf [twoRows, .write (at_ "rows") (.arr [rowTree 1 (some 9), rowTree 3 (some 11), rowTree 4 none])] ==
  rowsShown [(1, 9), (3, 6), (4, 8)]
#guard published rowsOf [twoRows, .write (at_ "rows") (.arr [rowTree 5 none])] == rowsShown [(5, 10)]

/-! ### When a write says nothing new -/

def nested : Authored := object [.properties [("x", object [.properties [("c", scalar .array [.items (scalar .string)])]]),
  ("z", .schema [.type [.object, .array], .properties [("d", scalar .string), ("c", scalar .string)], .items (scalar .number)])]]
-- Clearing what is not there says nothing, and makes no containers on the way.
#guard published nested [.load (.obj []), .write (.vacant (.prop (at_ "x") "c") 2) (.leaf none)] == some (.obj [])
-- `z` shows an array now. A write to a child of the object it was is a write, also when the child once held the same.
def wasObject : List Input := [.load (.obj [("z", .obj [("d", str "A"), ("c", str "B")])]), .write (.vacant (at_ "z") 1) (num 3)]
#guard published nested wasObject == some (.obj [("z", .arr [.null, n 3])])
#guard ["A", "N"].all fun text => published nested (wasObject ++ [.write (.prop (at_ "z") "d") (str text)]) ==
  some (.obj [("z", .obj [("d", t text), ("c", t "B")])])

end AutomatonModel.SchemaContract
