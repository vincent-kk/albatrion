import AutomatonModel.Engine.Places

namespace AutomatonModel.Engine
open Shape (Slot)

def Data.at : Data → List AddressStep → Reading
  | value, [] => value.reading
  | .object fields, .property key :: rest =>
    (fields.toList.lookup key).bind (·.at rest)
  | .array fields, .index index :: rest =>
    fields.toList[index]?.bind (·.at rest)
  | _, _ :: _ => none

def Data.lengthReading : Data → Reading
  | .array fields => some (.num fields.toList.length)
  | _ => none

def Place.placeholderKind (p : Place) (index : Nat) : Option Kind :=
  (p.output.itemTemplates.find? fun (step, _, start) =>
    match step with
    | .position fixed => fixed == index
    | .item => start ≤ index
    | _ => false).map (·.2.1)

def Kind.placeholder : Kind → Data
  | .object => .object .nil
  | .array => .array .nil
  | _ => .null

def Place.omitsValue (p : Place) (value : Data) : Bool :=
  p.slot != .root && p.output.options.omitEmpty.getD true && value.isEmpty

def Place.omit (p : Place) (value : Data) : Data :=
  if p.omitsValue value then .absent else value

def reorderProperties (order : List String) (fields : List (String × Data)) : List (String × Data) :=
  (order.eraseDups.filterMap fun name => (fields.lookup name).map (name, ·)) ++
    fields.filter (fun (name, _) => !order.contains name)

structure ReadCell where
  content : Content
  cause : Nat
  wave : Nat
  deriving DecidableEq, Repr

def Cell.forReading (cell : Cell) : ReadCell := ⟨cell.content, cell.cause, cell.wave⟩

def State.readCell (s : State) (overlay : SourceOverlay) (p : Place) : Option ReadCell :=
  (s.selectedCell overlay p.slot p.lineage).map Cell.forReading

def RawSource.atStamp (slot : Slot) (stamp : Nat × Nat) (raw : RawSource) : Bool :=
  raw.slot == slot && raw.stamp == stamp

def State.rawOwn (s : State) (slot : Slot) (cell : Option ReadCell) : Data :=
  let stamp := (cell.map fun c => (c.cause, c.wave)).getD (0, 0)
  let atStamp := RawSource.atStamp slot stamp
  let packed := s.packedSources.find? fun source => atStamp source.toRawSource
  let retained := packed.filter fun source => s.rawSources.countP atStamp ≤ source.revisions
  match retained, cell with
  | some source, _ => source.value
  | none, none => .absent
  | none, some entry => match entry.content with
    | .scalar value => value.getD .absent
    | .object | .array _ =>
      ((s.rawSources.find? atStamp).map (·.value)).getD entry.content.emptyPayload

def State.withPacks (s : State) (overlay : SourceOverlay) : State :=
  let saved := if overlay.endedPacks.isEmpty then s.packedSources
    else s.packedSources.filter (!overlay.endedPacks.contains ·.slot)
  { s with packedSources := overlay.packs ++ saved }

@[simp] theorem State.withPacks_empty (s : State) : s.withPacks {} = s := by
  cases s
  rfl

def State.rawItem (s : State) (slot : Slot) : Data :=
  ((s.rawSources.find? (·.slot == slot)).map (·.value)).getD .absent

def State.localSource (s : State) (overlay : SourceOverlay) (p : Place) : Data :=
  let cell := s.readCell overlay p
  if p.output.terminal then (s.withPacks overlay).rawOwn p.slot cell
  else (cell.map (·.content.emptyPayload)).getD .absent

def State.acceptsSource (s : State) (p : Place) (overlay : SourceOverlay := {}) : Bool :=
  (convert p.accepted (s.localSource overlay p)).isSome

def State.isMisfit (s : State) (p : Place) (overlay : SourceOverlay := {}) : Bool :=
  let source := s.localSource overlay p
  s.live.any (·.slot == p.slot) && source != .absent &&
    !p.isEmptyItem source && (convert p.accepted source).isNone

structure Composed where
  value : Data
  kind : Kind
  deriving DecidableEq, Repr

def objectFields (own : Data) (keys : List String) (contents : List (Slot × Composed))
    (slot : Slot) : List (String × Data) :=
  let declared := keys.filterMap fun key =>
    match (contents.lookup (.prop slot key)).map (fun child : Composed => child.value) with
    | some Data.absent | none => none
    | some value => some (key, value)
  let extras := match own with
    | .object fields => fields.toList.filter (fun (key, value) => !(keys.contains key) && value != .absent)
    | _ => []
  declared ++ extras

def Place.memberValue (p : Place) (index : Nat) (actual : Option Composed) (raw : Data) : Data :=
  match actual with
  | some child => if child.value == .absent then child.kind.placeholder else child.value
  | none =>
    match p.placeholderKind index with
    | some kind => kind.placeholder
    | none => raw

def arrayValues (p : Place) (rawOwn : Data) (members : List Nat)
    (rawItem : Slot → Data) (contents : List (Slot × Composed)) : List Data :=
  let supplied := match rawOwn with
    | .array values => values.toList
    | _ => []
  if members.isEmpty then supplied
  else members.zipIdx.map fun (number, index) =>
    let item := Slot.item p.slot number
    p.memberValue index (contents.lookup item) (rawItem item)

def installedMembers : Option Content → List Nat
  | some (.array members) => members
  | _ => []

def Place.publishedArray (p : Place) (items : List Data) : Data :=
  Data.arr (if p.output.options.omitTrailingEmpty.getD false then Data.trimTrailing items else items)

/-- A branch's stored shape controls its extent; admitted children supply its published values. -/
def composePlace (p : Place) (cell : Option ReadCell) (rawOwn : Data)
    (rawItem : Slot → Data) (contents : List (Slot × Composed)) : Data :=
  let accepted := cell.bind (fun c => convert p.accepted c.content.emptyPayload)
  let layout := p.layout (cell.map ReadCell.content)
  let raw := if (convert p.accepted rawOwn).isSome then rawOwn else .absent
  let localValue := fun _ : Unit => match accepted with
    | some value => if p.isEmptyItem value then .absent else value
    | none => .absent
  let value := if p.output.terminal then
    if p.isEmptyItem rawOwn then .absent else (convert p.accepted rawOwn).getD .absent
    else match layout with
    | .object =>
      Data.obj (reorderProperties (p.output.options.propertyOrder.getD [])
        (objectFields raw p.output.objectKeys contents p.slot))
    | .array =>
      let members := installedMembers (cell.map ReadCell.content)
      p.publishedArray (arrayValues p raw members rawItem contents)
    | _ => localValue ()
  p.omit value

def foldSources (compose : Place → Option ReadCell → Data → (Slot → Data) → List (Slot × Composed) → Data)
    (places : List Place) (cell : Place → Option ReadCell)
    (rawOwn : Slot → Option ReadCell → Data) (rawItem : Slot → Data) : List (Slot × Composed) :=
  places.foldr (fun p children =>
    let source := cell p
    (p.slot, ⟨compose p source (rawOwn p.slot source) rawItem children, Kind.nodeType p.accepted⟩) :: children) []

def composedValues (contents : List (Slot × Composed)) : List (Slot × Data) :=
  contents.map fun (slot, value) => (slot, value.value)

def outputCells (places : List Place) (cell : Place → Option ReadCell)
    (rawOwn : Slot → Option ReadCell → Data) (rawItem : Slot → Data) : List (Slot × Data) :=
  composedValues (foldSources composePlace places cell rawOwn rawItem)

private def candidateObjectFields (p : Place) (own : Data) (contents : List (Slot × Composed)) :
    List (String × Data) :=
  let supplied := match own with
    | .object fields => fields.toList
    | _ => []
  let keys := Shape.distinctInOrder (p.output.objectKeys ++ supplied.map Prod.fst)
  keys.filterMap fun key =>
    let current := (contents.lookup (.prop p.slot key)).map (·.value)
    (current.orElse (fun _ => supplied.lookup key)).bind fun value =>
      if value == .absent then none else some (key, value)

private def composeCandidate (p : Place) (cell : Option ReadCell) (own : Data)
    (rawItem : Slot → Data) (contents : List (Slot × Composed)) : Data :=
  if p.output.terminal then own else match cell.map ReadCell.content with
  | some .object => Data.obj (candidateObjectFields p own contents)
  | some (.array ids) =>
    Data.arr (ids.map fun id =>
      let slot := Slot.item p.slot id
      ((contents.lookup slot).map (·.value)).getD (rawItem slot))
  | some (.scalar _) => own
  | none =>
    let fields := candidateObjectFields p .absent contents
    if fields.isEmpty then .absent else Data.obj fields

/-- Host tests read candidate sources before type acceptance, omission and placeholders. -/
def State.hostSources (s : State) (places : List Place) (overlay : SourceOverlay) : List (Slot × Data) :=
  let data := s.withPacks overlay
  composedValues (foldSources composeCandidate places (s.readCell overlay) data.rawOwn data.rawItem)

def State.outputs (s : State) (places : List Place) (overlay : SourceOverlay := {}) : List (Slot × Data) :=
  let data := s.withPacks overlay
  outputCells places (s.readCell overlay) data.rawOwn data.rawItem

def State.out (s : State) : Data :=
  (s.outputs s.live |>.lookup .root).getD .absent

def slotAddress (members : Slot → List Nat) : Slot → List AddressStep
  | .root => []
  | .prop owner key => slotAddress members owner ++ [.property key]
  | .item owner number => slotAddress members owner ++ [.index ((members owner).idxOf number)]
  | .vacant owner index => slotAddress members owner ++ [.index index]

def State.outputAddress (s : State) (places : List Place) (overlay : SourceOverlay) (slot : Slot) :
    List AddressStep :=
  slotAddress (fun owner => match places.find? (·.slot == owner) with
    | none => []
    | some p => s.selectedMembers overlay owner p.lineage) slot

def State.publishedFrom (s : State) (places : List Place) (overlay : SourceOverlay) : Data :=
  (s.outputs places overlay |>.lookup .root).getD .absent

def State.readAtOutput (s : State) (places : List Place) (overlay : SourceOverlay) (published : Data)
    (base : Slot) (up : Nat) (path : List AddressStep) : Reading :=
  (published.at (s.outputAddress places overlay (climb up base) ++ path)).map Data.forExpression

def State.readPublished (s : State) (places : List Place) (base : Slot)
    (up : Nat) (path : List AddressStep) (overlay : SourceOverlay) : Reading :=
  s.readAtOutput places overlay (s.publishedFrom places overlay) base up path

def readStored (s : State) (places : List Place) (slot : Slot) (overlay : SourceOverlay) : Reading :=
  (places.find? (·.slot == slot)).bind fun p =>
    let source := s.readCell overlay p
    let raw := if p.output.terminal then (s.withPacks overlay).rawOwn slot source
      else match source.map ReadCell.content with
      | some (.array _) => (s.hostSources places overlay).lookup slot |>.getD .absent
      | _ => (s.withPacks overlay).rawOwn slot source
    raw.forExpression.reading

private def suffixes (edge : Step) (paths : List (List (Step × Nat))) : List (List (Step × Nat)) :=
  paths.filterMap fun path => match path with
    | [] => none
    | (head, start) :: rest =>
      let matchesEdge := head == edge || (head == .item && (match edge with
        | .position index => start ≤ index
        | _ => false))
      if matchesEdge then some rest else none

mutual
def Data.withoutDerived (paths : List (List (Step × Nat))) (value : Data) : Data :=
  if paths.contains [] then .absent else
    match value with
    | .object entries => .object (ObjectData.withoutDerived paths entries)
    | .array items => .array (ArrayData.withoutDerived paths 0 items)
    | atom => atom
def ObjectData.withoutDerived (paths : List (List (Step × Nat))) : ObjectData → ObjectData
  | .nil => .nil
  | .cons key child rest =>
    let value := child.withoutDerived (suffixes (.name key) paths)
    let kept := rest.withoutDerived paths
    if value == .absent then kept else .cons key value kept
def ArrayData.withoutDerived (paths : List (List (Step × Nat))) (index : Nat) : ArrayData → ArrayData
  | .nil => .nil
  | .cons child rest =>
    .cons (child.withoutDerived (suffixes (.position index) paths)) (rest.withoutDerived paths (index + 1))
end

def readHost (s : State) (places : List Place) (slot : Slot) (overlay : SourceOverlay) : Reading :=
  (places.find? (·.slot == slot)).bind fun p =>
    ((s.hostSources places overlay |>.lookup slot |>.getD .absent).withoutDerived
      p.output.derivedBelow).forExpression.reading

/-- A layer can reuse its published value for every reader at that exact snapshot. -/
def State.readUsing (s : State) (places : List Place) (overlay : SourceOverlay) (published : Data) : Slot → Ref → Reading :=
  let read := s.readAtOutput places overlay published
  fun base ref => match ref with
  | .value up path => read base up (path.map .property)
  | .atValue up path => read base up path
  | .typeValue up path =>
    if s.outputAddress places overlay base == s.outputAddress places overlay (climb up base) ++ path then
      readStored s places base overlay
    else read base up path
  | .stored up path => readStored s places (descend (climb up base) path) overlay
  | .hostSource => readHost s places base overlay
  | .count up path => (read base up (path.map .property)).bind Data.lengthReading
  | .atCount up path => (read base up path).bind Data.lengthReading
  | .context key => (s.context.lookup key).map Data.forExpression

def State.readSnapshot (s : State) (places : List Place) (overlay : SourceOverlay) : Slot → Ref → Reading :=
  s.readUsing places overlay (s.publishedFrom places overlay)

def State.read (s : State) (places : List Place) (base : Slot) (ref : Ref)
    (overlay : SourceOverlay := {}) : Reading :=
  s.readSnapshot places overlay base ref

end AutomatonModel.Engine
