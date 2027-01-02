import Wave.Algebra.Array.Basic

namespace Wave.Algebra

/-- Stored values. Absence is represented by none in Option (Value Number).
    The algebra makes no assumptions about arithmetic or numeric precision. -/
inductive Value (Number : Type) where
  | number (x : Number)
  | string (x : String)
  | boolean (x : Bool)
  | null
  | object (fields : Object String (Value Number))
  | array (fields : Array (Value Number))

/-- The kind of a present value is determined by its constructor. -/
inductive Value.Kind where
  | number | string | boolean | null | object | array
  deriving DecidableEq

def Value.Kind.all : List Value.Kind := [.number,.string,.boolean,.null,.array,.object]

def Value.kind {Number : Type} : Value Number → Value.Kind
  | .number _ => .number
  | .string _ => .string
  | .boolean _ => .boolean
  | .null => .null
  | .object _ => .object
  | .array _ => .array

/-- Only an object contributes existing bindings for string keys. -/
def Value.fields {Number : Type} : Option (Value Number) → Object String (Value Number)
  | some (.object o) => o
  | _ => Object.empty

end Wave.Algebra
