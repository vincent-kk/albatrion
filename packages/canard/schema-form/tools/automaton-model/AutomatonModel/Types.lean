import AutomatonModel.Hard

/-! Conversion, narrowing and tuples, and the places where they meet. -/

namespace AutomatonModel.Types
open Shape (Slot)
open Engine Hard

/-! ### The conversion table -/

def samples : List Data := [n 3, n 1, t "3", t "x", t "true", .bool true]
#guard samples.map (convert [.string]) ==
  [some (t "3"), some (t "1"), some (t "3"), some (t "x"), some (t "true"), some (t "true")]
#guard samples.map (convert [.number]) == [some (n 3), some (n 1), some (n 3), none, none, some (n 1)]
#guard samples.map (convert [.boolean]) == [none, some (.bool true), none, none, some (.bool true), some (.bool true)]
#guard convert [.number, .boolean] (t "1") == some (n 1)

/-! ### Narrowing a union by a condition that reads it -/

/-- MODEL.md, The read rule: `p` narrows itself to a number while it is stored as text and `toggle` holds. -/
private def narrowingSchema : Schema.Authored := .schema [.type [.object],
  .properties [
    ("p", .schema [.type [.string, .number]]),
    ("toggle", .schema [.type [.boolean]]),
    ("receipt", .schema [.type [.string], .controls {
      active := some (some ([by_ "p"], fun
        | [some (.num _)] => true
        | _ => false)) }])],
  .allOf [.schema [
    .controls { active := some (some ([.value 0 ["p"], .value 0 ["toggle"]], fun
      | [some (.str _), on] => isOn on
      | _ => false)) },
    .properties [("p", .schema [.type [.number]])]]]]

#guard (Schema.compile narrowingSchema).toOption.isSome

def narrowing : Form := authoredForm narrowingSchema

def loaded : Input := .load (.obj [("p", str "2"), ("toggle", str "true"), ("receipt", str "visible")])
#guard finished narrowing [loaded] == [true]
#guard seen narrowing [loaded] == some [("/p", n 2), ("/toggle", .bool true), ("/receipt", t "visible")]
-- The text comes back when the narrowing lifts, because reading never rewrote it.
#guard seen narrowing [loaded, .write (at_ "toggle") (bool false)] == some [("/p", t "2"), ("/toggle", .bool false)]
-- A value written over an equal reading is a claim: the number stays a number.
#guard (seen narrowing [loaded, .write (at_ "p") (num 2), .write (at_ "toggle") (bool false)]).bind (·.lookup "/p")
  == some (n 2)

/-! ### Tuples -/

/-- `[number, string, ...boolean]` -/
private def tupleSchema : Schema.Authored := .schema [
  .type [.object],
  .properties [("t", .schema [.type [.array],
    .prefixItems [.schema [.type [.number]], .schema [.type [.string]]],
    .items (.schema [.type [.boolean]])])]]

#guard (Schema.compile tupleSchema).toOption.isSome

def tuple : Form := authoredForm tupleSchema

def tupled (items : List Tree) : Input := .load (.obj [("t", .arr items)])
def start : Input := tupled [num 1, str "a", bool true]
#guard seen tuple [start] == some [("/t/0", n 1), ("/t/1", t "a"), ("/t/2", .bool true)]
-- The 1 moves under `string` and reads as text, and `a` moves under `boolean`, which refuses it.
#guard seen tuple [start, .insert (at_ "t") 0 (num 7)] == some [("/t/0", n 7), ("/t/1", t "1"), ("/t/3", .bool true)]
-- Moving back gives the same value again: it was kept while it could not be read.
#guard seen tuple [start, .insert (at_ "t") 0 (num 7), .remove (at_ "t") 0] == seen tuple [start]

/-- A declared position takes its default without data, and the array grows to hold it. -/
def route : Form := ⟨[
  { pattern := [], kind := .object }, field "r" .array,
  { pattern := [.name "r", .position 0], kind := .string },
  { pattern := [.name "r", .position 1], kind := .number, rules := [⟨.default, ⟨[], give fun _ => 5⟩⟩] },
  field "length" .number [⟨.derived, ⟨[.count 1 ["r"]], fun r => .set (r.headD none)⟩⟩]], 64, [], false⟩
#guard seen route [.load (.obj [("r", .arr [str "home"])])] ==
  some [("/r/0", t "home"), ("/r/1", n 5), ("/length", n 2)]
#guard seen route [.load (.obj [("r", .arr [])])] == some [("/r/1", n 5), ("/length", n 2)]
#guard (seen route [.load (.obj [("r", .arr [])]), .write (.item (at_ "r") 0) (str "x")]).bind (·.lookup "/r/0") == some (t "x")

/-- `[string, ...{ qty, total }]`: a row keeps its typed total within the tail and starts anew outside it. -/
def ledger : Form := ⟨[
  { pattern := [], kind := .object }, field "rows" .array,
  { pattern := [.name "rows", .position 0], kind := .string },
  { pattern := [.name "rows", .item], kind := .object },
  { pattern := [.name "rows", .item, .name "qty"], kind := .number },
  { pattern := [.name "rows", .item, .name "total"], kind := .number
    rules := [derived [by_ "qty"] fun r => int (r.headD none) * 10] }], 64, [], false⟩
def booked : List Input := [.load (.obj [("rows", .arr [str "title", .obj [("qty", num 1)]])]),
  .write (inRow 1 "total") (num 99)]
#guard (seen ledger (booked ++ [.insert (at_ "rows") 1 (.obj [("qty", num 2)])])).bind (·.lookup "/rows/2/total") == some (n 99)
#guard seen ledger (booked ++ [.remove (at_ "rows") 0]) == some []
#guard (seen ledger (booked ++ [.remove (at_ "rows") 0, .insert (at_ "rows") 0 (str "new")])).bind (·.lookup "/rows/1/total") == some (n 99)

end AutomatonModel.Types
