namespace AutomatonModel.Schema.OutputAnswer

inductive Leaf where
  | missing | null | text (value : String) | integer (value : Int)
  deriving DecidableEq

inductive UnionInput where
  | leaf (value : Leaf) | object (value : Leaf)

structure Choices where
  keepField : Bool
  keepArray : Bool
  trimArray : Bool

inductive UnionOutput where
  | text (value : String)
  | object (fields : List (String × String))

structure Output where
  box : Option (List (String × String))
  rows : Option (List Leaf)
  union : Option UnionOutput

private def readText (keep : Bool) : Leaf → Option String
  | .missing | .null => none
  | .text text => if text.isEmpty && !keep then none else some text
  | .integer value => some (toString value)

private def keepObject (keep : Bool) (value : Leaf) : Option (List (String × String)) :=
  match readText keep value with
  | none => if keep then some [] else none
  | some text => some [("x", text)]

/-- The chart for the three independent switches uses local strings and explicit null positions. -/
def answer (choices : Choices) (box : Leaf) (items : List Leaf) (variant : UnionInput) : Output :=
  let rendered := items.map fun item => match readText choices.keepField item with
    | none => Leaf.null
    | some value => .text value
  let kept := if choices.trimArray then (rendered.reverse.dropWhile (fun leaf =>
    match leaf with | .null | .text "" => true | _ => false)).reverse else rendered
  let rows := if kept.isEmpty && !choices.keepArray then none else some kept
  let union := match variant with
    | .leaf .missing | .leaf .null => if choices.keepField then some (.object []) else none
    | .leaf value => (readText choices.keepField value).map UnionOutput.text
    | .object value => (keepObject choices.keepField value).map UnionOutput.object
  ⟨keepObject choices.keepField box, rows, union⟩

def atoms : List Leaf := [.missing, .null, .text "", .text "A", .integer 7]

def arrays : List (List Leaf) :=
  [[]] ++ atoms.map (fun a => [a]) ++ atoms.flatMap (fun a => atoms.map (fun b => [a, b]))

def unions : List UnionInput :=
  atoms.map .leaf ++ atoms.map .object

def choices : List Choices :=
  [false, true].flatMap fun keepField => [false, true].flatMap fun keepArray =>
    [false, true].map fun trim => ⟨keepField, keepArray, trim⟩

end AutomatonModel.Schema.OutputAnswer
