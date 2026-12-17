import AutomatonModel.Hard
import AutomatonModel.Engine.BudgetProofs

namespace AutomatonModel.BudgetScenes
open Engine Hard Shape

private def countTo (stop : Int) : Form := form [
  field "x" .number [⟨.inject (.value 0 []), ⟨[], fun r =>
    let x := int (r.headD none)
    if 0 < x && x < stop then .set (some (n (x + 1))) else .keep⟩⟩]]

private def startCount (stop : Int) : Result :=
  let F := countTo stop
  step F (play F [.load (.obj [])]) (.write (at_ "x") (num 1))

#guard (startCount 64).isFinished
#guard match (startCount 65).failure with
  | some (.reactionLimit [report]) => report.rule == (at_ "x", 1, 0) && report.chain && !report.spread
  | _ => false

private def waves (endAt : Nat) : Form := form [
  field "on" .boolean, field "rows" .array,
  { pattern := [.name "rows", .item], kind := .number,
    rules := [⟨.inject (.value 2 ["on"]), ⟨[], fun r =>
      if r.headD none == some (n 1) then .set (some (.bool true)) else .keep⟩⟩] },
  { pattern := [.name "rows", .position endAt], kind := .number,
    active := some ([.value 2 ["on"]], fun r => isOn (r.headD none)),
    rules := [derived [] (fun _ => 2)] }]

private def spread (last : Nat) : Result :=
  let F := waves last
  let initial := play F [.load (.obj [("on", bool false), ("rows", .arr [num 0])])]
  step F initial (.write (.item (at_ "rows") 0) (num 1))

#guard (spread 4).isFinished
#guard (spread 512).isFinished
#guard match (spread 513).failure with
  | some (.reactionLimit reports) => reports.length == 512 && reports.all fun report =>
      report.rule.2 == (3, 0) && !report.chain && report.spread &&
        report.origin.address == [.property "rows", .position 0]
  | _ => false

end AutomatonModel.BudgetScenes
