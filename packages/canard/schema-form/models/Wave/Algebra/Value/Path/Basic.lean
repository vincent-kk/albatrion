import Wave.Algebra.Value.Basic

namespace Wave.Algebra.Value.Path

/-- An object name and an array index are distinct, even for a numeric string. -/
inductive Step where
  | key (name : String)
  | index (i : Nat)

variable {Number : Type}

/-- A new array has no positions. Only a stored array supplies an existing length. -/
def positions : Option (Value Number) → Array (Value Number)
  | some (.array a) => a
  | _ => Array.ofObject 0 Object.empty

/-- An outer none means an array index had no position. A vacant position and
    a missing object binding both allow descent and have reading some none. -/
def read? (root : Option (Value Number)) : List Step → Option (Option (Value Number))
  | [] => some root
  | .key k :: rest => read? ((fields root).read k) rest
  | .index i :: rest =>
    let a := positions root
    if h : i < a.length then read? (a.read ⟨i, h⟩) rest else none

/-- Apply an authorized update. Form each required container, then descend
    through object keys or existing array positions only. -/
def modify (root : Option (Value Number)) :
    List Step → (Option (Value Number) → Option (Value Number)) → Option (Value Number)
  | [], f => f root
  | .key k :: rest, f =>
    let o := fields root
    some (.object (o.write k (modify (o.read k) rest f)))
  | .index i :: rest, f =>
    let a := positions root
    some (.array (if h : i < a.length then
      a.write ⟨i, h⟩ (modify (a.read ⟨i, h⟩) rest f)
    else a))

def write (root : Option (Value Number)) (path : List Step) (x : Option (Value Number)) :=
  modify root path (fun _ => x)

end Wave.Algebra.Value.Path
