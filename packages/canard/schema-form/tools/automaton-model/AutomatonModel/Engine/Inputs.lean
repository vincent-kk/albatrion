import AutomatonModel.Engine.InputCommands
import AutomatonModel.Engine.Originals

namespace AutomatonModel.Engine
open Shape (Slot)

/-- Stamp the new order only on the array's own source. -/
def State.removeCell (s : State) (array : Slot) (number : Nat) (slot : Slot) (cell : Cell) : Cell :=
  if slot == array then
    ⟨.array ((s.members array).erase number), s.clock + 1, 0, none⟩
  else cell

/-- The array order changes independently of the removed item's sources. -/
abbrev State.removeOrder (s : State) (array : Slot) (number : Nat) : State :=
  { s with clock := s.clock + 1, cells := s.cells.map fun e => (e.1, s.removeCell array number e.1 e.2) }

def State.removeStorage (s : State) (array : Slot) (number : Nat) : State :=
  (s.removeOrder array number).drop (.item array number)

def State.isEqualContext (s : State) : Input → Bool
  | .context key value => (s.context.lookup key).any (fun old => old.forExpression == value.forExpression)
  | _ => false

/-- An omitted live descendant loses its claim. Its omission is carried only by this operation. -/
def State.withdraw (s : State) (slot : Slot) : State :=
  { s with
    cells := s.cells.filter (·.1 != slot)
    packedSources := s.packedSources.filter (·.slot != slot) }

structure Placement where
  state : State
  omitted : List Slot := []
  offered : List (Slot × Content) := []
  skipped : List Slot := []
  openingSeeds : List Slot := []
  wholeWrites : List Slot := []

/-- A container's extent and the sources written below it form one placement plan. -/
structure WholePlan where
  claims : List (Slot × Content)
  nextItem : Nat
  omitted : List Place

def WholePlan.make (members : Slot → List Nat) (places : List Place) (target : Slot)
    (nextItem : Nat) (tree : Tree) (withdrawMissing : Bool := true) : WholePlan :=
  let allocation := tree.claimsWithin members target nextItem
  let omitted := if withdrawMissing then places.filter fun p =>
    p.slot != target && p.slot.isWithin target && !allocation.1.any (·.1 == p.slot)
    else []
  ⟨allocation.1, allocation.2, omitted⟩

/-- Install a whole source and withdraw just the shown descendants omitted by it. -/
def State.placeWholeAt (s : State) (F : Form) (target : Slot) (tree : Tree)
    (wave : Nat := 0) (withdrawMissing : Bool := true) : Placement :=
  match s.materialize s.clock wave target with
  | none => { state := s }
  | some (filled, slot) =>
    let plan := WholePlan.make s.members filled.live slot filled.nextItem tree withdrawMissing
    let withdrawn := plan.omitted.foldl (fun working p => working.withdraw p.slot) filled
    let paused := s.underPausedItem F slot
    let offered := filled.objectClaims slot ++ plan.claims
    let installed := (({ withdrawn with nextItem := plan.nextItem } : State).install
      (offered.filter (!paused ·.1)) s.clock wave).endUnlisted
    let written := { installed with
      rawSources := (tree.rawRecords installed slot).filter (!paused ·.slot) ++ installed.rawSources }
    let known := s.declaresAt F slot
    let refresh := !known || s.live.any (·.slot == slot)
    { state := if refresh then written.refreshContainerPayloads slot tree.data else written
      omitted := plan.omitted.map (·.slot)
      offered
      wholeWrites := (plan.claims.filter (!paused ·.1)).map Prod.fst
      skipped := (offered.filter (paused ·.1)).map Prod.fst }

def State.placeWhole (s : State) (F : Form) (target : Slot) (tree : Tree)
    (wave : Nat := 0) (withdrawMissing : Bool := true) : Placement :=
  s.placeWholeAt F target tree wave withdrawMissing

def State.recordArrayPayload (s before : State) (array : Slot) : State :=
  if before.holdsTerminal array then
    let payload := s.arrayPayload array before
    let raw := (s.cell array).map fun c => ⟨(c.cause, c.wave), array, payload⟩
    { s with rawSources := raw.toList ++ s.rawSources }
  else s

theorem State.recordArrayPayload_frame (s before : State) (array : Slot) :
    { s.recordArrayPayload before array with rawSources := s.rawSources } = s := by
  unfold State.recordArrayPayload
  split <;> rfl

/-- Install one initial tree using a separate alignment view and an empty or selectively retained scope. -/
def State.installInitial (s : State) (target : Slot) (tree : Tree) (orders : Slot → List Nat)
    (cause wave : Nat) (allow : Slot × Content → Bool := fun _ => true)
    (record : Slot → Bool := fun _ => true) : Placement :=
  let (offered, nextItem) := tree.claimsWithin orders target s.nextItem
  let accepted := offered.filter allow
  let seeded := (({ s with nextItem } : State).install accepted cause wave).endUnlisted
  let raw := (tree.rawRecords seeded target).filter fun r => record r.slot && accepted.any (·.1 == r.slot)
  { state := { seeded with rawSources := raw ++ s.rawSources }, offered := offered }

def State.placeInsert (before : State) (F : Form) (array : Slot) (index : Nat) (tree : Tree) : Placement :=
  let tree := tree.normalized
  let time := before.clock + 1
  let number := before.nextItem
  let item := Slot.item array number
  let order := Content.array ((before.members array).insertIdx index number)
  let rooted := ({ before with clock := time, nextItem := number + 1 } : State).claim array order time 0
  let initial := rooted.installInitial item tree (fun _ => []) time 0
  let installed := before.release initial.state F array
  let payload := installed.arrayPayload array before
  let stored := (installed.recordArrayPayload before array).refreshContainerPayloads array payload
  { state := stored.rememberOriginal item tree
    offered := (array, order) :: initial.offered
    openingSeeds := if before.holdsTerminal array then [] else initial.offered.map Prod.fst }

def State.placeRemove (before : State) (F : Form) (array : Slot) (index : Nat) : Placement :=
  match (before.members array)[index]? with
  | none => { state := before }
  | some number =>
    let installed := before.release (before.removeStorage array number) F array
    let payload := installed.arrayPayload array before
    { state := (installed.recordArrayPayload before array).refreshContainerPayloads array payload }

def State.placeMergePart (F : Form) (previous : Placement) (part : MergePart) : Placement :=
  let placed : Placement := match part with
    | .ensureObject slot =>
      match previous.state.rawBranchAt F slot with
      | .object _ => { state := previous.state }
      | _ => previous.state.placeWhole F slot (.obj []) 0 false
    | .replace slot value =>
      if previous.state.sameWholeSource F slot value then { state := previous.state }
      else previous.state.placeWhole F slot value.normalized
  { state := placed.state, omitted := previous.omitted ++ placed.omitted,
    offered := previous.offered ++ placed.offered,
    skipped := previous.skipped ++ placed.skipped
    wholeWrites := previous.wholeWrites ++ (match part with
      | .ensureObject _ => []
      | .replace _ _ => placed.wholeWrites) }

def State.placeValue (before : State) (F : Form) (target : Slot) (tree : Tree) (mode : MergeMode) : Placement :=
  let timed := { before with clock := before.clock + 1 }
  match mode with
  | .replace =>
    if before.sameWholeSource F target tree then { state := before }
    else timed.placeWhole F target tree.normalized
  | .merge =>
    let plan := ((tree.normalized.mergePatch before F target).mergeParts target).foldl (State.placeMergePart F) { state := timed }
    if plan.offered.isEmpty then { state := before } else plan

def State.placeEdit (before : State) (F : Form) : Edit → Placement
  | .merge slot patch => before.placeValue F slot patch .merge
  | .update slot updater mode => before.placeValue F slot (before.resolveUpdate slot updater) mode
  | .push array tree => before.placeInsert F array (before.members array).length tree
  | .pop array => before.placeRemove F array ((before.members array).length - 1)
  | .clear array =>
    if (before.members array).isEmpty then { state := before }
    else before.placeValue F array (.arr []) .replace

/-- A root start retains the context and the allocation cursor. A part start retains its exterior. -/
def State.cleanStart (before : State) (scope : Slot) : State :=
  if scope == .root then
    { clock := before.clock + 1, nextItem := before.nextItem, context := before.context }
  else { before.drop scope with clock := before.clock + 1 }

/-- Clear only the requested history and distribute the new initial tree at its original address. -/
def State.begin (before : State) (F : Form) (target : Slot) (tree : Tree) : Placement :=
  let time := before.clock + 1
  let whole := target == .root
  let cleared := before.cleanStart target
  let tree := tree.normalized
  let supplied := cleared.installInitial target tree before.members time 0
  let loaded := supplied.state.rememberOriginal target tree
  let loaded := { loaded with seeds := (supplied.offered.map Prod.fst) ++ loaded.seeds }
  let retained := if whole then loaded.compactTerminalTemplates F else loaded
  { state := if whole then retained else retained.refreshContainerPayloads target tree.data }

/-- The previous solved layout supplies the appearance baseline for this placement. -/
def State.placeInput (before : State) (F : Form) (i : Input) : Placement :=
  if before.refuses i || before.isEqualContext i then { state := before } else
  let time := before.clock + 1
  let s := { before with clock := time }
  match i with
  | .load tree => before.begin F .root tree
  | .restore part => before.begin F part (before.originalAt part).toTree
  | .automatic _ input => before.placeInput F input
  | .write target tree => before.placeValue F target tree .replace
  | .insert array index tree => before.placeInsert F array index tree
  | .remove array index => before.placeRemove F array index
  | .context key value =>
    { state := { s with context := (key, value) :: s.context.filter (·.1 != key) } }
  | .edit command => before.placeEdit F command

def openingMembers (s : State) (host : Slot) (array : Slot) : List Nat :=
  if array == host then [] else s.members array

/-- The whole payload is provisionally distributed using its host's existing date.
    An explicit write in this operation already occupies its addressed portion. -/
def Placement.prepareOpening (placed : Placement) (host : Lifetime) : Placement :=
  if !host.terminal then placed else
  let state := placed.state
  let held := state.cell host.slot
  let payload := state.rawOwn host.slot (held.map Cell.forReading)
  let source := held.getD ⟨.scalar none, 0, 0, none⟩
  let tree := payload.toTree
  let initial := state.installInitial host.slot tree (openingMembers state host.slot)
    source.cause source.wave (fun (slot, content) =>
      if slot == host.slot then source.content != content else (state.cell slot).isNone)
    (· != host.slot)
  let children := (initial.offered.filter (·.1 != host.slot)).map Prod.fst
  { placed with
    state := state.carryItemOriginals initial.state host.slot children
    openingSeeds := placed.openingSeeds ++ children }

def State.preparePlacement (before : State) (F : Form) (i : Input) (direct : Placement) : Placement :=
  if i.isLoad || direct.state.clock == before.clock || !before.lifetimes.any (·.terminal) then direct
  else (before.lifetimes.filter (!F.terminalByDeclaration ·.pattern)).foldl Placement.prepareOpening direct

def State.workPlacement (before : State) (F : Form) (i : Input) : Placement :=
  before.preparePlacement F i (before.placeInput F i)

def State.place (s : State) (F : Form) (i : Input) : State :=
  (s.placeInput F i).state

end AutomatonModel.Engine
