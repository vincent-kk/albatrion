import AutomatonModel.Schema.OutputAnswer
import AutomatonModel.Schema.OutputScenes

namespace AutomatonModel.Schema.OutputExhaust
open Engine Hard OutputAnswer Scenes

private def authored (settings : Choices) : Authored :=
  let leaf := scalar .string [.options { omitEmpty := some (some !settings.keepField) }]
  let obj := { omitEmpty := some (some !settings.keepField) : Options }
  root [.properties [
    ("box", scalar .object [.options obj, .properties [("x", leaf)]]),
    ("rows", scalar .array [.options {
      omitEmpty := some (some !settings.keepArray)
      omitTrailingEmpty := some (some settings.trimArray) }, .items leaf]),
    ("poly", .schema [.type [.string, .object], .options obj, .properties [("x", leaf)]])]]

private def fromLeaf : Leaf → Tree
  | .missing => .leaf none
  | .null => .leaf (some .null)
  | .text text => str text
  | .integer value => num value

private def fromUnion : UnionInput → Tree
  | .leaf value => fromLeaf value
  | .object leaf => .obj [("x", fromLeaf leaf)]

private def expected (answer : Output) : Data :=
  let object := fun (values : List (String × String)) =>
    Data.obj (values.map fun (key, value) => (key, .str value))
  let box := answer.box.toList.map fun fields => ("box", object fields)
  let rows := answer.rows.toList.map fun entries =>
    ("rows", Data.arr (entries.map (fun entry => match entry with
      | .null => .null | .text value => .str value | _ => .absent)))
  let union := answer.union.toList.map fun value => ("poly", match value with
    | .text text => .str text | .object fields => object fields)
  Data.obj (box ++ rows ++ union)

def cases : Nat := choices.length * atoms.length * arrays.length * unions.length

def agrees : Bool :=
  choices.all fun settings =>
    (compile (authored settings)).toOption.any fun c =>
      atoms.all fun box => arrays.all fun items => unions.all fun variant =>
        let input := load [("box", .obj [("x", fromLeaf box)]),
          ("rows", .arr (items.map fromLeaf)), ("poly", fromUnion variant)]
        let r := step c.form {} input
        r.isFinished && r.state.out == expected (answer settings box items variant)

end AutomatonModel.Schema.OutputExhaust
