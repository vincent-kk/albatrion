namespace AutomatonModel.Engine

inductive OpaqueKind where
  | date | object | function | symbol | bigint
  deriving DecidableEq, Repr

mutual
inductive Data where
  | absent | null | num (n : Int) | str (s : String) | bool (b : Bool)
  | object (entries : ObjectData)
  | array (entries : ArrayData)
  | opaque (kind : OpaqueKind) (identity : Nat)
  deriving DecidableEq, Repr

inductive ObjectData where
  | nil
  | cons (key : String) (value : Data) (rest : ObjectData)
  deriving DecidableEq, Repr

inductive ArrayData where
  | nil
  | cons (value : Data) (rest : ArrayData)
  deriving DecidableEq, Repr
end

abbrev Reading := Option Data

def ObjectData.toList : ObjectData → List (String × Data)
  | .nil => []
  | .cons key value rest => (key, value) :: rest.toList

def ArrayData.toList : ArrayData → List Data
  | .nil => []
  | .cons value rest => value :: rest.toList

def Data.obj (fields : List (String × Data)) : Data :=
  .object (fields.foldr (fun (key, value) rest => .cons key value rest) .nil)

def Data.arr (items : List Data) : Data :=
  .array (items.foldr ArrayData.cons .nil)

mutual
/-- Expressions observe objects by their mappings; publication preserves a separate key order. -/
def Data.forExpression : Data → Data
  | .object entries => Data.obj ((ObjectData.expressionEntries entries).mergeSort (fun a b => a.1 ≤ b.1))
  | .array values => .array (ArrayData.forExpression values)
  | scalar => scalar
def ObjectData.expressionEntries : ObjectData → List (String × Data)
  | .nil => []
  | .cons key child rest => (key, child.forExpression) :: rest.expressionEntries
def ArrayData.forExpression : ArrayData → ArrayData
  | .nil => .nil
  | .cons child rest => .cons child.forExpression rest.forExpression
end

def Data.reading : Data → Reading
  | .absent => none
  | value => some value

def Data.isEmpty : Data → Bool
  | .absent | .str "" | .object .nil | .array .nil => true
  | _ => false

def Data.isTrailingEmpty (value : Data) : Bool := value == .null || value.isEmpty

def Data.trimTrailing (items : List Data) : List Data :=
  (items.reverse.dropWhile Data.isTrailingEmpty).reverse

theorem ObjectData.toList_nil : (ObjectData.nil).toList = [] := rfl

theorem ArrayData.toList_nil : (ArrayData.nil).toList = [] := rfl

end AutomatonModel.Engine
