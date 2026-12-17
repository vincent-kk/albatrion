/-! How a place is named. -/

namespace AutomatonModel.Shape

/--
The name of a place, which is never an address. An item is named by its array and a number given
once, so moving it changes the array's order and nothing else. A declared tuple position that the data
does not reach is there without an item, so it is named by its position until a value fills it.
-/
inductive Slot where
  | root
  | prop (owner : Slot) (name : String)
  | item (array : Slot) (number : Nat)
  | vacant (array : Slot) (index : Nat)
  deriving DecidableEq, Repr

/-- Whether a slot lies at or below a target. The name alone decides it. -/
def Slot.isWithin : Slot → Slot → Bool
  | .root, target => target == .root
  | .prop owner name, target => target == .prop owner name || owner.isWithin target
  | .item array number, target => target == .item array number || array.isWithin target
  | .vacant array index, target => target == .vacant array index || array.isWithin target

def distinctInOrder {α : Type} [BEq α] : List α → List α
  | [] => []
  | key :: rest => key :: (distinctInOrder rest).filter (· != key)

def Slot.depth : Slot → Nat
  | .root => 0
  | .prop owner _ | .item owner _ | .vacant owner _ => owner.depth + 1

end AutomatonModel.Shape
