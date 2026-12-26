import Wave.Algebra.Value.Basic

namespace Wave.Algebra.Value.ObjectPath

variable {Number : Type}

/-- A path is a list of object keys. The empty path refers to the current field. -/
def read (root : Option (Value Number)) : List String → Option (Value Number)
  | [] => root
  | k :: rest => read ((fields root).read k) rest

/-- Apply an authorized write, including permission to form each required object.
    Replace the target and write the updated child back at each enclosing key. -/
def write (root : Option (Value Number)) :
    List String → Option (Value Number) → Option (Value Number)
  | [], x => x
  | k :: rest, x =>
    let o := fields root
    some (.object (o.write k (write (o.read k) rest x)))

end Wave.Algebra.Value.ObjectPath
