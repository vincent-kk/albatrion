import AutomatonModel.Engine.Store

namespace AutomatonModel.Engine
open Shape (Slot)

def compareRankStep (a b : Nat × Nat) : Ordering :=
  (compare a.1 b.1).then (compare a.2 b.2)

def compareRankVector : List (Nat × Nat) → List (Nat × Nat) → Ordering :=
  List.compareLex compareRankStep

def DeclarationRank.order (a b : DeclarationRank) : Ordering :=
  (compareRankVector a.vector b.vector).then (compare a.preorder b.preorder)

instance : Ord DeclarationRank where
  compare := DeclarationRank.order

def RuleKind.setting : RuleKind → Option SettingKey
  | .derived => some .derived
  | .default => some .default
  | .clear => some .departure
  | .inject _ => none

def Declaration.states (d : Declaration) (key : SettingKey) : Bool :=
  (d.origin.any (·.settings.contains key)) || d.rules.any (·.kind.setting == some key)

def Declaration.anchor (d : Declaration) : Bool := d.origin.all (·.anchor)

def Declaration.admitsPlace (d : Declaration) : Bool := d.origin.all (·.structural)

def Declaration.kinds (d : Declaration) : List Kind :=
  if d.types.isEmpty then [d.kind] else d.types

def Declaration.declaredKinds (d : Declaration) : Option (List Kind) :=
  match d.origin with
  | some origin => origin.declaredKinds
  | none => some d.kinds

def Kind.normalize (kinds : List Kind) : List Kind :=
  if kinds.contains .number then kinds.eraseDups.filter (· != .integer) else kinds.eraseDups

def Kind.nodeType (accepted : List Kind) : Kind :=
  match accepted.filter (· != .null) with
  | [] => if accepted.contains .null then .null else .union
  | [.integer] => .number
  | [kind] => kind
  | _ => .union

def Kind.intersect (first later : List Kind) : List Kind :=
  (first.filterMap fun kind =>
    if later.contains kind || (kind == .integer && later.contains .number) then some kind
    else if kind == .number && later.contains .integer then some .integer else none).eraseDups

def Declaration.matchesPrefix (d : Declaration) (target : Pattern) : Bool :=
  (target.zipIdx.all fun (step, depth) =>
    match d.pattern[depth]? with
    | none => false
    | some authored =>
      if authored == step then true else
        match authored, step, d.origin with
        | .item, .position i, some origin => (origin.itemStarts.lookup depth).getD 0 ≤ i
        | _, _, _ => false)

def Declaration.matches (d : Declaration) (pattern : Pattern) : Bool :=
  d.pattern.length == pattern.length && d.matchesPrefix pattern

/-- IDs of compiled declarations increase with rank. A maximum is independent of selection enumeration. -/
def largestSetting (selected : List Nat) (contains : Nat → Bool) : Option Nat :=
  let best := (selected.filter contains).foldl (fun best id => max best (id + 1)) 0
  if best == 0 then none else some (best - 1)

def Form.settingWinner (F : Form) (selected : List Nat) (key : SettingKey) : Option Nat :=
  largestSetting selected (fun id => (F.declarations[id]?).any (·.states key))

def Form.ruleApplies (F : Form) (selected : List Nat) (id index : Nat) (rule : Rule) : Bool :=
  selected.contains id && match rule.kind.setting, F.declarations[id]? with
  | some key, some own =>
    F.settingWinner selected key == some id &&
      !(own.rules.drop (index + 1)).any (·.kind.setting == some key)
  | _, _ => true

private def Form.outputOption (F : Form) (ids : List Nat) (key : SettingKey)
    (get : OutputOptions → Option α) : Option α :=
  (F.settingWinner ids key).bind fun id =>
    (F.declarations[id]?).bind (fun row => row.origin.bind (fun origin => get origin.output))

private def Form.childDeclarations (F : Form) (parent : Pattern) : List (Step × Kind × Nat) :=
  F.declarations.filterMap fun declaration =>
    match declaration.pattern.drop parent.length with
    | [step] =>
      if declaration.matchesPrefix parent && declaration.admitsPlace then
        some (step, declaration.kind, (declaration.origin.bind (·.itemStarts.lookup parent.length)).getD 0)
      else none
    | _ => none

def Declaration.strategyVote (d : Declaration) : Option Bool :=
  d.origin.bind fun own =>
    own.terminal.orElse fun _ => if own.namedInputIsTerminal then some true else none

/-- Branch has a veto. Duplicate votes and the enumeration of voters carry no information. -/
def terminalVote (votes : List (Option Bool)) : Bool :=
  votes.contains (some true) && !votes.contains (some false)

def Form.terminalVotes (F : Form) (selected : List Nat) : Bool :=
  terminalVote (selected.map fun i => (F.declarations[i]?).bind Declaration.strategyVote)

def Form.orderedSelection (F : Form) (selected : List Nat) : List Nat :=
  (List.range F.declarations.length).filter selected.contains
/-- A typed union has a branch lane only through the deciding row's own routes. -/
def Declaration.canBranch (d : Declaration) : Bool :=
  d.kind == .object || d.kind == .array ||
    (d.kind == .union && (d.kinds.contains .object || d.kinds.contains .array) &&
      d.origin.all (·.containerRoute))

def Form.rowCanBranch (F : Form) (pattern : Pattern) (d : Declaration) : Bool :=
  d.canBranch || (d.kind == .union && (d.kinds.contains .object || d.kinds.contains .array) &&
    d.origin.any fun origin => F.declarations.any fun child =>
      child.pattern.length == pattern.length + 1 && child.matchesPrefix pattern &&
      child.admitsPlace && child.origin.any (fun row => origin.rank.vector.isPrefixOf row.rank.vector))

def strategyFromVotes (virtual canBranch terminalVotes : Bool) : Bool :=
  !virtual && (!canBranch || terminalVotes)

def Form.hasContainerStrategy (F : Form) : Bool :=
  F.declarations.any fun d => d.strategyVote == some true || (d.kind == .union && d.origin.isSome)

def Form.terminalByDeclaration (F : Form) (pattern : Pattern) : Bool :=
  let rows := F.declarations.filter (·.matches pattern)
  let holders := rows.filter Declaration.admitsPlace
  let anchors := rows.filter Declaration.anchor
  let hasContainer := anchors.any fun d => d.kinds.contains .object || d.kinds.contains .array
  let terminal := fun d : Declaration => d.strategyVote == some true
  let guaranteed := rows.any fun d =>
    terminal d && d.active.isNone && d.origin.all (fun o => !o.plainAlternative && !o.tagCopy)
  hasContainer && ((!anchors.isEmpty && anchors.all (!F.rowCanBranch pattern ·)) ||
    (!rows.any (·.strategyVote == some false) && (guaranteed ||
      (!holders.isEmpty && holders.all terminal))))

def Form.outputShape (F : Form) (pattern : Pattern) (kind : Kind) (selected : List Nat) : OutputShape :=
  let authored := F.declarations.head?.any (·.origin.isSome)
  let options : OutputOptions :=
    ⟨F.outputOption selected .omitEmpty (·.omitEmpty),
     F.outputOption selected .omitTrailingEmpty (·.omitTrailingEmpty),
     F.outputOption selected .propertyOrder (·.propertyOrder)⟩
  let children := if kind == .object || kind == .array || kind == .union then F.childDeclarations pattern else []
  let row := (F.orderedSelection selected).findSome? fun i =>
    (F.declarations[i]?).filter Declaration.anchor
  let canBranch := (row.map (F.rowCanBranch pattern)).getD
    (F.declarations.any fun d => d.anchor && d.matches pattern && F.rowCanBranch pattern d)
  { options, authored
    terminal := strategyFromVotes false canBranch (F.terminalVotes selected)
    objectKeys := Shape.distinctInOrder (children.filterMap fun (edge, _, _) =>
      match edge with | .name key => some key | _ => none)
    itemTemplates := children.filter fun (edge, _, _) => match edge with
      | .item | .position _ => true | _ => false
    derivedBelow := F.declarations.filterMap (fun d =>
      if d.matchesPrefix pattern && d.rules.any (·.kind.setting == some .derived) then
        some ((d.pattern.zipIdx.drop pattern.length).map fun (edge, depth) =>
          (edge, (d.origin.bind (·.itemStarts.lookup depth)).getD 0))
      else none)
    objectRoute := kind == .object || children.any (fun (edge, _, _) => match edge with
      | .name _ => true | _ => false)
    arrayRoute := kind == .array || children.any (fun (edge, _, _) => match edge with
      | .item | .position _ => true | _ => false) }

structure TypeConflict where
  slot : Slot
  declaration : Nat
  rank : Option DeclarationRank
  deriving DecidableEq, Repr


def Form.facetIndices (F : Form) (selected : List Nat) : List Nat :=
  let selected := F.orderedSelection selected
  let plain := fun index => (F.declarations[index]?).any (fun d => d.origin.any (·.plainAlternative))
  let competingShape := selected.any fun index => (F.declarations[index]?).any fun d =>
    d.anchor && d.origin.all (fun origin => !origin.plainAlternative && !origin.tagCopy)
  let withoutCopies := selected.filter fun index =>
    (F.declarations[index]?).all (fun d => d.origin.all (! ·.tagCopy))
  let plainShapes := withoutCopies.filter fun index =>
    plain index && (F.declarations[index]?).any (·.admitsPlace)
  if !competingShape && plainShapes.length == 1 then withoutCopies
  else withoutCopies.filter (!plain ·)

def Form.facetRows (F : Form) (ids : List Nat) : List (Nat × Declaration) :=
  ids.filterMap fun index => F.declarations[index]?.map (index, ·)

def Form.kindAnchor (F : Form) (selected : List Nat) : Option (Nat × Declaration) :=
  (F.facetRows (F.facetIndices selected)).find? (fun (_, d) => d.anchor)

def narrowType (slot : Slot) (anchor : Option (Nat × Declaration)) (fallback : List Kind)
    (current : List Kind × Option TypeConflict) (row : Nat × Declaration) :
    List Kind × Option TypeConflict :=
  let (index, declaration) := row
  if current.2.isSome || (anchor.any (fun a => index ≤ a.1)) then current
  else
    match declaration.declaredKinds with
    | none => current
    | some later =>
      let intersection := Kind.intersect current.1 later
      if intersection.isEmpty then
        (fallback, some ⟨slot, index, declaration.origin.map (·.rank)⟩)
      else (intersection, none)

def Form.facetedKinds (F : Form) (slot : Slot) (pattern : Pattern)
    (selected : List Nat) : Option (Kind × List Kind × Option TypeConflict) :=
  let candidates := F.facetRows (F.orderedSelection selected)
  if !candidates.any (fun (_, d) => d.admitsPlace) then none
  else
    let selectedRows := F.facetRows (F.facetIndices selected)
    let anchor := F.kindAnchor selected
    let static := (F.declarations.filter (fun d => d.matches pattern && d.anchor)).flatMap Declaration.kinds
    let types := (anchor.map (·.2.kinds)).getD (Kind.normalize static)
    let node := (anchor.map (·.2.kind)).getD (Kind.nodeType types)
    let narrowed := selectedRows.foldl (narrowType slot anchor types) (types, none)
    some (node, narrowed.1, narrowed.2)

end AutomatonModel.Engine
