import AutomatonModel.Engine
import AutomatonModel.Schema.Compile

/-! The places where the hypotheses were expected to break. Each reading is checked by the build. -/

namespace AutomatonModel.Hard
open Shape (Slot)
open Engine

def n (i : Int) : Data := .num i
def t (s : String) : Data := .str s
def num (i : Int) : Tree := .leaf (some (n i))
def str (s : String) : Tree := .leaf (some (t s))
def bool (b : Bool) : Tree := .leaf (some (.bool b))
def at_ (key : String) : Slot := .prop .root key
def by_ (key : String) : Ref := .value 1 [key]

def int : Reading → Int | some (.num i) => i | _ => 0
def isOn (r : Reading) : Bool := r == some (.bool true)
def give (f : List Reading → Int) : List Reading → Answer := fun r => .set (some (n (f r)))

def field (key : String) (kind : Kind) (rules : List Rule := [])
    (active : Option (List Ref × (List Reading → GateAnswer)) := none) : Declaration :=
  { pattern := [.name key], kind, active, rules }
def derived (reads : List Ref) (f : List Reading → Int) : Rule := ⟨.derived, ⟨reads, give f⟩⟩
def form (declarations : List Declaration) (limit := 64) : Form :=
  ⟨{ pattern := [], kind := .object } :: declarations, limit, [], false⟩

-- Authored fixtures check construction with a guard before using the resulting form.
def authoredForm (schema : Schema.Authored) : Form :=
  (Schema.compile schema).toOption.elim ⟨[], 0, [], false⟩ (·.form)

def seen (F : Form) (inputs : List Input) := show_ F (play F inputs)
def finished (F : Form) (inputs : List Input) : List Bool :=
  (inputs.foldl (fun (s, marks) i => let r := step F s i; (r.state, marks ++ [r.isFinished])) (({} : State), [])).2

/-! ### 1. Computed facts that read themselves -/

/-- `a` is there unless `b` is, and the other way round. The declaration order singles out the first place. -/
def eachOther : Form := form [
  field "a" .number [] (some ([by_ "b"], fun r => r == [none])),
  field "b" .number [] (some ([by_ "a"], fun r => r == [none]))]
#guard finished eachOther [.load (.obj [])] == [true]
#guard finished eachOther [.load (.obj [("a", num 1), ("b", num 2)])] == [true]

/-- `x` is there unless it reads 1: holding 1 has no consistent answer, anything else does. -/
def selfHiding : Form := form [field "x" .number [] (some ([.value 0 []], fun r => r != [some (n 1)]))]
#guard finished selfHiding [.load (.obj [("x", num 1)]), .write (at_ "x") (num 2)] == [false, false]
#guard seen selfHiding [.load (.obj [("x", num 1)]), .write (at_ "x") (num 2)] == some []
#guard seen selfHiding [.load (.obj [("x", num 1)]), .load (.obj [("x", num 2)])] == some [("/x", n 2)]

/-- An oscillating formula leaves the last settled value and admits the following input. -/
def circle (f : Int → Int) : Form := form [
  field "on" .boolean, field "memo" .string,
  field "x" .number [⟨.derived, ⟨[by_ "on", .value 0 []], fun r =>
    if isOn (r.headD none) then .set (some (n (f (int (r[1]?.join))))) else .keep⟩⟩]]
def turnOn : List Input := [.load (.obj [("x", num 0)]), .write (at_ "on") (bool true)]
#guard seen (circle fun x => min (x + 1) 5) turnOn == some [("/on", .bool true), ("/x", n 5)]
#guard finished (circle fun x => 1 - x) turnOn == [true, false]
#guard seen (circle fun x => 1 - x) (turnOn ++ [.write (at_ "memo") (str "kept"), .write (at_ "on") (bool false)]) ==
  some [("/on", .bool false), ("/memo", t "kept"), ("/x", n 0)]

/-! ### 2. The input with no solution is rejected -/

/-- `price = q * 2` beside a loop that never settles while `bad`. -/
def besideLoop : Form := form [
  field "bad" .boolean, field "q" .number,
  field "price" .number [derived [by_ "q"] fun r => int (r.headD none) * 2],
  field "loop" .number [⟨.derived, ⟨[by_ "bad", .value 0 []], fun r =>
    if isOn (r.headD none) then .set (some (n (int (r[1]?.join) + 1))) else .set (some (n 0))⟩⟩]]
def whileBad : List Input := [.load (.obj [("q", num 1)]), .write (at_ "bad") (bool true),
  .write (at_ "q") (num 5), .write (at_ "price") (num 99), .write (at_ "bad") (bool false)]
#guard finished besideLoop whileBad == [true, false, true, true, true]
#guard (seen besideLoop whileBad).bind (·.lookup "/price") == some (n 99)
-- A caller may replace a calculated value immediately after a refused input.
#guard (seen besideLoop (whileBad.set 3 (.write (at_ "price") (num 2)))).bind (·.lookup "/price") == some (n 2)
#guard (seen besideLoop (whileBad.eraseIdx 3)).bind (·.lookup "/price") == some (n 10)
#guard (seen besideLoop (whileBad ++ [.write (at_ "q") (num 7)])).bind (·.lookup "/price") == some (n 14)

/-! ### 3. Array items that move, and a kind that changes inside one -/

/-- `rows[].total = qty * 10`; `v` is a number or a string depending on `mode`. -/
private def rowSchema : Schema.Authored :=
  let constrain := fun (mode : String) (field : Schema.Authored) =>
    Schema.Authored.schema [
      .controls { active := some (some ([.value 0 ["mode"]], fun r => r == [some (t mode)])) },
      .properties [("v", field)]]
  .schema [.type [.object], .properties [("rows", .schema [.type [.array],
    .items (.schema [.type [.object], .properties [
      ("qty", .schema [.type [.number]]),
      ("total", .schema [.type [.number],
        .controls { derived := some (some ⟨[by_ "qty"], give (fun r => int (r.headD none) * 10)⟩) }]),
      ("mode", .schema [.type [.string]])],
      .allOf [
        constrain "n" (.schema [.type [.number], .default (some (num 7))]),
        constrain "s" (.schema [.type [.string]])]])])]]

#guard (Schema.compile rowSchema).toOption.isSome

def rows : Form := authoredForm rowSchema

def two : Input := .load (.obj [("rows", .arr [.obj [("qty", num 1)], .obj [("qty", num 2)]])])
def inRow (number : Nat) (key : String) : Slot := .prop (.item (at_ "rows") number) key
/-- The user overrides the second row's total, then a row arrives in front and the first leaves. -/
def moved : List Input := [two, .write (inRow 1 "total") (num 99),
  .insert (at_ "rows") 0 (.obj [("qty", num 5)]), .remove (at_ "rows") 1]
#guard seen rows moved ==
  some [("/rows/0/qty", n 5), ("/rows/0/total", n 50), ("/rows/1/qty", n 2), ("/rows/1/total", n 99)]
#guard (play rows moved).cells.all fun e => !e.1.isWithin (.item (at_ "rows") 0)

def switched : List Input := [.load (.obj [("rows", .arr [.obj [("mode", str "n"), ("v", num 3)]])]),
  .write (inRow 0 "mode") (str "s"), .write (inRow 0 "mode") (str "n")]
#guard seen rows (switched.take 1) == some [("/rows/0/total", n 0), ("/rows/0/mode", t "n"), ("/rows/0/v", n 3)]
#guard (seen rows (switched.take 2)).bind (·.lookup "/rows/0/v") == none
#guard (seen rows switched).bind (·.lookup "/rows/0/v") == some (n 7)

/-! ### 4. Data, default and formula meeting at one place during a load -/

def meeting (hasDefault : Bool) : Form := form [
  field "q" .number, field "other" .number,
  field "price" .number (derived [by_ "q"] (fun r => int (r.headD none) * 2) ::
    if hasDefault then [⟨.default, ⟨[], give fun _ => 10⟩⟩] else [])]
def price (F : Form) (inputs : List Input) := (seen F inputs).bind (·.lookup "/price")
def given : Input := .load (.obj [("q", num 2), ("price", num 99)])
def bare : Input := .load (.obj [("q", num 2)])
#guard price (meeting true) [given] == some (n 99)
#guard price (meeting true) [bare] == some (n 10)
#guard price (meeting false) [bare] == some (n 4)
#guard price (meeting true) [given, .write (at_ "other") (num 1)] == some (n 99)
#guard price (meeting true) [given, .write (at_ "q") (num 3)] == some (n 6)
#guard price (meeting false) [bare, .write (at_ "price") (num 9), .write (at_ "other") (num 1)] == some (n 9)

/-! ### 5. One value given by a field and by its whole object -/

def boxed : Form := form [
  field "box" .object,
  { pattern := [.name "box", .name "q"], kind := .number },
  { pattern := [.name "box", .name "price"], kind := .number
    rules := [derived [by_ "q"] fun r => int (r.headD none) * 2] }]
def box (entries : List (String × Tree)) : Input := .write (at_ "box") (.obj entries)
def inBox (inputs : List Input) :=
  (seen boxed (.load (.obj [("box", .obj [("q", num 1)])]) :: inputs)).bind (·.lookup "/box/price")
#guard inBox [.write (.prop (at_ "box") "price") (num 9)] == some (n 9)
#guard inBox [box [("q", num 1), ("price", num 9)]] == some (n 9)
#guard inBox [box [("q", num 1)]] == some (n 2)
#guard inBox [box [("q", num 4), ("price", num 9)]] == some (n 8)

/-! ### 6. Leaving, returning, throwing and injecting -/

def concealing : Form := form [
  field "on" .boolean,
  field "kept" .string [] (some ([by_ "on"], fun r => isOn (r.headD none))),
  field "cleared" .string [⟨.clear, ⟨[], fun _ => .keep⟩⟩, ⟨.default, ⟨[], fun _ => .set (some (t "D"))⟩⟩]
    (some ([by_ "on"], fun r => isOn (r.headD none)))]
def hideAndShow : List Input := [.load (.obj [("on", bool true), ("kept", str "k"), ("cleared", str "c")]),
  .write (at_ "on") (bool false), .write (at_ "on") (bool true)]
#guard seen concealing hideAndShow == some [("/on", .bool true), ("/kept", t "k"), ("/cleared", t "D")]

/-- A throwing formula rejects the context change and leaves later writes available. -/
def throwing : Form := form [
  field "q" .number, field "price" .number [⟨.derived, ⟨[by_ "q", .context "bad"], fun r =>
    if isOn (r[1]?.join) then .threw else .set (some (n (int (r.headD none) * 2)))⟩⟩]]
def throwThenRecover : List Input := [.load (.obj [("q", num 1)]), .context "bad" (.bool true),
  .write (at_ "q") (num 5), .context "bad" (.bool false)]
#guard finished throwing throwThenRecover == [true, false, true, true]
#guard price throwing (throwThenRecover.take 3) == some (n 10)
#guard price throwing throwThenRecover == some (n 10)

/-- `a` injects into `b`, and `c` reads `b`. -/
def chained : Form := form [
  field "a" .number [⟨.inject (by_ "b"), ⟨[], give fun r => int (r.headD none) + 1⟩⟩], field "b" .number,
  field "c" .number [derived [by_ "b"] fun r => int (r.headD none) * 10]]
#guard seen chained [.load (.obj [("a", num 0), ("b", num 5)]), .write (at_ "a") (num 2)] ==
  some [("/a", n 2), ("/b", n 3), ("/c", n 30)]

end AutomatonModel.Hard
