import AutomatonModel.Engine.Facets

namespace AutomatonModel.Engine
open Shape (Slot distinctInOrder)

def ownerOf : Slot → Option Slot
  | .root => none | .prop owner _ => some owner | .item array _ | .vacant array _ => some array

def lineage : Slot → List Slot
  | .root => [.root]
  | .prop owner key => .prop owner key :: lineage owner
  | .item array number => .item array number :: lineage array
  | .vacant array index => .vacant array index :: lineage array

def climb : Nat → Slot → Slot
  | 0, slot => slot
  | n + 1, slot => climb n ((ownerOf slot).getD .root)

def descend (slot : Slot) (path : List String) : Slot := path.foldl .prop slot

def State.members (s : State) (slot : Slot) : List Nat := match (s.cell slot).map Cell.content with
  | some (.array members) => members
  | _ => []

def State.holdsTerminal (s : State) (slot : Slot) : Bool :=
  s.lifetimes.any fun old => old.slot == slot && old.terminal

def State.terminalOwner (s : State) (slot : Slot) : Option Slot :=
  if s.lifetimes.any (·.terminal) then (lineage slot).find? s.holdsTerminal else none

def Place.ownsDataBelow (p : Place) (slot : Slot) : Bool :=
  p.wholeContainer && slot != p.slot && slot.isWithin p.slot

def State.replaces (s : State) (lifetime : Lifetime) : Bool :=
  s.lifetimes.any fun previous =>
    previous.slot == lifetime.slot && previous.pattern == lifetime.pattern && previous.kind != lifetime.kind

/-- The endpoint decides whether a slot changed holder or became terminal data. -/
def Place.endsSource (p : Place) (before : State) (slot : Slot) : Bool :=
  (slot.isWithin p.slot && before.replaces p.lifetime) ||
    (p.ownsDataBelow slot && !before.holdsTerminal p.slot)

def State.replacementScope (s : State) (lineage : List Lifetime) : List Lifetime :=
  lineage.filter s.replaces

def State.wasThere (s : State) (p : Place) : Bool :=
  s.lifetimes.any (·.slot == p.slot) && (s.replacementScope p.lineage).isEmpty

/-- A replacement hides the previous source and every descendant in its lifetime. -/
def State.selectedCell (s : State) (overlay : SourceOverlay) (slot : Slot)
    (lineage : List Lifetime) : Option Cell :=
  let scope := s.replacementScope lineage
  if scope.isEmpty then s.cell slot
  else
    ((overlay.sources.find? fun source => source.slot == slot && source.scope == scope).map (·.cell)).orElse
      (fun _ => if overlay.supplied.contains slot then s.cell slot else none)

def State.selectedMembers (s : State) (overlay : SourceOverlay) (slot : Slot)
    (lineage : List Lifetime) : List Nat :=
  match (s.selectedCell overlay slot lineage).map Cell.content with
  | some (.array members) => members
  | _ => []

def Data.isMember (value : Data) (kinds : List Kind) : Bool :=
  match value with
  | .absent => false
  | .num _ => kinds.contains .number || kinds.contains .integer
  | .str _ => kinds.contains .string
  | .bool _ => kinds.contains .boolean
  | .null => kinds.contains .null
  | .object _ | .opaque .object _ | .opaque .date _ => kinds.contains .object
  | .array _ => kinds.contains .array
  | .opaque _ _ => false

private def readWholeInteger (source : String) : Option Int := do
  let n ← source.toInt?
  if (source == toString n || source == "-0") && n.natAbs ≤ 9007199254740991 then some n else none

/-- Numeric strings use the whole JSON integer spelling and its safe range. -/
def convert (kinds : List Kind) (d : Data) : Reading :=
  if d.isMember kinds then some d
  else if kinds.contains .string then match d with
    | .num i => some (.str (toString i))
    | .bool b => some (.str (if b then "true" else "false"))
    | _ => none
  else
    let number := if !(kinds.contains .number || kinds.contains .integer) then none else match d with
      | .str s => (readWholeInteger s).map .num
      | .bool b => some (.num (if b then 1 else 0))
      | _ => none
    let boolean := if !kinds.contains .boolean then none else match d with
      | .str "true" | .num 1 => some (.bool true)
      | .str "false" | .num 0 => some (.bool false)
      | _ => none
    number.or boolean

def Place.isEmptyItem (p : Place) (value : Data) : Bool :=
  let hasContainer := p.accepted.contains .object || p.accepted.contains .array
  let item := match p.slot with | .item _ _ | .vacant _ _ => true | _ => false
  item && value == .null && !p.accepted.contains .null && !hasContainer

def State.readPlace (s : State) (p : Place) (overlay : SourceOverlay := {}) : Reading :=
  match (s.selectedCell overlay p.slot p.lineage).map Cell.content with
  | some (.scalar (some data)) =>
    if p.isEmptyItem data then none else convert p.accepted data
  | _ => none

def Content.emptyPayload : Content → Data
  | .scalar value => value.getD .absent
  | .object => .object .nil
  | .array _ => .array .nil

def Place.layout (p : Place) (content : Option Content) : Kind :=
  if !p.output.authored then p.kind else
  let fallback := if p.output.objectRoute && p.accepted.contains .object then .object
    else if p.output.arrayRoute && p.accepted.contains .array then .array else .union
  match content.bind (fun source => convert p.accepted source.emptyPayload) with
  | some (.object _) => .object
  | some (.array _) => .array
  | some _ => .union
  | none => fallback

def State.layout (s : State) (overlay : SourceOverlay) (p : Place) : Kind :=
  p.layout ((s.selectedCell overlay p.slot p.lineage).map Cell.content)

def Form.itemStep (F : Form) (pattern : Pattern) (index : Nat) : Step :=
  if F.declarations.any (fun d =>
    if d.origin.isSome then
      d.pattern.length == pattern.length + 1 && d.pattern.getLast? == some (.position index) &&
        d.matchesPrefix pattern
    else d.pattern == pattern ++ [.position index]) then .position index else .item

/--
The longest authored path bounds a structural pass. Array members can multiply the instances at a
depth, but every recursive call consumes one component of an authored pattern.
-/
def Form.depth (F : Form) : Nat :=
  (F.declarations.map (·.pattern.length)).foldr max 0

/-- The depth guard never excludes a pattern that appears in the form. -/
theorem Form.declaration_le_depth (F : Form) (d : Declaration) (declared : d ∈ F.declarations) :
    d.pattern.length ≤ F.depth := by
  unfold Form.depth
  have member : d.pattern.length ∈ F.declarations.map (·.pattern.length) :=
    List.mem_map.mpr ⟨d, declared, rfl⟩
  generalize pool : F.declarations.map (·.pattern.length) = lengths at member ⊢
  clear pool declared
  induction lengths with
  | nil => simp at member
  | cons depth rest ih =>
    simp only [List.mem_cons] at member
    rcases member with equal | inside
    · rw [equal, List.foldr_cons]
      exact Nat.le_max_left _ _
    · exact Nat.le_trans (ih inside) (Nat.le_max_right _ _)

def Form.selected (F : Form) (select : Slot → Nat → Bool) (slot : Slot) (pattern : Pattern)
    (owners : List Lifetime) : Option Place :=
  let selected := F.declarations.zipIdx.filterMap fun (d, index) =>
    if d.matches pattern && select slot index then some index else none
  (F.facetedKinds slot pattern selected).map fun facets =>
    let ids := F.facetIndices selected
    let shape := F.outputShape pattern facets.1 ids
    let output := if F.closingBranches.contains slot then { shape with terminal := false } else shape
    ⟨slot, pattern, facets.1, facets.2.1, ids, owners, output⟩

def Form.branchChildren (F : Form) (s : State) (overlay : SourceOverlay) (p : Place) :
    List (Slot × Step) :=
  let slot := p.slot
  let pattern := p.pattern
  match s.layout overlay p with
  | .object =>
    let keys := distinctInOrder (F.declarations.filterMap fun d =>
      match d.pattern.drop pattern.length with
      | [.name key] => if (if d.origin.isSome then d.matchesPrefix pattern else d.pattern.take pattern.length == pattern) then some key else none
      | _ => none)
    keys.map fun key => (.prop slot key, .name key)
  | .array =>
    let members := s.selectedMembers overlay slot p.lineage
    let declared := (distinctInOrder (F.declarations.filterMap fun d =>
      match d.pattern.drop pattern.length with
      | [.position index] => if (if d.origin.isSome then d.matchesPrefix pattern else d.pattern.take pattern.length == pattern) then some index else none
      | _ => none)).filter (· ≥ members.length)
    (members.zipIdx.map fun (number, index) => (.item slot number, F.itemStep pattern index)) ++
      declared.map (fun index => (.vacant slot index, .position index))
  | _ => []

def Form.childPlaces (F : Form) (s : State) (overlay : SourceOverlay) (p : Place) :
    List (Slot × Step) :=
  if p.output.terminal then [] else F.branchChildren s overlay p

/-- The places below a slot, using the current declaration-selection registers. -/
def Form.expandWithin (F : Form) (s : State) (overlay : SourceOverlay)
    (select : Slot → Nat → Bool) : Nat → Slot → Pattern → List Lifetime → List Place
  | 0, _, _, _ => []
  | fuel + 1, slot, pattern, owners =>
    if F.depth < pattern.length then [] else
    match F.selected select slot pattern owners with
    | none => []
    | some p =>
      p :: (F.childPlaces s overlay p).flatMap fun (child, edge) =>
        F.expandWithin s overlay select fuel child (pattern ++ [edge]) p.lineage

def Form.expand (F : Form) (s : State) (select : Slot → Nat → Bool)
    (fuel : Nat) (slot : Slot) (pattern : Pattern) : List Place :=
  F.expandWithin s {} select fuel slot pattern []

def Form.select (F : Form) (s : State) (slot : Slot) (index : Nat) : Bool :=
  (F.declarations[index]?).any fun d =>
    d.active.isNone || s.gates.any fun g => g.slot == slot && g.declaration == index && g.enabled

/-- Project the layout from the current gate registers. An undecided gate is off. -/
def Form.project (F : Form) (s : State) (overlay : SourceOverlay := {}) : List Place :=
  F.expandWithin s overlay (F.select s) (F.depth + 1) .root [] []

private theorem Form.expandWithin_enough (F : Form) (s : State) (overlay : SourceOverlay)
    (select : Slot → Nat → Bool) (fuel more : Nat) (slot : Slot) (pattern : Pattern) (owners : List Lifetime)
    (enough : F.depth < pattern.length + fuel) :
    F.expandWithin s overlay select fuel slot pattern owners =
      F.expandWithin s overlay select (fuel + more) slot pattern owners := by
  induction fuel generalizing slot pattern owners with
  | zero =>
    cases more with
    | zero => rfl
    | succ more => simp [Form.expandWithin, show F.depth < pattern.length by omega]
  | succ fuel ih =>
    rw [show fuel + 1 + more = (fuel + more) + 1 by omega]
    simp only [Form.expandWithin]
    split <;> rename_i within
    · rfl
    · split
      · rfl
      · congr 1
        congr 1
        funext branch
        obtain ⟨child, edge⟩ := branch
        apply ih
        simp only [List.length_append, List.length_cons, List.length_nil]
        omega

/-- Extra fuel cannot change a pass once every authored depth is reachable. -/
theorem Form.expand_enough (F : Form) (s : State) (select : Slot → Nat → Bool)
    (fuel more : Nat) (slot : Slot) (pattern : Pattern)
    (enough : F.depth < pattern.length + fuel) :
    F.expand s select fuel slot pattern = F.expand s select (fuel + more) slot pattern :=
  F.expandWithin_enough s {} select fuel more slot pattern [] enough

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.Form.expand_enough' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Form.expand_enough

/-- info: 'AutomatonModel.Engine.Form.declaration_le_depth' depends on axioms: [propext, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Form.declaration_le_depth
