import Wave.Algebra.Array.Basic

namespace Wave.Algebra.Array

variable {X : Type u}

/-- Read every position in order, including positions that hold no value. -/
def items (a : Array X) : List (Option X) := List.ofFn a.read

/-- The list length counts all positions. Only populated ones have bindings. -/
def ofItems (xs : List (Option X)) : Array X :=
  ofObject xs.length (Object.ofRead (fun i => xs[i.val])
    ⟨List.finRange xs.length, fun i h => (h (List.mem_finRange i)).elim⟩)

/-- Insert before position i, with i = length denoting the end. -/
def insert (a : Array X) (i : Nat) (x : Option X) : Array X :=
  ofItems (a.items.insertIdx i x)

/-- Remove the position itself, even if it has no value. -/
def remove (a : Array X) (i : Nat) : Array X :=
  ofItems (a.items.eraseIdx i)

def push (a : Array X) (x : Option X) : Array X :=
  a.insert a.length x

/-- The second component records whether a position was removed and,
    if so, its previous reading. -/
def pop (a : Array X) : Array X × Option (Option X) :=
  (a.remove (a.length - 1), a.items.getLast?)

def clear (_ : Array X) : Array X := ofItems []

end Wave.Algebra.Array
