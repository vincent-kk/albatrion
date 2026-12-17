import AutomatonModel.Types
import AutomatonModel.PassingSheet

/-!
Every history of a few inputs, judged by answer sheets written from the specification. The sheets
share no code with the engine, and engines broken on purpose must disagree with them.
-/

namespace AutomatonModel.Exhaust
open Shape (Slot)
open Engine Hard

abbrev Run := Form → State → Input → Result

/-! ### Engines that must be refused -/

/-- Tries every input and always reports an error. -/
def alwaysFails : Run := fun _ s _ => { state := s, outcome := .failed }

/-- Commits every placed input without allowing any declaration to answer. -/
def neverAnswers : Run := fun F s i =>
  if s.refuses i then { state := s, outcome := .refused }
  else
    let placed := s.place F i
    { state := placed.commit (F.project placed), outcome := .finished }

/-- Loses consumed subscriptions even for operations that finish. -/
def forgets : Run := fun F s i =>
  let r := step F s i
  { r with state := { r.state with memos := [] } }

/-- Lets formulas override supplied initialization values after a load settles. -/
def answersLate : Run := fun F s i =>
  let r := step F s i
  if i.isLoad && r.isFinished then
    let overwritten := (F.attachedRules r.state.live).foldl (init := r.state) fun current member =>
      match member.rule.kind with
      | .derived =>
        let slot := member.place.slot
        let reads := member.rule.formula.reads.map (r.state.read r.state.live slot)
        match member.rule.formula.run reads with
        | .set (some value) => current.claim slot (.scalar (some value)) current.clock (r.log.length + 1)
        | _ => current
      | _ => current
    { r with state := overwritten }
  else r

/-- Returns the placed input even when the calculation provides no answer. -/
def keepsRejectedInput : Run := fun F s i =>
  let r := step F s i
  if r.outcome == .failed then { r with state := s.place F i } else r

/-! ### Sheet 1: a formula, a user and an input without an answer -/

structure PriceSheet where
  isOpen : Bool := false
  bad : Option Bool := none
  q : Int := 0
  price : Int := 0

inductive Act
  | load (q : Int) (price : Option Int) (bad : Bool)
  | bad (b : Bool)
  | q (v : Int)
  | price (v : Int)

def acts : List Act :=
  [.load 1 (some 99) false, .load 5 none true, .bad true, .bad false, .q 1, .q 5, .price 7]

def Act.input : Act → Input
  | .load quantity supplied runaway =>
    .load (.obj ([("bad", bool runaway), ("q", num quantity)] ++ supplied.toList.map ("price", num ·)))
  | .bad b => .write (at_ "bad") (bool b)
  | .q v => .write (at_ "q") (num v)
  | .price v => .write (at_ "price") (num v)

/-- An open price sheet has a settled quantity, so only a different quantity recalculates the price. -/
def PriceSheet.next (s : PriceSheet) : Act → Outcome × PriceSheet
  | .load quantity supplied runaway => if runaway then (.failed, s) else
      (.finished, ⟨true, some false, quantity, supplied.getD (2 * quantity)⟩)
  | a => if s.isOpen then
      match a with
        | .bad true => (.failed, s)
        | .bad false => (.finished, { s with bad := some false })
        | .q v => (.finished, { s with q := v, price := if v == s.q then s.price else 2 * v })
        | .price v => (.finished, { s with price := v })
        | .load .. => (.refused, s)
    else (.refused, s)

def PriceSheet.readings (sheet : PriceSheet) : List (String × Data) :=
  if sheet.isOpen then
    (sheet.bad.toList.map ("/bad", Data.bool ·)) ++
      [("/q", n sheet.q), ("/price", n sheet.price), ("/loop", n 0)]
  else []

def agreesOnPrice (run : Run) (depth : Nat) : Bool := Id.run do
  let mut runs : List (State × PriceSheet) := [({}, {})]
  let mut agrees := true
  for _ in [0:depth] do
    let mut next := []
    for (s, before) in runs do
      for a in acts do
        let r := run besideLoop s a.input
        let (outcome, sheet) := before.next a
        agrees := agrees && r.outcome == outcome && r.state.isOpen == sheet.isOpen &&
          show_ besideLoop r.state == some sheet.readings &&
          (outcome == .finished || (r.state == s && r.log.isEmpty && r.asked.isEmpty))
        next := (r.state, sheet) :: next
    runs := next
  return agrees

/-! ### Sheet 2: rows that arrive, leave and are edited -/

inductive RowAct | front (q : Int) | back (q : Int) | remove (i : Nat) | qty (i : Nat) (q : Int) | total (i : Nat) (v : Int)

def rowActs : List RowAct := [.front 5, .back 6, .remove 0, .remove 1, .qty 0 8, .total 0 77, .total 1 66]

/-- A plain list of quantity and total. A row's total follows its own quantity only. -/
def nextRows (rows : List (Int × Int)) : RowAct → List (Int × Int)
  | .front q => (q, q * 10) :: rows
  | .back q => rows ++ [(q, q * 10)]
  | .remove i => rows.eraseIdx i
  | .qty i q => rows.modify i fun (old, total) => (q, if old == q then total else q * 10)
  | .total i v => rows.modify i fun (q, _) => (q, v)

def rowInput (s : State) : RowAct → Option Input
  | .front q => some (.insert (at_ "rows") 0 (.obj [("qty", num q)]))
  | .back q => some (.insert (at_ "rows") (s.members (at_ "rows")).length (.obj [("qty", num q)]))
  | .remove i => some (.remove (at_ "rows") i)
  | .qty i q => (s.members (at_ "rows"))[i]?.map fun k => .write (inRow k "qty") (num q)
  | .total i v => (s.members (at_ "rows"))[i]?.map fun k => .write (inRow k "total") (num v)

def showRows (rows : List (Int × Int)) : List (String × Data) :=
  rows.zipIdx.flatMap fun ((q, total), i) => [(s!"/rows/{i}/qty", n q), (s!"/rows/{i}/total", n total)]

def agreesOnRows (run : Run) (depth : Nat) : Bool := Id.run do
  let mut runs : List (State × List (Int × Int)) := [((run rows {} two).state, [(1, 10), (2, 20)])]
  let mut agrees := true
  for _ in [0:depth] do
    let mut next := []
    for (s, sheet) in runs do
      for a in rowActs do
        if let some i := rowInput s a then
          let r := run rows s i
          let sheetBefore := sheet
          let sheet := nextRows sheet a
          let refused : Bool := match a with
            | .remove index => decide (index ≥ sheetBefore.length)
            | _ => false
          let outcome := if refused then r.outcome == .refused && r.state == s else r.isFinished
          agrees := agrees && outcome && show_ rows r.state == some (showRows sheet)
          next := (r.state, sheet) :: next
    runs := next
  return agrees

/-! ### Sheet 3: values that move through a tuple and are read by each position's own type -/

inductive Raw | one | textTwo | yes | word deriving DecidableEq
def raws : List Raw := [.one, .textTwo, .yes, .word]
def Raw.data : Raw → Data | .one => n 1 | .textTwo => t "2" | .yes => .bool true | .word => t "x"

/-- The reading of each value at `[number, string, ...boolean]`, written out by hand. -/
def reads : Nat → Raw → Reading
  | 0, .one | 0, .yes => some (n 1)
  | 0, .textTwo => some (n 2)
  | 0, .word => none
  | 1, .one => some (t "1")
  | 1, .textTwo => some (t "2")
  | 1, .yes => some (t "true")
  | 1, .word => some (t "x")
  | _, .one | _, .yes => some (.bool true)
  | _, .textTwo | _, .word => none

inductive TupleAct | insert (i : Nat) (v : Raw) | remove (i : Nat) | write (i : Nat) (v : Raw)
def tupleActs : List TupleAct :=
  (raws.flatMap fun v => [.insert 0 v, .insert 1 v, .insert 2 v, .write 0 v, .write 1 v]) ++ [.remove 0, .remove 1]

/-- A plain list. Writing past its end lengthens it with positions that hold nothing. -/
def nextTuple (items : List (Option Raw)) : TupleAct → List (Option Raw)
  | .insert i v => items.insertIdx (min i items.length) (some v)
  | .remove i => items.eraseIdx i
  | .write i v => (items ++ List.replicate (i + 1 - items.length) none).set i (some v)

def tupleInput (s : State) : TupleAct → Input
  | .insert i v => .insert (at_ "t") (min i (s.members (at_ "t")).length) (.leaf (some v.data))
  | .remove i => .remove (at_ "t") i
  | .write i v =>
    let slot := match (s.members (at_ "t"))[i]? with
      | some k => .item (at_ "t") k
      | none => .vacant (at_ "t") i
    .write slot (.leaf (some v.data))

def agreesOnTuple (run : Run) (depth : Nat) : Bool := Id.run do
  let mut runs : List (State × List (Option Raw)) := [((run Types.tuple {} (Types.tupled [])).state, [])]
  let mut agrees := true
  for _ in [0:depth] do
    let mut next := []
    for (s, sheet) in runs do
      for a in tupleActs do
        let r := run Types.tuple s (tupleInput s a)
        let refused : Bool := match a with
          | .remove index => decide (index ≥ sheet.length)
          | _ => false
        let outcome := if refused then r.outcome == .refused && r.state == s else r.isFinished
        let sheet := nextTuple sheet a
        let expected := sheet.zipIdx.filterMap fun (raw, i) => (raw.bind (reads i)).map (s!"/t/{i}", ·)
        agrees := agrees && outcome && show_ Types.tuple r.state == some expected
        next := (r.state, sheet) :: next
    runs := next
  return agrees

def engines : List (String × Run) := [("intended", step), ("always fails", alwaysFails),
  ("never answers", neverAnswers), ("forgets subscriptions", forgets), ("answers late", answersLate),
  ("keeps a rejected input", keepsRejectedInput), ("stores passing answers", PassingSheet.storesPassing)]

end AutomatonModel.Exhaust
