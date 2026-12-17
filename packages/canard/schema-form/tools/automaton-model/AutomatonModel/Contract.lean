import AutomatonModel.Laws
import AutomatonModel.Marks

/-!
Owned by the verifier. The engine is built by someone else, who may not edit this file: laws and
scenes are stated here again in full, so a proof that comes to prove less, or a definition that comes
to mean something else, stops compiling.
-/

namespace AutomatonModel.Contract
open Shape (Slot)
open Engine Hard

/-! ### Laws -/

/-- An operation that cannot settle changes nothing: the last settled state stays, and no answer is kept. -/
example (F : Form) (s : State) (i : Input) (h : (step F s i).outcome = .failed) :
    (step F s i).state = s ∧ (step F s i).log = [] :=
  failure_keeps_state F s i h

/-- A form that never settled is not open: it takes a load and nothing else. -/
example (F : Form) (s : State) (i : Input) (closed : s.isOpen = false) (other : i.isLoad = false) :
    (step F s i).outcome = .refused ∧ (step F s i).state = s ∧ (step F s i).log = [] :=
  closed_refuses F s i closed other

/-- Marks never reach a value. -/
example (F : Form) (w : Marks.Whole) (i : Input) :
    (w.step F (.input i)).core = (Engine.step F w.core i).state :=
  Marks.marks_do_not_reach_values F w i

/-! ### Conditions run in declaration order, each seeing what came before it -/

/-- `a` unless `b`, `b` unless `a`: running them settles on the first declared. -/
def bothGiven : Input := .load (.obj [("a", num 1), ("b", num 2)])
#guard finished eachOther [bothGiven] == [true]
#guard seen eachOther [bothGiven] == some [("/a", n 1)]
def eachOtherSwapped : Form := form [
  field "b" .number [] (some ([by_ "a"], fun r => r == [none])),
  field "a" .number [] (some ([by_ "b"], fun r => r == [none]))]
#guard seen eachOtherSwapped [bothGiven] == some [("/b", n 2)]

/-! ### A formula answers when what it reads changes, and at no other time -/

def subscribing : Form := form [field "memo" .string, field "q" .number,
  field "price" .number [derived [by_ "q"] fun r => int (r.headD none) * 2]]
/-- A value the user gave stands until the subscription changes, and not longer. -/
def overriding : List Input := [.load (.obj [("q", num 1)]), .write (at_ "price") (num 9), .write (at_ "memo") (str "x"), .write (at_ "q") (num 2)]
#guard (seen subscribing (overriding.take 3)).bind (·.lookup "/price") == some (n 9)
#guard (seen subscribing overriding).bind (·.lookup "/price") == some (n 4)

/-! ### An expression that throws and a loop that does not end refuse the input alike -/

def outcomes (F : Form) (inputs : List Input) : List Outcome :=
  (inputs.foldl (fun (s, l) i => let r := step F s i; (r.state, l ++ [r.outcome])) (({} : State), [])).2
/-- `price` throws when `q` is 5. -/
def fragile : Form := form [field "memo" .string, field "q" .number, field "price" .number [⟨.derived, ⟨[by_ "q"], fun r =>
  if r.headD none == some (n 5) then .threw else .set (some (n (int (r.headD none) * 2)))⟩⟩]]
def refusing : List Input := [.load (.obj [("q", num 1)]), .write (at_ "q") (num 5), .write (at_ "memo") (str "x"), .write (at_ "q") (num 6)]
#guard outcomes fragile refusing == [.finished, .failed, .finished, .finished]
#guard seen fragile (refusing.take 2) == some [("/q", n 1), ("/price", n 2)]
#guard seen fragile refusing == some [("/memo", t "x"), ("/q", n 6), ("/price", n 12)]
#guard outcomes (circle fun x => 1 - x) (turnOn ++ [.write (at_ "memo") (str "x")]) == [.finished, .failed, .finished]
-- A load that cannot settle leaves an open form as it was, and a new form closed.
#guard seen fragile (refusing ++ [.load (.obj [("q", num 5)])]) == seen fragile refusing
#guard outcomes fragile [.load (.obj [("q", num 5)]), .write (at_ "q") (num 1), .load (.obj [("q", num 1)])] == [.failed, .refused, .finished]
/-- Each one more than the other: nothing settles, so the form never opens. -/
def endless : Form := form [field "a" .number [derived [by_ "b"] fun r => int (r.headD none) + 1],
  field "b" .number [derived [by_ "a"] fun r => int (r.headD none) + 1]]
#guard outcomes endless [.load (.obj []), .load (.obj [])] == [.failed, .failed]

/-! ### Within one input the later wave stands, whoever wrote it -/

def injecting (target : String) (v : Int) : Rule :=
  ⟨.inject (by_ target), ⟨[], fun r => if int (r.headD none) > 0 then .set (some (n v)) else .keep⟩⟩
def couponOn : List Input := [.load (.obj [("a", num 1), ("rate", num 1), ("coupon", num 0), ("total", num 30)]), .write (at_ "coupon") (num 1)]
def total (F : Form) (inputs : List Input) := (seen F inputs).bind (·.lookup "/total")

/-- The formula reads nothing the injection changed, so nothing asks it and 50 stays. -/
def unmoved : Form := form [field "a" .number, field "coupon" .number [injecting "total" 50],
  field "total" .number [derived [by_ "a"] fun r => int (r.headD none) * 10]]
#guard total unmoved couponOn == some (n 50)
/-- The injection also changes what the formula reads: the formula answers in the next wave. -/
def moved : Form := form [field "rate" .number, field "coupon" .number [injecting "total" 50, injecting "rate" 7],
  field "total" .number [derived [by_ "rate"] fun r => int (r.headD none) * 10]]
#guard total moved couponOn == some (n 70)
/-- The formula reads the very place it writes. -/
def ownReader : Form := form [field "coupon" .number [injecting "total" 57],
  field "total" .number [derived [.value 0 []] fun r => int (r.headD none) / 10 * 10]]
#guard total ownReader couponOn == some (n 50)

/-! ### A formula also answers when its place is given nothing

Leaving a place out says nothing, so the formula answers. Clearing it says "absent", which stands.
-/

def priceAt : Slot := .prop (at_ "box") "price"
def nine : Input := .write priceAt (num 9)
def clear : Input := .write priceAt (.leaf none)
#guard inBox [] == some (n 2)
#guard inBox [nine, box [("q", num 1)]] == some (n 2)
#guard inBox [nine, box [("q", num 1), ("price", .leaf none)]] == some (n 2)
#guard inBox [box [("q", num 1), ("price", num 9)]] == some (n 9)
#guard inBox [box [("q", num 4), ("price", num 9)]] == some (n 8)
#guard inBox [nine, box [("q", num 4)]] == some (n 8)
#guard inBox [nine, clear] == none
#guard inBox [clear, .write (.prop (at_ "box") "q") (num 1)] == none
#guard inBox [clear, .write (.prop (at_ "box") "q") (num 3)] == some (n 6)
#guard seen rows [two, .write (inRow 0 "total") (num 99), .write (at_ "rows") (.arr [.obj [("qty", num 1)], .obj [("qty", num 3)]])] ==
  some [("/rows/0/qty", n 1), ("/rows/0/total", n 10), ("/rows/1/qty", n 3), ("/rows/1/total", n 30)]
/-- A default is given once, when its place appears, so leaving it out later does not bring it back. -/
def defaulted : Form := form [field "box" .object, { pattern := [.name "box", .name "q"], kind := .number },
  { pattern := [.name "box", .name "tag"], kind := .number, rules := [⟨.default, ⟨[], give fun _ => 7⟩⟩] }]
#guard seen defaulted [.load (.obj [("box", .obj [("q", num 1)])])] == some [("/box/q", n 1), ("/box/tag", n 7)]
#guard seen defaulted [.load (.obj [("box", .obj [("q", num 1)])]), box [("q", num 2)]] == some [("/box/q", n 2)]

/-! ### An insertion outside the array is refused and leaves the state as it was -/

def far (index : Nat) : List Input := [two, .insert (at_ "rows") index (.obj [("qty", num 5)])]
#guard play rows (far 8) == play rows [two]
#guard play rows (far 3) == play rows [two]
-- The end of the array is a place to insert at.
#guard (seen rows (far 2)).bind (·.lookup "/rows/2/total") == some (n 50)

/-! ### A rule's scalar over an array ends the items -/

def overArray : Form := form [field "go" .number [⟨.inject (by_ "v"), ⟨[], give fun r => int (r.headD none)⟩⟩], field "v" .number]
def overwritten : List Input := [.load (.obj [("v", .arr [num 1])]), .write (at_ "go") (num 9)]
#guard seen overArray overwritten == some [("/go", n 9), ("/v", n 9)]
#guard (play overArray overwritten).cells.all fun e => !e.1.isWithin (.item (at_ "v") 0)

/-! ### A hidden place is paused: nothing changes it, and it goes on where it stopped -/

def whenOn : Option (List Ref × (List Reading → GateAnswer)) := some ([by_ "on"], fun r => isOn (r.headD none))
def pausing : Form := form [field "on" .boolean, field "q" .number, field "a" .number,
  field "price" .number [derived [by_ "q"] fun r => int (r.headD none) * 2] whenOn,
  field "h" .string [⟨.default, ⟨[], fun _ => .set (some (t "D"))⟩⟩] whenOn,
  field "city" .string [] whenOn,
  field "zip" .number [⟨.inject (by_ "city"), ⟨[], fun r => if r.headD none == some (n 7) then .set (some (t "seven")) else .keep⟩⟩]]
def open_ : Input := .write (at_ "on") (bool true)
def close_ : Input := .write (at_ "on") (bool false)
def after (inputs : List Input) (key : String) : Reading :=
  (seen pausing (.load (.obj [("on", bool true), ("q", num 1), ("city", str "Busan")]) :: inputs)).bind (·.lookup key)

-- The user's value goes on, also in a formula whose subscription did not change meanwhile.
#guard after [.write (at_ "price") (num 9), close_, open_] "/price" == some (n 9)
#guard after [.write (at_ "price") (num 9), close_, .write (at_ "q") (num 3), open_] "/price" == some (n 6)
#guard after [.write (at_ "price") (num 9), close_, .write (at_ "q") (num 3), .write (at_ "q") (num 1), open_] "/price" == some (n 9)
#guard after [.write (at_ "h") (str "X"), close_, open_] "/h" == some (t "X")
-- Cleared stays cleared: the default was given once and is not given again.
#guard after [.write (at_ "h") (.leaf none), close_, open_] "/h" == none
-- Nothing is written to a hidden place, by a whole write or by an injection.
#guard after [.write (at_ "h") (str "X"), close_, .write .root (.obj [("on", bool false), ("a", num 2), ("h", str "Y")]), open_] "/h" == some (t "X")
#guard after [close_, .write (at_ "zip") (num 7), open_] "/city" == some (t "Busan")
-- What counts is where the place stands when the operation ends.
#guard after [close_, .write .root (.obj [("on", bool true), ("q", num 1), ("h", str "Y")])] "/h" == some (t "Y")
-- It stops with what it held when it hid: what was said to it while it was shown stays, also when the same input hides it.
#guard after [.write (at_ "h") (str "X"), .write .root (.obj [("on", bool false), ("h", str "Y")]), open_] "/h" == some (t "Y")
#guard after [.write (at_ "h") (str "X"), .write .root (.obj [("on", bool false)]), open_] "/h" == none
#guard after [.write (at_ "price") (num 9), .write .root (.obj [("on", bool false), ("q", num 1)]), open_] "/price" == some (n 2)
#guard after [.write .root (.obj [("on", bool false), ("zip", num 7), ("city", str "Busan")]), open_] "/city" == some (t "Busan")
#guard after [.write (at_ "zip") (num 7), close_, open_] "/city" == some (t "seven")
-- A whole write that opens says nothing to the places it could not see.
#guard after [.write (at_ "price") (num 9), .write (at_ "h") (str "X"), close_, .write .root (.obj [("on", bool true), ("q", num 1)])] "/price" == some (n 9)
#guard after [.write (at_ "h") (str "X"), close_, .write .root (.obj [("on", bool true), ("q", num 1)])] "/h" == some (t "X")
/-- One operation hides `p`, writes 99 to it and shows it, and hides it again: it hid last while it held 99. -/
def twiceHidden : Form :=
  let at_k (k : Int) (target : String) (answer : Data) : Rule :=
    ⟨.inject (by_ target), ⟨[], fun r => if r.headD none == some (n k) then .set (some answer) else .keep⟩⟩
  form [field "on" .boolean, field "p" .number [] whenOn,
    field "k" .number [at_k 1 "on" (.bool false), at_k 1 "k" (n 2), at_k 2 "p" (n 99), at_k 2 "on" (.bool true),
      at_k 2 "k" (n 3), at_k 3 "on" (.bool false), at_k 3 "k" (n 4)]]
#guard (seen twiceHidden [.load (.obj [("on", bool true), ("p", num 1)]), .write (at_ "k") (num 1), open_]).bind (·.lookup "/p") == some (n 99)
/-- The list hides when it is empty, however it was emptied. -/
def coupons : Form := form [field "on" .boolean,
  field "count" .number [derived [.count 1 ["list"]] (fun r => int (r.headD none)),
    ⟨.inject (by_ "on"), ⟨[], fun r => if r.headD none == some (n 0) then .set (some (.bool false)) else .keep⟩⟩],
  field "list" .array [] whenOn, { pattern := [.name "list", .item], kind := .string }]
def emptied (last : Input) : Option (List (String × Data)) :=
  seen coupons [.load (.obj [("on", bool true), ("list", .arr [str "A"])]), last, open_]
#guard [Input.remove (at_ "list") 0, .write (at_ "list") (.arr [])].all fun last =>
  emptied last == some [("/on", .bool true), ("/count", n 0)]
-- A whole write that leaves a hidden place out says nothing to it.
#guard after [.write (at_ "h") (str "X"), close_, .write .root (.obj [("a", num 2)]), open_] "/h" == some (t "X")
-- Loaded data waits for a place that was never there.
#guard (seen pausing [.load (.obj [("on", bool false), ("h", str "L"), ("city", str "Seoul")]), open_]).bind (·.lookup "/h") == some (t "L")
#guard (seen pausing [.load (.obj [("on", bool false)]), open_]).bind (·.lookup "/h") == some (t "D")
#guard (seen pausing [.load (.obj [("on", bool false), ("q", num 1)]), open_]).bind (·.lookup "/price") == some (n 2)

/-! ### Another node type at a place ends the place, and the calculation never reads what ended

The answers below are those of the present engine. -/

def reshaped (rules : List Rule) : Form := form [
  field "x" .object [] (some ([.context "open"], fun r => isOn (r.headD none))), field "x" .string,
  { pattern := [.name "x", .name "q"], kind := .number, rules },
  field "total" .number [derived [.value 1 ["x", "q"]] fun r => int (r.headD none) * 2]]
def asObject : Input := .context "open" (.bool true)
def asText : Input := .context "open" (.bool false)
def writesNine : Rule := derived [] fun _ => 9
def givesSeven : Rule := ⟨.default, ⟨[], give fun _ => 7⟩⟩
def texts : List Input := [.load (.obj [("x", str "hi")]), .load (.obj [("x", .obj [("q", num 5)])])]
-- Nothing of the old place is read, whatever it held.
#guard texts.map (fun l => seen (reshaped []) [l, asObject]) == [some [("/total", n 0)], some [("/total", n 0)]]
-- What a rule writes into the new place stays.
#guard texts.all fun l => seen (reshaped [givesSeven]) [l, asObject] == some [("/x/q", n 7), ("/total", n 14)]
#guard texts.all fun l => seen (reshaped [writesNine]) [l, asObject] == some [("/x/q", n 9), ("/total", n 18)]
-- Back again is another new place.
#guard texts.all fun l => seen (reshaped [writesNine]) [l, asObject, asText] == some [("/total", n 0)]

/-- A settled form is settled: calculating it again without an input writes nothing, asks nothing and moves nothing. -/
example (F : Form) (inputs : List Input) (wf : F.WellFormed) (opened : (play F inputs).isOpen = true) :
    ∃ w, settle F ((play F inputs).startWork false) = .ok w ∧ w.log = [] ∧ w.asked = [] ∧
      F.project w.state = (play F inputs).live ∧ w.state.cells = (play F inputs).cells :=
  settled_is_fixed F inputs wf opened


/-! ### A value that only passes by is no change -/

def passing (xFirst : Bool) : Form :=
  let x := field "x" .number [] (some ([by_ "go", by_ "d"], fun r =>
    decide (int (r.headD none) > 0) && decide (int (r[1]?.join) ≤ 10)))
  let d := field "d" .number [⟨.derived, ⟨[by_ "x"], fun r => .set (some (n (match r.headD none with
    | some (.num v) => 2 * v
    | _ => 1)))⟩⟩]
  form (field "go" .number :: if xFirst then [x, d] else [d, x])
def typedThenGo : List Input := [.load (.obj [("go", num 1), ("x", num 1), ("d", num 2)]),
  .write (at_ "d") (num 5), .write (at_ "go") (num 2)]
#guard [true, false].all fun first => (seen (passing first) typedThenGo).bind (·.lookup "/d") == some (n 5)
-- The change that stays is a change: `x` is gone at the end, so the formula answers.
#guard [true, false].all fun first =>
  (seen (passing first) (typedThenGo.take 2 ++ [.write (at_ "go") (num 0)])).bind (·.lookup "/d") == some (n 1)
/-- The default is there only while the formula has answered, and the formula stands back for it: no answer. -/
def undecided : Form := form [field "v" .number [derived [] fun _ => 4],
  field "v" .number [⟨.default, ⟨[], give fun _ => 2⟩⟩] (some ([by_ "v"], fun r => r == [some (n 4)]))]
#guard outcomes undecided [.load (.obj [])] == [.failed]

/-! ### Loaded data, then default, then formula: if the one ahead gives nothing, the next takes its turn -/

def turns (onDefault onFirst : Bool) : Form :=
  let on := field "on" .boolean (if onDefault then [⟨.default, ⟨[], fun _ => .set (some (.bool true))⟩⟩] else [])
  let v := [field "q" .number, field "v" .number [derived [by_ "q"] fun r => int (r.headD none) * 2],
    field "v" .number [⟨.default, ⟨[], give fun _ => 2⟩⟩] (some ([by_ "on"], fun r => !isOn (r.headD none)))]
  form (if onFirst then on :: v else v ++ [on])
def two : Input := .load (.obj [("q", num 2)])
#guard [true, false].all fun first => (seen (turns true first) [two]).bind (·.lookup "/v") == some (n 4)
#guard (seen (turns false true) [two]).bind (·.lookup "/v") == some (n 2)
#guard (seen (turns false true) [two, .write (at_ "on") (bool true)]).bind (·.lookup "/v") == some (n 2)
#guard (seen (turns false true) [two, .write (at_ "on") (bool true), .write (at_ "q") (num 5)]).bind (·.lookup "/v") == some (n 10)
#guard (seen (turns true true) [.load (.obj [("q", num 2), ("v", num 7)])]).bind (·.lookup "/v") == some (n 7)

/-! ### A limit counts one rule that goes round, not the size of the form -/

def wide (count : Nat) : Form := form ((List.range count).map fun i => field s!"f{i}" .number [⟨.default, ⟨[], give fun _ => 1⟩⟩])
#guard outcomes (wide 100) [.load (.obj [])] == [.finished]
def onward (count : Nat) : Form := form ((List.range count).map fun i => field s!"f{i}" .number [⟨.inject (by_ s!"f{i + 1}"),
  ⟨[], fun r => match r.headD none with | some (.num v) => if i + 1 < count then .set (some (n (v + 1))) else .keep | _ => .keep⟩⟩])
#guard (seen (onward 100) [.load (.obj []), .write (at_ "f0") (num 0)]).bind (·.lookup "/f99") == some (n 99)
/-- One rule that answers itself until `stop`. -/
def counting (stop : Int) : Form := form [field "x" .number [⟨.inject (.value 0 []), ⟨[], fun r =>
  let v := int (r.headD none)
  if 0 < v && v < stop then .set (some (n (v + 1))) else .keep⟩⟩]]
#guard outcomes (counting 60) [.load (.obj []), .write (at_ "x") (num 1)] == [.finished, .finished]
#guard outcomes (counting 70) [.load (.obj []), .write (at_ "x") (num 1)] == [.finished, .failed]

/-! ### Conditions that hold each other up fall when the reason outside them is gone

The answers are those of the present engine. The field names that show, in declaration order. -/

def shownAfter (ds : List Declaration) (inputs : List Input) : List (Option (List String)) :=
  [ds, ds.reverse].map fun d => (seen (form d) inputs).map fun entries =>
    ["/a", "/b", "/p", "/box/c"].filter fun key => (entries.lookup key).isSome
def present : List Reading → GateAnswer := fun r => r != [none]
/-- `a` shows while `on`, or while `b` is there; `b` shows while `a` is there. -/
def mutually : List Declaration := [field "on" .boolean, field "a" .number [] whenOn,
  field "a" .number [] (some ([by_ "b"], present)), field "b" .number [] (some ([by_ "a"], present))]
def ownChild : List Declaration := [field "on" .boolean, field "box" .object [] whenOn,
  field "box" .object [] (some ([.value 1 ["box", "c"]], present)), { pattern := [.name "box", .name "c"], kind := .number }]
def ownNarrowing : List Declaration := [field "on" .boolean,
  { field "p" .union [] whenOn with types := [.string, .number] },
  { field "p" .union [] (some ([.stored 0 []], fun r => r == [some (t "2")])) with types := [.number] }]
def held (isOn : Bool) : Input := .load (.obj [("on", bool isOn), ("a", num 1), ("b", num 1), ("p", str "2"), ("box", .obj [("c", num 1)])])
#guard shownAfter mutually [held true] == [some ["/a", "/b"], some ["/a", "/b"]]
#guard shownAfter mutually [held false] == [some [], some []]
#guard shownAfter mutually [held true, close_] == [some [], some []]
#guard shownAfter ownChild [held true, close_] == [some [], some []]
#guard shownAfter ownNarrowing [held true, close_] == [some [], some []]
#guard shownAfter ownNarrowing [held true, close_, open_] == [some ["/p"], some ["/p"]]


end AutomatonModel.Contract
