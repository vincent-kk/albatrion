import AutomatonModel.Engine.Claims

namespace AutomatonModel.Engine
open Shape (Slot)

/-- Named properties follow their parent's initial data across replacement of a node type. -/
def State.originalAt (s : State) : Slot → Data
  | .root => (s.originals.lookup .root).getD .absent
  | .item owner number => (s.originals.lookup (.item owner number)).getD .absent
  | .prop owner name => ((s.originalAt owner).at [.property name]).getD .absent
  | .vacant _ _ => .absent

/-- Supplied items own their portions even when the corresponding fields cannot read them. -/
def State.rememberOriginal (s : State) (target : Slot) (tree : Tree) : State :=
  let fresh := (tree.rawRecords s target).filterMap fun record =>
    match record.slot with
    | .item _ _ => some (record.slot, record.value)
    | _ => none
  let originals := if target == .root then (.root, tree.data) :: fresh
    else fresh ++ s.originals.filter (fun e => !e.1.isWithin target)
  { s with originals }

private def State.addressBelow (s : State) (slot : Slot) : List AddressStep → Option Slot
  | [] => some slot
  | .property key :: rest => s.addressBelow (.prop slot key) rest
  | .index index :: rest => ((s.members slot)[index]?).bind fun id =>
    s.addressBelow (.item slot id) rest

/-- Opening creates child identities while preserving the original of each aligned member. -/
def State.carryItemOriginals (before after : State) (host : Slot) (installed : List Slot) : State :=
  let aligned := installed.filterMap fun slot => do
    match slot with
    | .item _ _ =>
      let path := (slotAddress after.members slot).drop host.depth
      let previous ← before.addressBelow host path
      if previous == slot then none else
        (before.originals.lookup previous).map (slot, ·)
    | _ => none
  { after with originals := aligned ++ before.originals }

/-- Keep root data from the starting snapshot and end item originals at the final extent. -/
def State.publishedOriginals (s : State) (initialRoot : Option Data) : List (Slot × Data) :=
  (initialRoot.map (.root, ·)).toList ++ s.originals.filter fun entry =>
    entry.1 != .root && s.hasMembership entry.1

end AutomatonModel.Engine
