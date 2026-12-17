import AutomatonModel.Engine.Injections

namespace AutomatonModel.Engine
open Shape (Slot distinctInOrder)

/-- A diagnostic for public boundaries, using the same observations as the solver. -/
def Work.observationsCurrent (F : Form) (w : Work) : Bool :=
  (F.equations w.state w.overlay).all (·.consumed w (w.project F))

def Form.subscriptionsCurrent (F : Form) (s : State) : Bool :=
  let w := s.startWork false
  F.project s == s.live && w.observationsCurrent F &&
    (F.injections s.live).all (w.injectionCurrent s.live)

def Work.ended (w : Work) (places : List Place) (slot : Slot) : Bool :=
  w.departed.any slot.isWithin || places.any (·.endsSource w.baseline slot)

def Work.pausedCell (w : Work) (slot : Slot) : Option Cell :=
  if w.baseline.live.any (·.slot == slot) then
    (w.pauseCells.lookup slot).getD (w.baseline.cell slot)
  else w.baseline.cell slot

def Work.heldFormulas (w : Work) : List Memo :=
  (w.pauseFormulas.filter fun m =>
    w.baseline.live.any (·.slot == m.slot) &&
    !(w.omitted.contains m.slot && (w.pausedCell m.slot).all (·.content == .scalar none) &&
      !w.pauseObserved.contains (m.slot, m.rule))) ++
    w.baseline.memos.filter fun m => !w.baseline.live.any (·.slot == m.slot)

def Work.heldReactions (w : Work) : List Memo :=
  (w.pauseReactions.filter fun m => w.baseline.live.any (·.slot == m.slot)) ++
    w.baseline.reactions.filter fun m => !w.baseline.live.any (·.slot == m.slot)

def Work.openingAt (w : Work) (places : List Place) (slot : Slot) : Bool :=
  w.openingSeeds.contains slot &&
    ((!w.baseline.hasMembership slot && !places.any (·.ownsDataBelow slot)) ||
      places.any fun host =>
        !host.output.terminal && slot != host.slot && slot.isWithin host.slot &&
          w.baseline.lifetimes.any (fun old => old.slot == host.slot && old.kind == host.kind && old.terminal))

def Work.chosenCell (w : Work) (places : List Place) (slot : Slot) : Option Cell :=
  match places.find? (·.slot == slot) with
  | some p => (w.state.selectedCell w.overlay slot p.lineage).map (adoptCell places slot)
  | none =>
    if w.ended places slot then none
    else if w.openingAt places slot then (w.pauseCells.lookup slot).join
    else w.pausedCell slot

def Work.publishedMemos (w : Work) (places : List Place)
    (before working replacements : List Memo) : List Memo :=
  let placeOf := fun (m : Memo) => places.find? (·.slot == m.slot)
  (working.filter fun m => (placeOf m).any fun p => (w.state.replacementScope p.lineage).isEmpty) ++
  (replacements.filter fun m => (placeOf m).any fun p =>
    p.kind == m.kind && !(w.state.replacementScope p.lineage).isEmpty) ++
  before.filter (fun m => !(placeOf m).isSome && !w.ended places m.slot)

def Work.publicationKeys (w : Work) : List Slot :=
  let held := w.state.cells.map Prod.fst
  distinctInOrder held ++ distinctInOrder
    ((w.baseline.cells.map Prod.fst ++ w.overlay.sources.map (·.slot) ++ w.pauseCells.map Prod.fst).filter (!held.contains ·))

/-- Arrays publish their own membership independently of whether individual items are present. -/
def Work.publicationStore (w : Work) (places : List Place) : State :=
  let present := fun slot => places.any (·.slot == slot)
  let lifetimes := places.map Place.lifetime ++ w.baseline.lifetimes.filter
    (fun old => !present old.slot && !w.ended places old.slot)
  let stored := { w.state with
    clock := max w.state.clock w.baseline.clock
    nextItem := max w.state.nextItem w.baseline.nextItem
    packedSources := (w.state.withPacks w.overlay).packedSources
    cells := w.publicationKeys.filterMap fun slot => (w.chosenCell places slot).map (slot, ·)
    live := places
    lifetimes
    seeds := (w.baseline.seeds ++ w.openingSeeds.filter (w.openingAt places)).filter
      (fun slot => !present slot && !w.ended places slot)
    memos := w.publishedMemos places w.heldFormulas w.state.memos w.scopedMemos
    reactions := w.publishedMemos places w.heldReactions w.state.reactions w.scopedReactions
    isOpen := true }
  { stored with originals := stored.publishedOriginals (w.baseline.originals.lookup .root) }

def Work.publish (w : Work) (places : List Place) : State :=
  (w.publicationStore places).endUnlisted

/-- Unmapped object keys and tuple extras live in their enclosing published source. -/
def State.rawAddress (s : State) (places : List Place) : Slot → Bool
  | .root | .vacant _ _ => false
  | .prop owner key =>
    match places.find? (·.slot == owner) with
    | some parent => s.layout {} parent == .object && !parent.output.objectKeys.contains key
    | none => s.rawAddress places owner
  | .item array number =>
    match places.find? (·.slot == array) with
    | some parent => s.layout {} parent == .array &&
        (parent.placeholderKind ((s.members array).idxOf number)).isNone
    | none => s.rawAddress places array

/-- A compound source or a new seed can retain supplied data without a live child. -/
def Work.retainedDataWrite (w : Work) (places : List Place) (write : WriteAttempt) : Bool :=
  let slot := write.notice.slot
  if w.openingAt places slot && write.notice.owner == .input &&
      (w.pauseCells.lookup slot).join.any (·.content == write.notice.content) then true
  else match places.find? (·.ownsDataBelow slot) with
  | none => w.state.rawAddress places slot
  | some owner =>
    let payload := (w.state.withPacks w.overlay).rawOwn owner.slot (w.state.readCell w.overlay owner)
    let path := (w.state.outputAddress places w.overlay slot).drop owner.slot.depth
    (payload.at path).isSome ||
      (write.notice.content == .scalar none && w.baseline.holdsTerminal owner.slot)

def Work.retainsWrite (w : Work) (places : List Place) (write : WriteAttempt) : Bool :=
  !write.ignored && (places.any write.holds ||
    (w.state.hasMembership write.notice.slot && w.retainedDataWrite places write) ||
    (write.shown && w.startedVisibleAt write.notice.slot write.lineage &&
      !w.ended places write.notice.slot &&
      w.state.hasMembership write.notice.slot))

def Work.droppedWrites (w : Work) (places : List Place) : List WriteNotice :=
  (w.writes.filter fun write => !w.retainsWrite places write).map WriteAttempt.notice

end AutomatonModel.Engine
