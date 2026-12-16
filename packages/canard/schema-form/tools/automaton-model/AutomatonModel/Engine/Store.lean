import AutomatonModel.Shape
import AutomatonModel.Engine.Values

namespace AutomatonModel.Engine
open Shape (Slot)


/-- What a caller supplies. -/
inductive Tree where
  | leaf (value : Reading)
  | obj (entries : List (String × Tree))
  | arr (items : List Tree)
  | cyclic
  deriving Repr

inductive Kind where
  | number | string | boolean | object | array | union | integer | null
  deriving DecidableEq, Repr

inductive Content where
  | scalar (value : Reading) | object | array (members : List Nat)
  deriving DecidableEq, Repr

/-- A stored claim. `kind` is the node type that last held it, absent until a commit shows it. -/
structure Cell where
  content : Content
  /-- The input that caused the claim, and its order among claims of that input. -/
  cause : Nat
  wave : Nat
  kind : Option Kind
  deriving DecidableEq, Repr

inductive Step where
  | name (key : String) | item | position (index : Nat)
  deriving DecidableEq, Repr

/-- Where a declaration stands in the schema. -/
abbrev Pattern := List Step

inductive AddressStep where
  | property (key : String)
  | index (position : Nat)
  deriving DecidableEq, Repr

/--
A read from a place: `up` steps toward the root, then down by name; or a context property. `stored` is
a read of the selected place before type conversion. A slot without a selected place reads absent.
-/
inductive Ref where
  | stored (up : Nat) (path : List String)
  | value (up : Nat) (path : List String)
  | count (up : Nat) (path : List String)
  | atValue (up : Nat) (path : List AddressStep)
  | typeValue (up : Nat) (path : List AddressStep)
  | atCount (up : Nat) (path : List AddressStep)
  | hostSource
  | context (key : String)
  deriving DecidableEq, Repr

inductive Answer where
  | set (value : Reading) | keep | threw
  deriving DecidableEq, Repr

structure Formula where
  reads : List Ref
  run : List Reading → Answer

inductive RuleKind where
  | derived | default | inject (target : Ref) | clear

structure Rule where
  kind : RuleKind
  formula : Formula

/-- What a place shows besides its value. No rule, condition or reading can name one. -/
inductive Flag where
  | visible | readOnly | disabled
  deriving DecidableEq, Repr

inductive GateAnswer where
  | selected (active : Bool)
  | threw

instance : Coe Bool GateAnswer := ⟨GateAnswer.selected⟩

inductive SettingKey where
  | derived | default | departure | visible | readOnly | disabled | resetInteraction
  | terminal | omitEmpty | omitTrailingEmpty | virtual | propertyOrder | watch | trim
  deriving DecidableEq, Repr

structure OutputOptions where
  omitEmpty : Option Bool := none
  omitTrailingEmpty : Option Bool := none
  propertyOrder : Option (List String) := none
  deriving DecidableEq, Repr

/-- MODEL.md 65–78, with preorder breaking ties at one vector. -/
structure DeclarationRank where
  vector : List (Nat × Nat)
  preorder : Nat
  deriving DecidableEq, Repr

structure DeclarationOrigin where
  rank : DeclarationRank
  expressionUp : Nat := 0
  itemStarts : List (Nat × Nat) := []
  structural : Bool := true
  anchor : Bool := true
  plainAlternative : Bool := false
  declaredKinds : Option (List Kind) := none
  watch : List Ref := []
  tagCopy : Bool := false
  output : OutputOptions := {}
  settings : List SettingKey := []
  terminal : Option Bool := none
  namedInputIsTerminal : Bool := false
  containerRoute : Bool := false
  deriving DecidableEq, Repr

structure Declaration where
  pattern : Pattern
  kind : Kind
  /-- The accepted kinds of a `union`. -/
  types : List Kind := []
  flags : List (Flag × List Ref × (List Reading → Bool)) := []
  resetInteraction : Option (List Ref × (List Reading → Bool)) := none
  active : Option (List Ref × (List Reading → GateAnswer)) := none
  rules : List Rule := []
  origin : Option DeclarationOrigin := none

/-- `limit` bounds both the passes that compute the places and the answers of one operation. -/
structure Form where
  declarations : List Declaration
  limit : Nat := 64
  closingBranches : List Slot := []
  disableAutomaticWrites : Bool := false

/-- A compatible parent is needed for each edge, or the structural pass cannot reach the child. -/
private def parentKind : Step → Kind
  | .name _ => .object
  | .item | .position _ => .array

/--
An unconditional root keeps the form anchored. An earlier compatible parent declaration gives each child a
reachable path in the declaration order. Nonempty scalar union alternatives let the reader select among implemented kinds.
A positive limit permits at least the initial settlement pass.
-/
def Form.WellFormed (F : Form) : Prop :=
  0 < F.limit ∧
  (F.declarations.any fun d => d.pattern.isEmpty && d.active.isNone) = true ∧
  (F.declarations.zipIdx.all fun (d, index) =>
    (match d.pattern.getLast? with
      | none => true
      | some edge => (F.declarations.take index).any fun parent =>
          parent.pattern == d.pattern.dropLast &&
            (parent.kind == parentKind edge ||
              (parent.kind == .union && parent.types.contains (parentKind edge)))) &&
    (d.kind != .union || (!d.types.isEmpty &&
      d.types.all (· != .union)))) = true

instance (F : Form) : Decidable F.WellFormed := by
  unfold Form.WellFormed
  infer_instance

structure Lifetime where
  slot : Slot
  pattern : Pattern
  kind : Kind
  terminal : Bool := false
  deriving DecidableEq, Repr

structure OutputShape where
  options : OutputOptions := {}
  objectKeys : List String := []
  itemTemplates : List (Step × Kind × Nat) := []
  derivedBelow : List (List (Step × Nat)) := []
  objectRoute : Bool := false
  arrayRoute : Bool := false
  authored : Bool := false
  terminal : Bool := false
  deriving DecidableEq, Repr

/-- A place that is there now. `selected` indexes the declarations that hold. -/
structure Place where
  slot : Slot
  pattern : Pattern
  kind : Kind
  /-- The kinds every selected declaration accepts. -/
  accepted : List Kind
  selected : List Nat
  owners : List Lifetime := []
  output : OutputShape := {}
  deriving DecidableEq, Repr

def Place.wholeContainer (p : Place) : Bool :=
  p.output.terminal && (p.kind == .object || p.kind == .array || p.kind == .union)

def Place.lifetime (p : Place) : Lifetime := ⟨p.slot, p.pattern, p.kind, p.wholeContainer⟩

/-- Strategy is remembered with the source. A host keeps the same binding and budget lineage. -/
def Place.binding (p : Place) : Lifetime := ⟨p.slot, p.pattern, p.kind, false⟩

def Place.lineage (p : Place) : List Lifetime := p.binding :: p.owners

structure ScopedSource where
  slot : Slot
  scope : List Lifetime
  cell : Cell

structure RawSource where
  stamp : Nat × Nat
  slot : Slot
  value : Data
  deriving DecidableEq, Repr

structure PackedSource extends RawSource where
  /-- Raw revisions at this address and stamp when the branch was packed. -/
  revisions : Nat
  deriving DecidableEq, Repr

/-- Working sources are separate from the single store of the last settled lifetimes. -/
structure SourceOverlay where
  supplied : List Slot := []
  sources : List ScopedSource := []
  packs : List PackedSource := []
  endedPacks : List Slot := []
  /-- Default writes in a start scope join the initial protection at their own stamp. -/
  initialDefaults : List (Slot × Nat × Nat) := []

/-- What a rule of a place last answered to. A place with another pattern or kind is new to it. -/
structure Memo where
  slot : Slot
  pattern : Pattern
  kind : Kind
  rule : Nat × Nat
  seen : List Reading
  deriving DecidableEq, Repr

abbrev RuleId := Slot × Nat × Nat

structure GateMemo where
  slot : Slot
  declaration : Nat
  seen : List Reading
  enabled : Bool
  deriving DecidableEq, Repr

structure EquationKey where
  slot : Slot
  declaration : Nat
  rule : Option Nat
  deriving DecidableEq, Repr

structure State where
  /-- A root or an item owns an original. A named property follows its owner's original. -/
  originals : List (Slot × Data) := []
  clock : Nat := 0
  nextItem : Nat := 0
  context : List (String × Data) := []
  cells : List (Slot × Cell) := []
  rawSources : List RawSource := []
  packedSources : List PackedSource := []
  /-- The last types that were present at the ends of operations, including empty places. -/
  lifetimes : List Lifetime := []
  /-- Load sources waiting for a place to be present for the first time. -/
  seeds : List Slot := []
  memos : List Memo := []
  gates : List GateMemo := []
  reactions : List Memo := []
  /-- An open form has previously published a complete solution. -/
  isOpen : Bool := false
  /-- Places of the last operation that finished. -/
  live : List Place := []
  deriving DecidableEq, Repr

def State.cell (s : State) (slot : Slot) : Option Cell := s.cells.lookup slot

end AutomatonModel.Engine
