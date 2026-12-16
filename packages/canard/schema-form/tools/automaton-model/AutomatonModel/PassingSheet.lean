import AutomatonModel.Hard

namespace AutomatonModel.PassingSheet
open Engine Hard

private def coupled (gateFirst : Bool) : Form :=
  let gate := field "x" .number []
    (some ([by_ "go", by_ "d"], fun r => 0 < int (r.headD none) && int (r[1]?.join) ≤ 10))
  let formula := field "d" .number [⟨.derived, ⟨[by_ "x"], fun r =>
    .set (some (n (match r.headD none with | some (.num x) => 2 * x | _ => 1)))⟩⟩]
  form (field "go" .number :: if gateFirst then [gate, formula] else [formula, gate])

inductive Edit where
  | go (value : Int)
  | x (value : Int)
  | d (value : Int)

def edits : List Edit := [.go 0, .go 1, .go 2, .x 2, .x 6, .d 5, .d 12]

private def Edit.input : Edit → Input
  | .go v => .write (at_ "go") (num v)
  | .x v => .write (at_ "x") (num v)
  | .d v => .write (at_ "d") (num v)

private structure Sheet where
  go : Int := 1
  x : Int := 1
  d : Int := 2
  seen : Option Int := some 1

private def Sheet.place (old : Sheet) : Edit → Sheet
  | .go value => { old with go := value }
  | .x value => { old with x := value }
  | .d value => { old with d := value }

private def Sheet.next (old : Sheet) (edit : Edit) : Option Sheet :=
  let held := old.place edit
  let absentAnswer := if old.seen.isNone then held.d else 1
  if held.go ≤ 0 || absentAnswer > 10 then
    some { held with x := old.x, d := absentAnswer, seen := none }
  else
    let visibleAnswer := if old.seen == some held.x then held.d else 2 * held.x
    if visibleAnswer ≤ 10 then some { held with d := visibleAnswer, seen := some held.x } else none

private def matchesSheet (F : Form) (s : State) (sheet : Sheet) : Bool :=
  let readings := (show_ F s).getD []
  readings.lookup "/go" == some (n sheet.go) &&
    readings.lookup "/x" == sheet.seen.map n &&
    readings.lookup "/d" == some (n sheet.d)

private def compareOrder (run : Form → State → Input → Result) (depth : Nat) (gateFirst : Bool) : Bool := Id.run do
  let F := coupled gateFirst
  let opened := run F {} (.load (.obj [("go", num 1), ("x", num 1), ("d", num 2)]))
  let mut paths : List (State × Sheet) := [(opened.state, {})]
  let mut agrees := opened.isFinished && matchesSheet F opened.state {}
  for _ in [0:depth] do
    let mut next := []
    for (s, before) in paths do
      for edit in edits do
        let result := run F s edit.input
        let expected := before.next edit
        let after := expected.getD before
        let spent := if before.seen == after.seen then [] else [[after.seen.map n]]
        agrees := agrees && matchesSheet F result.state after &&
          result.formulaQuestions.map (·.val.seen) == spent &&
          (if expected.isSome then result.isFinished else result.outcome == .failed && result.state == s)
        next := (result.state, after) :: next
    paths := next
  return agrees

def agreesOnPassing (run : Form → State → Input → Result) (depth : Nat) : Bool :=
  [true, false].all (compareOrder run depth)

/-- The mutant installs answers seen with gates suppressed, even if the settled tuple did not change. -/
def storesPassing (F : Form) (before : State) (input : Input) : Result :=
  let r := step F before input
  if !r.isFinished || input.isLoad then r else
    let shadow := { before.place F input with gates := [] }
    let absent := F.project shadow
    let final := r.state.live
    let stored := (F.attachedRules final).foldl (fun working member =>
      match member.rule.kind with
      | .derived =>
        let p := member.place
        let read := fun state places => member.rule.formula.reads.map (state.read places p.slot)
        let passing := read shadow absent
        let settled := read r.state final
        let old := before.priorFormulaSubscription p member.id
        if old.any (fun memo => memo.seen == settled && memo.seen != passing) then
          match member.rule.formula.run passing with
          | .set (some value) => working.claim p.slot (.scalar (some value)) working.clock (r.log.length + 1)
          | _ => working
        else working
      | _ => working) r.state
    { r with state := stored }

#guard agreesOnPassing step 3
#guard !agreesOnPassing storesPassing 3

end AutomatonModel.PassingSheet
