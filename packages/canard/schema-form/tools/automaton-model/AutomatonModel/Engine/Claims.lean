import AutomatonModel.Engine.Binding
import AutomatonModel.Engine.Validity

namespace AutomatonModel.Engine
open Shape (Slot)

/-- Causes come from inputs. Waves order writes carrying the same input's cause. -/
def Cell.admits (old : Cell) (cause wave : Nat) : Bool :=
  cause > old.cause || (cause == old.cause && wave ≥ old.wave)

/-- Install one source before closing its descendants or installing a supplied subtree. -/
def State.claim (s : State) (slot : Slot) (content : Content) (cause wave : Nat) : State :=
  match s.cell slot with
  | none => { s with cells := s.cells ++ [(slot, ⟨content, cause, wave, none⟩)] }
  | some old =>
    if old.admits cause wave then
      let kind := if old.content == content then old.kind else none
      { s with cells := s.cells.map fun entry =>
          if entry.1 == slot then (slot, ⟨content, cause, wave, kind⟩) else entry }
    else s

/-- Batch installation uses one stamp. The enclosing operation decides which effect ends ownership. -/
def State.install (s : State) (claims : List (Slot × Content)) (cause wave : Nat) : State :=
  claims.foldl (fun working (slot, content) => working.claim slot content cause wave) s

/-- A named child supplies the object edge from its owner, even when that owner read as a misfit. -/
def objectOwners : Slot → List Slot
  | .root => []
  | .prop owner _ => objectOwners owner ++ [owner]
  | .item owner _ | .vacant owner _ => objectOwners owner

def State.objectClaims (s : State) (slot : Slot) : List (Slot × Content) :=
  ((objectOwners slot).filter fun owner => (s.cell owner).map Cell.content != some .object).map
    (·, .object)

/-- Allocate a vacant position only if its array accepts the extension. -/
def State.fill (s : State) (slot : Slot) (cause wave : Nat) : Option (State × Slot) := match slot with
  | .vacant array index =>
    let members := s.members array
    match members[index]? with
    | some number => some (s, .item array number)
    | none =>
      if (s.cell array).any (fun old => !(old.admits cause wave)) then none else
      let added := List.range' s.nextItem (index + 1 - members.length)
      let next := s.nextItem + added.length
      let grown := ({ s with nextItem := next } : State).claim array (.array (members ++ added)) cause wave
      let filled := grown.install (added.map fun k => (.item array k, .scalar none)) cause wave
      some (filled, .item array (next - 1))
  | other => some (s, other)

/-- Resolve any vacant positions from the root down so a write can reach a fixed-prefix child. -/
def State.materialize (s : State) (cause wave : Nat) : Slot → Option (State × Slot)
  | .root => some (s, .root)
  | .prop parent key => (s.materialize cause wave parent).map fun (filled, owner) => (filled, .prop owner key)
  | .item parent number => (s.materialize cause wave parent).map fun (filled, owner) => (filled, .item owner number)
  | .vacant parent index => (s.materialize cause wave parent).bind fun (filled, owner) =>
    filled.fill (.vacant owner index) cause wave

/--
Position changes release the selected holder type while preserving the item's source and identity.
-/
def State.release (before after : State) (F : Form) (array : Slot) : State :=
  let moved := (after.members array).filter fun k =>
    (before.members array).contains k &&
      before.patternOf F (.item array k) != after.patternOf F (.item array k)
  let isMoved := fun slot => moved.any (fun k => slot.isWithin (.item array k))
  { after with
    cells := after.cells.map fun (slot, c) =>
      if isMoved slot then (slot, { c with kind := none }) else (slot, c)
    lifetimes := after.lifetimes.filter (!isMoved ·.slot)
    memos := after.memos.filter (!isMoved ·.slot)
    gates := after.gates.filter (!isMoved ·.slot)
    reactions := after.reactions.filter (!isMoved ·.slot) }

/-- End everything at or below a slot, hidden values included. -/
def State.drop (s : State) (target : Slot) : State :=
  { s with
    cells := s.cells.filter fun e => !e.1.isWithin target
    rawSources := s.rawSources.filter (!·.slot.isWithin target)
    packedSources := s.packedSources.filter (!·.slot.isWithin target)
    lifetimes := s.lifetimes.filter fun p => !p.slot.isWithin target
    seeds := s.seeds.filter fun slot => !slot.isWithin target
    memos := s.memos.filter fun m => !m.slot.isWithin target
    gates := s.gates.filter fun m => !m.slot.isWithin target
    reactions := s.reactions.filter fun m => !m.slot.isWithin target
    live := s.live.filter fun p => !p.slot.isWithin target }

/-- Undefined object entries have the same omission semantics as an unlisted property. -/
def Tree.isOmitted : Tree → Bool
  | .leaf none => true
  | _ => false

mutual
/-- A whole array write addresses existing positions, allocating identities only for its extension. -/
def Tree.claimsWithin (members : Slot → List Nat) (slot : Slot) (next : Nat) :
    Tree → List (Slot × Content) × Nat
  | .leaf value => ([(slot, .scalar value)], next)
  | .cyclic => ([], next)
  | .obj entries =>
    let (below, next) := Tree.entryClaims members slot next entries
    ((slot, .object) :: below, next)
  | .arr items =>
    let (below, next, order) := Tree.itemClaims members slot next items (members slot)
    ((slot, .array order) :: below, next)
def Tree.entryClaims (members : Slot → List Nat) (slot : Slot) (next : Nat) :
    List (String × Tree) → List (Slot × Content) × Nat
  | [] => ([], next)
  | (key, tree) :: rest =>
    if tree.isOmitted then Tree.entryClaims members slot next rest else
    let (first, next) := tree.claimsWithin members (.prop slot key) next
    let (others, next) := Tree.entryClaims members slot next rest
    (first ++ others, next)
def Tree.itemClaims (members : Slot → List Nat) (slot : Slot) (next : Nat) :
    List Tree → List Nat → List (Slot × Content) × Nat × List Nat
  | [], _ => ([], next, [])
  | tree :: rest, prior =>
    let number := prior.headD next
    let reserved := if prior.isEmpty then next + 1 else next
    let (first, after) := tree.claimsWithin members (.item slot number) reserved
    let (others, last, order) := Tree.itemClaims members slot after rest prior.tail
    (first ++ others, last, number :: order)
end

def Tree.claims (slot : Slot) (next : Nat) (tree : Tree) : List (Slot × Content) × Nat :=
  tree.claimsWithin (fun _ => []) slot next

mutual
def Tree.data : Tree → Data
  | .leaf value => value.getD .absent
  | .cyclic => .absent
  | .obj entries => .object (Tree.fieldsData entries)
  | .arr items => .array (Tree.itemsData items)
def Tree.fieldsData : List (String × Tree) → ObjectData
  | [] => .nil
  | (key, value) :: rest =>
    if value.isOmitted then Tree.fieldsData rest
    else .cons key value.data (Tree.fieldsData rest)
def Tree.itemsData : List Tree → ArrayData
  | [] => .nil
  | item :: rest => .cons item.data (Tree.itemsData rest)
end

mutual
/-- Convert published data into a supplied tree. Array absence occupies its own position. -/
def Data.toTree : Data → Tree
  | .absent => .leaf none
  | .object fields => .obj fields.toTreeFields
  | .array items => .arr items.toTreeItems
  | value => .leaf (some value)
def ObjectData.toTreeFields : ObjectData → List (String × Tree)
  | .nil => []
  | .cons key child rest => (key, child.toTree) :: rest.toTreeFields
def ArrayData.toTreeItems : ArrayData → List Tree
  | .nil => []
  | .cons child rest => child.toTree :: rest.toTreeItems
end

mutual
def Tree.rawRecords (s : State) (slot : Slot) : Tree → List RawSource
  | .cyclic => []
  | .leaf value =>
    if let some cell := s.cell slot then [⟨(cell.cause, cell.wave), slot, value.getD .absent⟩] else []
  | .obj fields =>
    let below := Tree.propertyRecords s slot fields
    if let some cell := s.cell slot then ⟨(cell.cause, cell.wave), slot, .object (Tree.fieldsData fields)⟩ :: below
    else below
  | .arr items =>
    let numbers := s.members slot
    let below := Tree.memberRecords s slot numbers items
    if let some cell := s.cell slot then ⟨(cell.cause, cell.wave), slot, .array (Tree.itemsData items)⟩ :: below
    else below
def Tree.propertyRecords (s : State) (slot : Slot) : List (String × Tree) → List RawSource
  | [] => []
  | (key, child) :: rest =>
    (if child.isOmitted then [] else child.rawRecords s (.prop slot key)) ++ Tree.propertyRecords s slot rest
def Tree.memberRecords (s : State) (slot : Slot) : List Nat → List Tree → List RawSource
  | id :: ids, item :: items => item.rawRecords s (.item slot id) ++ Tree.memberRecords s slot ids items
  | _, _ => []
end

def State.captureRaw (s : State) (slot : Slot) (tree : Tree) : State :=
  { s with rawSources := tree.rawRecords s slot ++ s.rawSources }

end AutomatonModel.Engine
