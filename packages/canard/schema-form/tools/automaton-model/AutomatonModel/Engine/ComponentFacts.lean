import AutomatonModel.Engine.ReactionState

namespace AutomatonModel.Engine
open Shape (Slot)

def cyclicGroup (deps : Array (List Nat)) (group : List Nat) : Bool :=
  group.length != 1 || group.any fun i => (deps[i]?.getD []).contains i

structure ReadFact where
  place : Option Place
  value : Reading
  extent : List Nat
  deriving DecidableEq

private def Work.observeRead (w : Work) (places : List Place) (slot : Slot) (ref : Ref) : ReadFact :=
  let place := (Ref.target slot ref).bind fun target => places.find? (·.slot == target)
  let extent := match ref with
    | .count _ _ => place.toList.flatMap fun p => w.state.selectedMembers w.overlay p.slot p.lineage
    | _ => []
  ⟨place, w.read places slot ref, extent⟩

structure ComponentStamp where
  members : List EquationKey
  edges : List (EquationKey × List EquationKey)
  outside : List (EquationKey × Option Place × List ReadFact)
  heldInputs : List (Slot × Option Content)
  deriving DecidableEq

/-- Capture upstream bindings and facts, excluding the component's own provisional outputs. -/
def componentStamp (held working : Work) (places : List Place) (equations : Array Equation)
    (deps : Array (List Nat)) (group : List Nat) : ComponentStamp :=
  let members := group.filterMap (equations[·]?)
  let upstream := (group.flatMap (reachable deps)).eraseDups
  let keys := fun indexes : List Nat => indexes.filterMap fun i => equations[i]?.map (·.key)
  let edges := upstream.filterMap fun i => equations[i]?.map fun e => (e.key, keys (deps[i]?.getD []))
  let outside := upstream.filterMap fun i => equations[i]?.map fun e =>
    let internal := group.contains i
    let reads := if internal then e.reads.filter fun ref =>
      !members.any fun source => Equation.influencesRead e source ref else e.reads
    let holder := if internal then none else places.find? (·.slot == e.key.slot)
    (e.key, holder, reads.map (working.observeRead places e.key.slot))
  let targets := (members.flatMap fun e =>
    (if e.key.rule.isSome then [e.key.slot] else []) ++
      e.reads.filterMap (Ref.target e.key.slot)).eraseDups
  let heldInputs := targets.map fun key =>
    let lineage := Work.lineageFor places key
    (key, (held.state.selectedCell held.overlay key lineage).map (·.content))
  ⟨keys group, edges, outside, heldInputs⟩

def componentStamps (held working : Work) (places : List Place) (equations : Array Equation)
    (deps : Array (List Nat)) (groups : List (List Nat)) : List ComponentStamp :=
  groups.filterMap fun group =>
    if cyclicGroup deps group then some (componentStamp held working places equations deps group) else none

def Work.stamps (F : Form) (w : Work) : List ComponentStamp :=
  let eqs := F.equations w.state w.overlay
  let deps := dependencyRows eqs
  componentStamps w w (w.project F) eqs deps ((components deps).getD [])

/-- A cyclic component can reuse its gate registers only with the same incoming observations. -/
def ComponentStamp.reusable (current : ComponentStamp) (previous : List ComponentStamp) : Bool :=
  previous.contains current

def Step.positionWidth : Step → Nat
  | .position index => index + 1
  | _ => 0

def Form.positionWidth (F : Form) : Nat :=
  ((F.declarations.flatMap Declaration.pattern).map Step.positionWidth).foldr max 0

def Content.arrayWidth : Content → Nat
  | .array order => order.length
  | _ => 0

def Work.sourceWidth (w : Work) : Nat :=
  ((w.state.cells.map (·.2.content.arrayWidth)) ++
    w.overlay.sources.map (·.cell.content.arrayWidth)).foldr max 0

/-- Caller data and authored tuple positions bound the branching of each nonrecursive layout. -/
def Form.instanceBound (F : Form) (w : Work) : Nat :=
  let breadth := F.declarations.length + max F.positionWidth w.sourceWidth + 2
  breadth ^ (F.depth + 1)

end AutomatonModel.Engine
