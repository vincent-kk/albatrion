import Wave.Algebra.Input.Basic

namespace Wave.Algebra.Input

/-- Wrap an input in one named object per step, from the target back to the root. -/
def nest {Number : Type} : List String → Input Number → Input Number
  | [], p => p
  | k :: rest, p => .object (Object.empty.write k (some (nest rest p)))

end Wave.Algebra.Input
