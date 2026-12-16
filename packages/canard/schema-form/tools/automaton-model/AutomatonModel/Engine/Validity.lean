import AutomatonModel.Engine.Places

namespace AutomatonModel.Engine
open Shape (Slot)

/-- Every item ancestor must still occupy a position in its own array. -/
def membershipIn (members : Slot → List Nat) : Slot → Bool
  | .root => true
  | .prop owner _ | .vacant owner _ => membershipIn members owner
  | .item array number => (members array).contains number && membershipIn members array

def State.hasMembership (s : State) (slot : Slot) : Bool := membershipIn s.members slot

/-- Allocation is monotone and an array's order is a list of distinct assigned numbers. -/
def Content.Valid (nextItem : Nat) : Content → Prop
  | .array members => members.Nodup ∧ (members.all fun number => number < nextItem) = true
  | _ => True

instance (nextItem : Nat) (content : Content) : Decidable (content.Valid nextItem) := by
  cases content <;> unfold Content.Valid <;> infer_instance

/-- Sources and dates form a store from which the next input can allocate and claim safely. -/
def State.Valid (s : State) : Prop :=
  (s.cells.map Prod.fst).Nodup ∧
  (s.cells.all fun (slot, cell) =>
    decide (cell.cause ≤ s.clock ∧ cell.content.Valid s.nextItem) &&
      s.hasMembership slot) = true

instance (s : State) : Decidable s.Valid := by
  unfold State.Valid
  infer_instance

theorem State.initial_valid : ({} : State).Valid := by decide

/-- Array extent ends all the item slots it stops naming, even those hidden in the last solution. -/
def State.endUnlisted (s : State) : State :=
  { s with
    cells := s.cells.filter fun e => s.hasMembership e.1
    lifetimes := s.lifetimes.filter fun p => s.hasMembership p.slot
    seeds := s.seeds.filter s.hasMembership
    live := s.live.filter fun p => s.hasMembership p.slot
    memos := s.memos.filter fun m => s.hasMembership m.slot
    gates := s.gates.filter fun m => s.hasMembership m.slot
    reactions := s.reactions.filter fun m => s.hasMembership m.slot }

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.State.initial_valid' depends on axioms: [propext, Classical.choice] -/
#guard_msgs in #print axioms AutomatonModel.Engine.State.initial_valid
