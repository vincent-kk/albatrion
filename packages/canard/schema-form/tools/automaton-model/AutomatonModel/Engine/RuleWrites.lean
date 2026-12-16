import AutomatonModel.Engine.ReactionState

namespace AutomatonModel.Engine
open Shape (Slot)

def wholeJournal (claims : List (Slot × Content)) (target : Slot) (value : Data)
    (cause wave : Nat) : List Claimed :=
  ⟨target, value.reading, cause, wave⟩ ::
    (claims.filter (·.1 != target)).map fun (slot, content) =>
      ⟨slot, content.emptyPayload.reading, cause, wave⟩

def Work.wholePauseCells (before after : Work) (places : List Place)
    (journal : List Claimed) : List (Slot × Option Cell) :=
  let changed := places.filter fun p =>
    before.startedVisible p && journal.any (·.touches p.slot) &&
      before.state.selectedCell before.overlay p.slot p.lineage !=
        after.state.selectedCell after.overlay p.slot p.lineage
  changed.map fun p =>
    (p.slot, (after.state.selectedCell after.overlay p.slot p.lineage).map (adoptCell places p.slot))

def Work.skipsWholeItem (w : Work) (places : List Place) (target slot : Slot) : Bool :=
  (lineage slot).any fun candidate =>
    candidate != target && candidate.isWithin target &&
      match candidate with
      | .item array number =>
        (places.find? (·.slot == array)).any fun parent =>
          let order := w.state.selectedMembers w.overlay array parent.lineage
          order.contains number && !places.any (·.slot == candidate) &&
            ((parent.placeholderKind (order.idxOf number)).isSome ||
              w.state.lifetimes.any (·.slot == candidate))
      | _ => false

/-- A protected object's raw keys and a protected array's tail extent belong to the initial source. -/
def Work.protectsEdge (w : Work) (places : List Place) (child : Slot) : Bool :=
  match ownerOf child with
  | none => false
  | some owner =>
    w.protects places owner && (places.find? (·.slot == owner)).any fun p =>
      match child with
      | .prop _ key => w.state.layout w.overlay p != .object || !p.output.objectKeys.contains key
      | .vacant _ index =>
        w.state.layout w.overlay p != .array || !(p.output.itemTemplates.any (·.1 == .position index))
      | .item _ _ => w.state.layout w.overlay p != .array
      | .root => false

/-- A whole answer spanning a reset scope can change its enclosing order without replacing protected parts. -/
def Work.keepsWholePart (w : Work) (places : List Place) (target slot : Slot) : Bool :=
  !w.skipsWholeItem places target slot &&
    !w.protects places slot && !(lineage slot).any (w.protectsEdge places)

def Work.wholeOmissions (w : Work) (places : List Place) (target : Slot) (plan : WholePlan) :
    List Place :=
  plan.omitted.filter fun p =>
    w.keepsWholePart places target p.slot &&
    !places.any (fun child => child.slot.isWithin p.slot && w.protects places child.slot)

def Work.wholeClaims (w : Work) (places : List Place) (target : Slot) (plan : WholePlan) :
    List (Slot × Content) :=
  plan.claims.filter (w.keepsWholePart places target ·.1)

private def Work.protectedPayload (w : Work) (p : Place) (current : Data) : Data :=
  let before := w.state.rawOwn p.slot (w.state.readCell w.overlay p)
  if p.output.terminal then before else
    match before with
    | .object fields => Data.obj
      ((fields.toList.filter (!p.output.objectKeys.contains ·.1)) ++
        ((objectEntries current).filter (p.output.objectKeys.contains ·.1)))
    | .array items =>
      let proposed := match current with | .array values => values.toList | _ => []
      Data.arr (items.toList.zipIdx.map fun (old, index) => proposed[index]?.getD old)
    | _ => before

/-- Retained parts also constrain the raw payload seen by a condition that selects its own type. -/
def Work.wholeRawSources (w : Work) (places : List Place) (target : Slot) (tree : Tree)
    (installed : State) : List RawSource :=
  let retained := (places.filter fun p =>
    p.slot.isWithin target && w.protects places p.slot &&
      (lineage p.slot).all fun part => match part with
        | .item owner number => (installed.members owner).contains number
        | _ => true).mergeSort (fun a b => a.slot.depth ≤ b.slot.depth)
  let rebase := fun (raw : RawSource) =>
    let value := retained.foldl (fun payload p =>
      if p.slot.isWithin raw.slot then
        let path := (slotAddress installed.members p.slot).drop raw.slot.depth
        let kept := w.protectedPayload p ((payload.at path).getD .absent)
        kept.writeAt path payload
      else payload) raw.value
    { raw with value }
  (tree.rawRecords installed target).filterMap (fun raw =>
    if w.skipsWholeItem places target raw.slot then none
    else if (lineage raw.slot).any (w.protectsEdge places) then none
    else if w.protects places raw.slot &&
        !((places.find? (·.slot == raw.slot)).any fun p =>
          !p.output.terminal && [.object, .array].contains (w.state.layout w.overlay p)) then none
    else some (rebase raw))

/-- Enclosing raw views retain the payload actually installed by the whole answer. -/
def State.refreshWholeAnswer (s : State) (target : Slot) (packs : List PackedSource) : State :=
  s.refreshContainerPayloads target (s.rawOwn target ((s.cell target).map Cell.forReading)) packs

/-- A structured answer places a tree in the lifetime that the rule's solved layout sees. -/
def Work.finishWholeWrite (before after : Work) (places : List Place) (original target : Slot)
    (plan : WholePlan) (claims : List (Slot × Content)) (cause : Nat) (value : Data)
    (owner : WriteOwner) : Work :=
  let offered := claims.map fun (slot, content) =>
    WriteAttempt.forContent places (if slot == target then original else slot) slot content owner
  let ignored := (plan.claims.filter (before.skipsWholeItem places target ·.1)).map fun (slot, content) =>
    { WriteAttempt.forContent places slot slot content owner with ignored := true }
  let journal := wholeJournal claims target value cause before.wave
  { after with
    writes := before.writes ++ offered ++ ignored
    wholeWrites := (before.wholeClaims places target plan).map Prod.fst ++
      (places.filter (·.ownsDataBelow target)).map Place.slot ++ before.wholeWrites
    omitted := (before.omitted.filter (fun key => !claims.any (fun claim => claim.1 == key))) ++ (before.wholeOmissions places target plan).map Place.slot
    log := before.log ++ journal
    pauseCells := before.wholePauseCells after places journal ++ after.pauseCells }

def Work.writeWholeAnswer (w : Work) (places : List Place) (slot : Slot) (data : Data)
    (cause : Nat) (owner : WriteOwner) : Work :=
  let tree := data.toTree
  let read := w.source places slot
  let same := read.any fun cell =>
    (w.state.rawOwn slot (some cell.forReading)).forExpression == data.forExpression
  let denied := w.protectedNullOwner places slot || (owner.respectsLoadProtection && w.protects places slot) ||
    read.any (fun cell => !(cell.admits cause w.wave)) || same
  if denied then w else
  let lineage := Work.writeLineage places slot
  let scope := w.state.replacementScope lineage
  if scope.isEmpty then
    match w.state.materialize cause w.wave slot with
    | none => w
    | some (filled, target) =>
      let plan := WholePlan.make filled.members places target filled.nextItem tree
      let omissions := (w.wholeOmissions places target plan).map fun p => (p.slot, Content.scalar none)
      let claims := filled.objectClaims target ++ w.wholeClaims places target plan ++ omissions
      let reserved := { filled with nextItem := plan.nextItem }
      let installed := (reserved.install claims cause w.wave).endUnlisted
      let rawSources := w.wholeRawSources places target tree installed ++ installed.rawSources
      let stored := { installed with rawSources }
      let stored := if places.any (fun p => p.slot == slot || p.ownsDataBelow slot) then
          stored.refreshWholeAnswer target w.overlay.packs else stored
      w.finishWholeWrite { w with state := stored } places slot target plan claims cause data owner
  else
    let started := w.startContainers (lineage.filter (·.slot != slot)) cause
    let (filled, target) := started.fillInScope places slot cause
    let orders := fun key => filled.state.selectedMembers filled.overlay key (Work.lineageFor places key)
    let plan := WholePlan.make orders places target filled.state.nextItem tree
    let claims := w.wholeClaims places target plan ++ (w.wholeOmissions places target plan).map fun p => (p.slot, Content.scalar none)
    let reserved := { filled with state := { filled.state with nextItem := plan.nextItem } }
    let stored := claims.foldl (fun current (key, content) => current.stageSource scope key content cause) reserved
    let cells := (stored.overlay.sources.filter (·.scope == scope)).map (fun source => (source.slot, source.cell))
    let rawView := { stored.state with cells }
    let rawSources := w.wholeRawSources places target tree rawView ++ stored.state.rawSources
    w.finishWholeWrite { stored with state := { stored.state with rawSources } }
      places slot target plan claims cause data owner

/-- A scalar answer uses whole placement when it replaces a branch or updates an enclosing source. -/
def Work.requiresWholePlacement (w : Work) (places : List Place) (slot : Slot) : Bool :=
  (objectOwners slot).any (· != .root) || !(w.state.objectClaims slot).isEmpty ||
    places.any (fun p => p.slot != slot && p.slot.isWithin slot)

def Work.writeAnswerAt (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (cause : Nat) (owner : WriteOwner) : Work :=
  if places.any (·.ownsDataBelow slot) then w else
  match value with
  | .object _ | .array _ => w.writeWholeAnswer places slot value cause owner
  | _ => if w.requiresWholePlacement places slot then w.writeWholeAnswer places slot value cause owner
    else w.writeScalar places slot (some value) cause owner

def Work.protectedBelow (w : Work) (places : List Place) (slot : Slot) : Bool :=
  places.any fun p => p.slot != slot && p.slot.isWithin slot && w.protects places p.slot

/-- A write surrounding a protected part still withdraws the unprotected keys it leaves out. -/
def Work.initialObjectOmissions (w : Work) (places : List Place) (slot : Slot)
    (fields : ObjectData) : List (Slot × Data) :=
  let raw := w.state.rawOwn slot ((w.source places slot).map Cell.forReading)
  let shown := places.filterMap fun p => match p.slot with
    | .prop parent key => if parent == slot then some key else none
    | _ => none
  ((objectEntries raw |>.map Prod.fst) ++ shown).eraseDups.filterMap fun key =>
    let child := Slot.prop slot key
    if (fields.toList.lookup key).any (· != .absent) || w.protects places child ||
        w.protectedBelow places child then none
    else some (child, .absent)

mutual
/-- Project a compound rule proposal onto the parts that an initialization can still fill. -/
def Data.initialParts (value : Data) (w : Work) (places : List Place) (slot : Slot)
    (onlyEmpty : Bool) : List (Slot × Data) :=
  if (lineage slot).any (w.protectsEdge places) then []
  else if w.protects places slot then
    match places.find? (·.slot == slot), value with
    | some p, .object fields =>
      if p.output.terminal || w.state.layout w.overlay p != .object then []
      else ObjectData.initialParts fields w places slot onlyEmpty
    | some p, .array items =>
      if p.output.terminal || w.state.layout w.overlay p != .array then []
      else
        let order := w.state.selectedMembers w.overlay slot p.lineage
        ArrayData.initialParts items w places slot onlyEmpty order 0
    | _, _ => []
  else if onlyEmpty && (places.find? (·.slot == slot)).any
      (fun p => w.state.acceptsSource p w.overlay) then []
  else if w.protectedBelow places slot then
    match value with
    | .object fields => ObjectData.initialParts fields w places slot onlyEmpty ++
        w.initialObjectOmissions places slot fields
    | .array entries =>
      let order := (places.find? (·.slot == slot)).map
        (fun p => w.state.selectedMembers w.overlay slot p.lineage) |>.getD []
      if order.length ≤ entries.toList.length then ArrayData.initialParts entries w places slot onlyEmpty order 0
      else [(slot, value)]
    | _ => [(slot, value)]
  else [(slot, value)]
def ObjectData.initialParts (fields : ObjectData) (w : Work) (places : List Place)
    (slot : Slot) (onlyEmpty : Bool) : List (Slot × Data) :=
  match fields with
  | .nil => []
  | .cons key value rest =>
    (if value == .absent then [] else value.initialParts w places (.prop slot key) onlyEmpty) ++
      ObjectData.initialParts rest w places slot onlyEmpty
def ArrayData.initialParts (items : ArrayData) (w : Work) (places : List Place) (slot : Slot)
    (onlyEmpty : Bool) (order : List Nat) (index : Nat) : List (Slot × Data) :=
  match items with
  | .nil => []
  | .cons value rest =>
    let part := (order.head?.map (.item slot)).getD (.vacant slot index)
    value.initialParts w places part onlyEmpty ++
      ArrayData.initialParts rest w places slot onlyEmpty order.tail (index + 1)
end

def Work.answerParts (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (owner : WriteOwner) : List (Slot × Data) :=
  if !w.automatic then []
  else if owner.respectsLoadProtection && (w.isStartingAt slot ||
      w.initialScope.any (·.isWithin slot)) then
    value.initialParts w places slot (match owner with | .default _ => true | _ => false)
  else [(slot, value)]

def Work.writeAnswer (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (cause : Nat) (owner : WriteOwner) : Work :=
  (w.answerParts places slot value owner).foldl
    (fun next (target, part) => next.writeAnswerAt places target part cause owner) w

end AutomatonModel.Engine
