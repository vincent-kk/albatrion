import AutomatonModel.Engine.Claims

namespace AutomatonModel.Engine
open Shape (Slot)

def knownKeys (F : Form) (s : State) (slot : Slot) : List String :=
  let pattern := s.patternOf F slot
  Shape.distinctInOrder (F.declarations.filterMap fun d =>
    match d.pattern.drop pattern.length with
    | [.name key] => if d.matchesPrefix pattern && d.admitsPlace then some key else none
    | _ => none)

private def State.heldKinds (s : State) (F : Form) (slot : Slot) : List Kind :=
  let pattern := s.patternOf F slot
  (F.declarations.filter fun d => d.matches pattern && d.anchor).flatMap Declaration.kinds

private def directProperties (below : List (Slot × Data)) (owner : Slot) : List (String × Data) :=
  below.filterMap fun (child, value) => match child with
    | .prop parent key => if parent == owner && value != .absent then some (key, value) else none
    | _ => none

private def keptObject (keys : List String) (source : Data) (children : List (String × Data)) : Data :=
  let authored := match source with
    | .object fields => fields.toList
    | _ => []
  let order := Shape.distinctInOrder (keys ++ authored.map Prod.fst ++ children.map Prod.fst)
  let values := order.filterMap fun key =>
    let child := children.lookup key
    let value := if keys.contains key then child else child.orElse (fun _ => authored.lookup key)
    value.bind fun present => if present == .absent then none else some (key, present)
  Data.obj values

/-- Compose kept portions without admitting them into the published layout. -/
def State.heldValues (s : State) (F : Form) : List (Slot × Data) :=
  let slots := Shape.distinctInOrder (s.cells.flatMap (fun (slot, _) => lineage slot))
  let slots := slots.mergeSort (fun a b => b.depth ≤ a.depth)
  slots.foldl (fun below slot =>
    let cell := s.cell slot
    let source := s.rawOwn slot (cell.map Cell.forReading)
    let children := directProperties below slot
    let keys := knownKeys F s slot
    let object := fun _ : Unit => keptObject keys source children
    let value := if s.holdsTerminal slot || F.terminalByDeclaration (s.patternOf F slot) then source else match cell.map Cell.content with
      | some (.array ids) => Data.arr (ids.map fun id =>
        (below.lookup (.item slot id)).getD (s.rawItem (.item slot id)))
      | some .object => object ()
      | _ =>
        if !children.isEmpty && (source == .absent ||
          ((s.heldKinds F slot).contains .object && (convert (s.heldKinds F slot) source).isNone))
        then object () else source
    (slot, value) :: below) []

/-- A branch object's own source includes its opaque keys, plus its presence. -/
def State.nodeSource (s : State) (F : Form) (p : Place) : Reading :=
  if p.output.terminal then (s.rawOwn p.slot ((s.cell p.slot).map Cell.forReading)).reading else
  (s.cell p.slot).bind fun cell => match cell.content with
    | .scalar value => value
    | .array _ => (s.heldValues F).lookup p.slot
    | .object =>
      let keys := knownKeys F s p.slot
      match s.rawOwn p.slot (some cell.forReading) with
      | .object fields => some (Data.obj (fields.toList.filter fun (key, _) => !keys.contains key))
      | _ => some (Data.obj [])

structure InactiveValue where
  address : List AddressStep
  value : Data
  deriving DecidableEq, Repr

private def State.declarationAddress (s : State) (F : Form) : Slot → List (Nat × Nat)
  | .root => []
  | .prop owner key =>
    let pattern := s.patternOf F (.prop owner key)
    let index := F.declarations.findIdx (fun d => d.matches pattern && d.admitsPlace)
    s.declarationAddress F owner ++ [(0, index)]
  | .item owner number => s.declarationAddress F owner ++ [(1, (s.members owner).idxOf number)]
  | .vacant owner index => s.declarationAddress F owner ++ [(1, index)]

/-- Each outermost inactive declared address owns the whole portion kept there. -/
def State.inactiveValues (s : State) (F : Form) (owner : Slot) : List InactiveValue :=
  let kept := s.heldValues F
  let hidden := kept.filter fun (slot, value) =>
    slot != owner && slot.isWithin owner && value != .absent &&
      !s.live.any (·.slot == slot) &&
      (F.declarations.any fun d => d.matches (s.patternOf F slot) && d.admitsPlace)
  let outermost := hidden.filter fun (slot, _) =>
    !hidden.any (fun (parent, _) => parent != slot && slot.isWithin parent)
  let ordered := outermost.mergeSort (fun a b =>
    compareRankVector (s.declarationAddress F a.1) (s.declarationAddress F b.1) != .gt)
  ordered.map fun (slot, value) => ⟨slotAddress s.members slot, value⟩

end AutomatonModel.Engine
