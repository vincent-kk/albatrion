import AutomatonModel.Engine.HeldValues

namespace AutomatonModel.Engine
open Shape (Slot)

mutual
def Tree.containsCycle : Tree → Bool
  | .cyclic => true
  | .leaf _ => false
  | .obj fields => Tree.fieldsContainCycle fields
  | .arr items => Tree.itemsContainCycle items
def Tree.fieldsContainCycle : List (String × Tree) → Bool
  | [] => false
  | (_, value) :: rest => value.containsCycle || Tree.fieldsContainCycle rest
def Tree.itemsContainCycle : List Tree → Bool
  | [] => false
  | value :: rest => value.containsCycle || Tree.itemsContainCycle rest
end

mutual
theorem Data.tree_acyclic (data : Data) : data.toTree.containsCycle = false := by
  cases data with
  | object fields => exact ObjectData.treeFields_acyclic fields
  | array items => exact ArrayData.treeItems_acyclic items
  | absent | null | num | str | bool | «opaque» => rfl

theorem ObjectData.treeFields_acyclic (fields : ObjectData) :
    Tree.fieldsContainCycle fields.toTreeFields = false := by
  cases fields with
  | nil => rfl
  | cons key child rest =>
    simp only [ObjectData.toTreeFields, Tree.fieldsContainCycle, Data.tree_acyclic child,
      ObjectData.treeFields_acyclic rest, Bool.false_or]

theorem ArrayData.treeItems_acyclic (items : ArrayData) :
    Tree.itemsContainCycle items.toTreeItems = false := by
  cases items with
  | nil => rfl
  | cons child rest =>
    simp only [ArrayData.toTreeItems, Tree.itemsContainCycle, Data.tree_acyclic child,
      ArrayData.treeItems_acyclic rest, Bool.false_or]
end

mutual
/-- Values supplied through a leaf use the same owned structure as authored object and array trees. -/
def Tree.normalized : Tree → Tree
  | .leaf (some value) => value.toTree
  | .leaf none => .leaf none
  | .obj fields => .obj (Tree.normalizedFields fields)
  | .arr items => .arr (Tree.normalizedItems items)
  | .cyclic => .cyclic
def Tree.normalizedFields : List (String × Tree) → List (String × Tree)
  | [] => []
  | (key, child) :: rest => (key, child.normalized) :: Tree.normalizedFields rest
def Tree.normalizedItems : List Tree → List Tree
  | [] => []
  | child :: rest => child.normalized :: Tree.normalizedItems rest
end

def objectEntries : Data → List (String × Data)
  | .object object => object.toList
  | _ => []

private def setProperty (key : String) (value : Data) : List (String × Data) → List (String × Data)
  | [] => if value == .absent then [] else [(key, value)]
  | (name, old) :: rest =>
    if name == key then
      if value == .absent then rest else (key, value) :: rest
    else (name, old) :: setProperty key value rest

private def setIndex (index : Nat) (value : Data) (items : List Data) : List Data :=
  if index < items.length then items.set index value
  else items ++ List.replicate (index - items.length) .absent ++ [value]

/-- Rebase a retained payload through its typed storage address. -/
def Data.writeAt (new : Data) : List AddressStep → Data → Data
  | [], _ => new
  | .property key :: rest, source =>
    let fields := objectEntries source
    let child := new.writeAt rest ((fields.lookup key).getD .absent)
    Data.obj (setProperty key child fields)
  | .index index :: rest, source =>
    let items := match source with | .array values => values.toList | _ => []
    let child := new.writeAt rest (items[index]?.getD .absent)
    Data.arr (setIndex index child items)

private def refreshesPayload (content : Content) : Bool :=
  content == .object

/-- Raw branch objects retain undeclared keys alongside their child sources. -/
def State.refreshContainerPayloads (s : State) (target : Slot) (written : Data)
    (prepacked : List PackedSource := []) : State :=
  ((lineage target).drop 1).reverse.foldl (fun work owner =>
    match work.cell owner with
    | some cell =>
      if refreshesPayload cell.content then
        let below := (slotAddress work.members target).drop owner.depth
        let source := (prepacked.find? (·.slot == owner)).map (·.value) |>.getD
          (work.rawOwn owner (some cell.forReading))
        let payload := written.writeAt below source
        { work with rawSources := ⟨(cell.cause, cell.wave), owner, payload⟩ :: work.rawSources }
      else work
    | none => work) s

theorem State.refreshContainerPayloads_frame (s : State) (target : Slot) (written : Data)
    (prepacked : List PackedSource := []) :
    { s.refreshContainerPayloads target written prepacked with rawSources := s.rawSources } = s := by
  unfold State.refreshContainerPayloads
  generalize ((lineage target).drop 1).reverse = owners
  induction owners generalizing s with
  | nil => rfl
  | cons owner rest ih =>
    simp only [List.foldl_cons]
    cases own : s.cell owner with
    | none => simpa only [own] using ih s
    | some cell =>
      cases object : refreshesPayload cell.content with
      | false => simpa only [own, object, Bool.false_eq_true, ite_false] using ih s
      | true =>
        let below := (slotAddress s.members target).drop owner.depth
        let source := (prepacked.find? (·.slot == owner)).map (·.value) |>.getD
          (s.rawOwn owner (some cell.forReading))
        let payload := written.writeAt below source
        let after := { s with rawSources := ⟨(cell.cause, cell.wave), owner, payload⟩ :: s.rawSources }
        have restored := congrArg (fun view : State => { view with rawSources := s.rawSources }) (ih after)
        simpa only [own, object, ite_true, after, below, payload, source] using restored

def State.arrayPayload (s : State) (array : Slot) (before : State := s) : Data :=
  let old := before.rawOwn array ((before.cell array).map Cell.forReading)
  let previous := before.members array
  Data.arr ((s.members array).map fun number =>
    let slot := Slot.item array number
    match s.cell slot with
    | some cell => s.rawOwn slot (some cell.forReading)
    | none =>
      if before.holdsTerminal array && previous.contains number then
        (old.at [.index (previous.idxOf number)]).getD .absent
      else s.rawItem slot)

def State.declaresAt (s : State) (F : Form) (slot : Slot) : Bool :=
  (s.dataOwner F slot).all (· == slot) &&
  let pattern := s.patternOf F slot
  F.declarations.any fun d => d.matches pattern && d.admitsPlace

private def State.rawSplitAt (s : State) (F : Form) : Slot → Data
  | .root => s.rawOwn .root ((s.cell .root).map Cell.forReading)
  | .prop parent key =>
    let slot := Slot.prop parent key
    if s.declaresAt F slot then s.rawOwn slot ((s.cell slot).map Cell.forReading)
    else ((s.rawSplitAt F parent).at [.property key]).getD .absent
  | .item parent id => s.rawItem (.item parent id)
  | .vacant _ _ => .absent

def State.rawBranchAt (s : State) (F : Form) (slot : Slot) : Data :=
  match s.dataOwner F slot with
  | some owner =>
    let own := s.rawOwn owner ((s.cell owner).map Cell.forReading)
    let path := (slotAddress s.members slot).drop owner.depth
    (own.at path).getD .absent
  | none => s.rawSplitAt F slot

def State.pausedItem (s : State) (F : Form) (slot : Slot) : Bool :=
  match slot with
  | .item _ _ => s.hasMembership slot && s.declaresAt F slot && !s.live.any (·.slot == slot)
  | _ => false

def State.underPausedItem (s : State) (F : Form) (target slot : Slot) : Bool :=
  (lineage slot).any fun item => item != target && item.isWithin target && s.pausedItem F item

mutual
/-- Source comparison ignores claim dates and object order. Whole omissions spare hidden declarations. -/
def Tree.agreesWithSource (s : State) (F : Form) (slot : Slot) : Tree → Bool
  | .leaf value => (s.cell slot).any (fun old => match old.content with
      | .scalar held => (held.map Data.forExpression) == (value.map Data.forExpression)
      | _ => false)
  | .cyclic => false
  | .obj fields =>
    let names := (fields.filter (! ·.2.isOmitted)).map Prod.fst
    let keys := knownKeys F s slot
    let old := s.cell slot
    old.any (·.content == .object) &&
      (objectEntries (s.rawOwn slot (old.map Cell.forReading))).all (fun (key, _) =>
        names.contains key || (keys.contains key && !s.live.any (·.slot == .prop slot key))) &&
      s.live.all (fun p => match p.slot with
        | .prop owner key => owner != slot || names.contains key || (s.cell p.slot).isNone
        | _ => true) &&
      Tree.fieldsAgree s F slot fields
  | .arr items =>
    (s.cell slot).any (fun c => match c.content with | .array _ => true | _ => false) && Tree.itemsAgree s F slot (s.members slot) items
def Tree.fieldsAgree (s : State) (F : Form) (owner : Slot) :
    List (String × Tree) → Bool
  | [] => true
  | (key, child) :: rest =>
    let slot := Slot.prop owner key
    let same := if s.holdsTerminal slot then
        (s.rawBranchAt F slot).forExpression == child.data.forExpression
      else if (knownKeys F s owner).contains key then child.agreesWithSource s F slot
      else
        let old := s.rawOwn owner ((s.cell owner).map Cell.forReading)
        ((objectEntries old).lookup key).any fun value => value.forExpression == child.data.forExpression
    (child.isOmitted || same) && Tree.fieldsAgree s F owner rest
def Tree.itemsAgree (s : State) (F : Form) (owner : Slot) :
    List Nat → List Tree → Bool
  | [], [] => true
  | id :: ids, item :: rest =>
    let slot := Slot.item owner id
    let same := if s.holdsTerminal slot then
        (s.rawBranchAt F slot).forExpression == item.data.forExpression
      else if s.declaresAt F slot then item.agreesWithSource s F slot
      else (s.rawItem slot).forExpression == item.data.forExpression
    same && Tree.itemsAgree s F owner ids rest
  | _, _ => false
end

/-- Every edge to a stored portion must agree with the source held by its owner. -/
def State.reachesSource (s : State) (F : Form) : Slot → Bool
  | .root => true
  | .prop owner _ =>
    s.reachesSource F owner && match s.rawBranchAt F owner with
      | .object _ => true
      | _ => false
  | .item owner number => s.reachesSource F owner && (s.members owner).contains number
  | .vacant _ _ => false

def State.sameWholeSource (s : State) (F : Form) (slot : Slot) (tree : Tree) : Bool :=
  let tree := tree.normalized
  if (s.dataOwner F slot).isSome then
    (s.rawBranchAt F slot).forExpression == tree.data.forExpression
  else if !s.reachesSource F slot then tree.isOmitted
  else if tree.isOmitted then s.rawBranchAt F slot == .absent
  else if s.declaresAt F slot then tree.agreesWithSource s F slot
  else (s.rawBranchAt F slot).forExpression == tree.data.forExpression

mutual
/-- Merge a terminal patch as data at its own address. An absent entry removes its key. -/
def Tree.mergeData (patch : Tree) (source : Data) : Data :=
  match patch with
  | .obj fields => Data.obj (Tree.mergeDataFields fields (objectEntries source))
  | value => value.data
def Tree.mergeDataFields (fields : List (String × Tree)) (source : List (String × Data)) :
    List (String × Data) :=
  match fields with
  | [] => source
  | (key, child) :: rest =>
    let value := child.mergeData ((source.lookup key).getD .absent)
    Tree.mergeDataFields rest (setProperty key value source)
end

mutual
/-- A merge crossing into a terminal supplies one merged value for that place. -/
def Tree.mergePatch (patch : Tree) (s : State) (F : Form) (slot : Slot) : Tree :=
  match patch with
  | .obj fields =>
    if (s.dataOwner F slot).any (· == slot) then .leaf (some (patch.mergeData (s.rawBranchAt F slot)))
    else .obj (Tree.mergePatchFields fields s F slot)
  | other => other
def Tree.mergePatchFields (fields : List (String × Tree)) (s : State) (F : Form) (slot : Slot) :
    List (String × Tree) :=
  match fields with
  | [] => []
  | (key, child) :: rest =>
    (key, child.mergePatch s F (.prop slot key)) :: Tree.mergePatchFields rest s F slot
end

inductive MergePart where
  | ensureObject (slot : Slot)
  | replace (slot : Slot) (tree : Tree)

mutual
/-- Object patches descend through named keys. Every other patch replaces at its address. -/
def Tree.mergeParts (slot : Slot) : Tree → List MergePart
  | .obj fields => .ensureObject slot :: Tree.mergeFields slot fields
  | replacement => [.replace slot replacement]
def Tree.mergeFields (slot : Slot) : List (String × Tree) → List MergePart
  | [] => []
  | (key, child) :: rest => child.mergeParts (.prop slot key) ++ Tree.mergeFields slot rest
end

end AutomatonModel.Engine
