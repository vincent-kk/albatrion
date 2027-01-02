import Wave.Algebra.Value.Basic

namespace Wave.Algebra

/-- A named child may itself be undefined. An omitted key has no binding.
    Array inputs carry the entire replacement array, including vacant positions. -/
inductive Input (Number : Type) where
  | undefined
  | number (x : Number)
  | string (x : String)
  | boolean (x : Bool)
  | null
  | object (fields : Object String (Input Number))
  | array (items : Array (Value Number))

namespace Input

variable {Number : Type}

/-- Resolve each named child against the old reading at its own key. -/
def merge : Input Number → Option (Value Number) → Option (Value Number)
  | .undefined, _ => none
  | .number n, _ => some (.number n)
  | .string s, _ => some (.string s)
  | .boolean b, _ => some (.boolean b)
  | .null, _ => some .null
  | .array a, _ => some (.array a)
  | .object ⟨d, child⟩, base =>
    let o := Value.fields base
    some (.object (o.overlay ⟨d, fun k h => merge (child k h) (o.read k)⟩))

/-- An overwrite retains no bindings from the previous value. -/
def overwrite (input : Input Number) : Option (Value Number) :=
  input.merge none

/-- Turn a stored value into an input naming exactly its stored children. -/
def ofValue : Value Number → Input Number
  | .number n => .number n
  | .string s => .string s
  | .boolean b => .boolean b
  | .null => .null
  | .array a => .array a
  | .object ⟨d, child⟩ => .object ⟨d, fun k h => ofValue (child k h)⟩

end Input
end Wave.Algebra
