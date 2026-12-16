import AutomatonModel.Hard
import AutomatonModel.Schema.InitializationAnswer

namespace AutomatonModel.Schema.InitializationExhaust
open Engine Hard
open Shape (Slot)
open InitializationAnswer (RowInput Initial Sheet Action Restore)

private def schema : Authored :=
  let numType := fun more : List Keyword => Authored.schema (.type [.number] :: more)
  let row := Authored.schema [.type [.object], .properties [
    ("qty", numType [.default (some (num 5))]),
    ("price", numType [.default (some (num 10))]),
    ("total", numType [.controls {
      derived := some (some ⟨[by_ "qty"], give (fun reads => 2 * int (reads.headD none))⟩) }]),
    ("memo", .schema [.type [.string], .controls { active := some (some
      ([.value 3 ["on"]], fun reads => .selected (isOn (reads.headD none)))) }])]]
  .schema [.type [.object], .properties [
    ("on", .schema [.type [.boolean]]),
    ("rows", .schema [.type [.array], .items row,
      .default (some (.arr [.obj [("qty", num 1)]]))])]]

private def rowTree (row : RowInput) : Tree :=
  .obj (row.qty.toList.map (fun q => ("qty", num q)) ++
    row.hidden.toList.map (fun h => ("memo", str h)) ++
    row.total.toList.map (fun t => ("total", num t)))

private def initialTree (value : Initial) : Tree :=
  .obj (("on", bool value.showHidden) :: value.rows.toList.map
    (fun rows => ("rows", .arr (rows.map rowTree))))

private def rowSlot (s : State) : Slot :=
  ((s.members (at_ "rows")).head?.map (.item (at_ "rows"))).getD (.item (at_ "rows") s.nextItem)

private def command (s : State) : Action → Input
  | .show value => .write (at_ "on") (bool value)
  | .qty => .write (.prop (rowSlot s) "qty") (num 7)
  | .memo => .write (.prop (rowSlot s) "memo") (str "written")
  | .push => .push (at_ "rows") (rowTree ⟨none, some "pushed", none⟩)
  | .remove => .remove (at_ "rows") 0

private def restore (s : State) : Restore → Input
  | .original => .reset none
  | .value => .reset (some (initialTree InitializationAnswer.replacement))
  | .root => .resetPart .root
  | .rows => .resetPart (at_ "rows")
  | .item => .resetPart (rowSlot s)

private def rowRead (showHidden : Bool) (row : InitializationAnswer.Row) : Data :=
  Data.obj ([("qty", n row.qty), ("price", n 10), ("total", n row.total)] ++
    (if showHidden then row.hidden.toList.map (fun h => ("memo", t h)) else []))

private def agrees (s : State) (sheet : Sheet) : Bool :=
  s.out.at [.property "on"] == some (.bool sheet.showHidden) &&
    s.out.at [.property "rows"] == (if sheet.rows.isEmpty then none
      else some (Data.arr (sheet.rows.map (rowRead sheet.showHidden))))

private def history (F : Form) (start : State) (sheet : Sheet) (a b : Action) : Bool :=
  let first := step F start (command start a)
  let firstSheet := InitializationAnswer.say sheet a
  let second := step F first.state (command first.state b)
  let secondSheet := InitializationAnswer.say firstSheet b
  agrees first.state firstSheet && agrees second.state secondSheet &&
    InitializationAnswer.resets.all fun r =>
      let result := step F second.state (restore second.state r)
      result.isFinished == (r != .item || !secondSheet.rows.isEmpty) &&
        agrees result.state (InitializationAnswer.restore secondSheet r)

def cases : Nat :=
  InitializationAnswer.inputs.length * InitializationAnswer.actions.length ^ 2 *
    InitializationAnswer.resets.length

def comparison : Bool :=
  (Schema.compile schema).toOption.any fun compiled =>
    InitializationAnswer.inputs.all fun value =>
      let sheet := InitializationAnswer.start value
      let base := step compiled.form {} (.load (initialTree value))
      base.isFinished && agrees base.state sheet &&
        InitializationAnswer.actions.all fun a =>
          InitializationAnswer.actions.all fun b => history compiled.form base.state sheet a b

end AutomatonModel.Schema.InitializationExhaust
