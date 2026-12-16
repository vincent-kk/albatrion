import AutomatonModel.Schema.Scenes
import AutomatonModel.Schema.WriteAnswer

namespace AutomatonModel.Schema.WriteExhaust
open Engine Hard Scenes
open Shape (Slot)

private def authored (reverseOrder : Bool) : Authored :=
  let arrange := fun (fields : List (String × Authored)) => if reverseOrder then fields.reverse else fields
  root [.properties (arrange [
    ("box", root [.properties (arrange [("x", scalar .number []), ("y", scalar .number [])])]),
    ("rows", scalar .array [.options { omitEmpty := some (some false) }, .items (root [.properties [
      ("n", scalar .number [])]])])])]

private def box := at_ "box"
private def rows := at_ "rows"
private def row (n : Int) : Tree := .obj [("n", num n)]
private def loaded : Input := load [("box", .obj [("x", num 1), ("y", num 2)]), ("rows", .arr [row 1, row 2])]

private def input : WriteAnswer.Edit → Input
  | .replaceBox => .write box (.obj [("x", num 3)])
  | .patchBox => .merge box (.obj [("x", .leaf none)])
  | .wholeRows => .write rows (.arr [row 2, row 3])
  | .push => .push rows (row 4)
  | .pop => .pop rows
  | .clear => .clear rows
  | .insert => .insert rows 1 (row 5)
  | .remove => .remove rows 0

private def expected (s : WriteAnswer.Sample) : Data :=
  let box := s.x.toList.map (fun x => ("x", Data.num x)) ++ s.y.toList.map (fun y => ("y", Data.num y))
  let rows := s.ids.map fun (_, n) => Data.obj [("n", .num n)]
  Data.obj ((if box.isEmpty then [] else [("box", Data.obj box)]) ++ [("rows", Data.arr rows)])

private def matchState (s : State) (answer : WriteAnswer.Sample) : Bool :=
  s.out.forExpression == (expected answer).forExpression &&
    s.members rows == answer.ids.map Prod.fst && s.nextItem == answer.nextId

private def histories (F : Form) (state : State) (answer : WriteAnswer.Sample) : Nat → Bool
  | 0 => true
  | depth + 1 =>
    WriteAnswer.edits.all fun edit =>
      let result := step F state (input edit)
      let (next, accepted) := WriteAnswer.reply answer edit
      result.outcome == (if accepted then .finished else .refused) &&
        matchState result.state next &&
        histories F result.state next depth

def cases : Nat := 2 * WriteAnswer.edits.length ^ 3

def agrees : Bool :=
  [false, true].all fun reverseOrder =>
    (compile (authored reverseOrder)).toOption.any fun compiled =>
      let result := step compiled.form {} loaded
      result.isFinished && matchState result.state {} &&
        histories compiled.form result.state {} 3

end AutomatonModel.Schema.WriteExhaust
